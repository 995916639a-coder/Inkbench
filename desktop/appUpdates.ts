import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { createWriteStream, constants } from "node:fs";
import { access, mkdtemp, open, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as NodeReadableStream } from "node:stream/web";
import type { ReleaseAsset, UpdateCheck, UpdateProgress, UpdateResult } from "../src/function/app-update";
import { latestReleaseApi, readLatestRelease } from "../src/function/app-update/release";

const cacheDuration = 10 * 60_000;
const pkexec = "/usr/bin/pkexec";

async function canRunInstaller(helper: string | null): Promise<boolean> {
  if (helper === null) return false;
  try {
    await Promise.all([pkexec, "/usr/bin/apt-get", helper].map((file) => access(file, constants.X_OK)));
    return true;
  } catch {
    return false;
  }
}

export async function downloadRelease(
  asset: ReleaseAsset,
  path: string,
  signal: AbortSignal,
  onPercent: (percent: number) => void,
  request: typeof fetch = fetch,
) {
  const response = await request(asset.url, { signal, headers: { Accept: "application/octet-stream" } });
  if (!response.ok || !response.body) throw new Error("Download failed");
  if (response.redirected) {
    const destination = new URL(response.url);
    if (destination.protocol !== "https:"
      || !["release-assets.githubusercontent.com", "objects.githubusercontent.com"].includes(destination.hostname)) {
      throw new Error("Unexpected download origin");
    }
  }

  const hash = createHash("sha256");
  let bytes = 0;
  let lastPercent = -1;
  const measure = new Transform({
    transform(chunk: Buffer, _encoding, next) {
      bytes += chunk.length;
      if (bytes > asset.bytes) { next(new Error("Invalid installer size")); return; }
      hash.update(chunk);
      const percent = Math.floor(bytes * 100 / asset.bytes);
      if (percent !== lastPercent) {
        lastPercent = percent;
        onPercent(percent);
      }
      next(null, chunk);
    },
  });
  await pipeline(Readable.fromWeb(response.body as NodeReadableStream<Uint8Array>), measure,
    createWriteStream(path, { mode: 0o600, flags: "wx" }), { signal });
  if (bytes !== asset.bytes || hash.digest("hex") !== asset.sha256) throw new Error("Invalid installer digest");
}

async function runInstaller(helper: string, path: string, version: string, sha256: string): Promise<UpdateResult> {
  const file = await open(path, "r");
  try {
    return await new Promise<UpdateResult>((resolve, reject) => {
      const child = spawn(pkexec, ["--disable-internal-agent", helper, version, sha256], {
        stdio: [file.fd, "ignore", "inherit"],
      });
      child.once("error", reject);
      child.once("close", (code) => resolve(code === 0 ? "installed" : code === 126 ? "cancelled" : "install-failed"));
    });
  } finally {
    await file.close();
  }
}

export function createAppUpdates(
  version: string,
  architecture: string | null,
  helper: string | null,
  prepareWorkspace: () => Promise<void>,
  request: typeof fetch = fetch,
) {
  let latest: Awaited<ReturnType<typeof readLatestRelease>>;
  let checkedAt = 0;
  let checking: Promise<UpdateCheck> | undefined;
  let result: UpdateCheck;
  let active: { controller: AbortController; installing: boolean } | undefined;

  async function check(): Promise<UpdateCheck> {
    const response = await request(latestReleaseApi, {
      headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
      redirect: "error", signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) throw new Error("Could not check GitHub Releases");
    latest = readLatestRelease(await response.json(), version, architecture);
    result = latest ? {
      status: "available", version: latest.version, notes: latest.notes, bytes: latest.asset?.bytes ?? null,
      canInstall: Boolean(latest.asset) && await canRunInstaller(helper),
    } : { status: "current" };
    checkedAt = Date.now();
    return result;
  }

  return {
    check(refresh = false) {
      if (checking) return checking;
      if (!refresh && Date.now() - checkedAt < cacheDuration) return Promise.resolve(result);
      return checking = check().finally(() => { checking = undefined; });
    },
    get busy() { return active !== undefined; },
    cancelDownload() {
      if (active && !active.installing) active.controller.abort();
    },
    async install(target: unknown, onProgress: (event: UpdateProgress) => void): Promise<UpdateResult> {
      if (active || result?.status !== "available" || !result.canInstall || !helper
        || !latest?.asset || target !== latest.version) return "install-failed";
      const { version: targetVersion, asset } = latest;
      const controller = new AbortController();
      active = { controller, installing: false };
      let directory: string | undefined;
      let failure: UpdateResult = "download-failed";
      try {
        onProgress({ phase: "downloading", percent: 0 });
        directory = await mkdtemp(join(tmpdir(), "inkbench-download-"));
        const path = join(directory, asset.name);
        await downloadRelease(asset, path, AbortSignal.any([controller.signal, AbortSignal.timeout(20 * 60_000)]),
          (percent) => onProgress({ phase: "downloading", percent }), request);
        controller.signal.throwIfAborted();
        active.installing = true;
        onProgress({ phase: "installing" });
        failure = "save-failed";
        await prepareWorkspace();
        failure = "install-failed";
        return await runInstaller(helper, path, targetVersion, asset.sha256);
      } catch {
        return controller.signal.aborted ? "cancelled" : failure;
      } finally {
        if (directory) await rm(directory, { recursive: true, force: true }).catch(() => {});
        active = undefined;
      }
    },
  };
}
