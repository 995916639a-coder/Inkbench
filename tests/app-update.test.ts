import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { createAppUpdates, downloadRelease } from "../desktop/appUpdates";
import { readLatestRelease, releasesUrl } from "../src/function/app-update";
import type { ReleaseAsset } from "../src/function/app-update";

const name = "inkbench_1.10.0_amd64.deb";
const url = `${releasesUrl}/download/v1.10.0/${name}`;
const packageBytes = "Inkbench installer test";
const sha256 = createHash("sha256").update(packageBytes).digest("hex");
const bytes = Buffer.byteLength(packageBytes);
const asset = { name, url, bytes, sha256 } satisfies ReleaseAsset;
const uploaded = { name, browser_download_url: url, size: bytes, digest: `sha256:${sha256}`, state: "uploaded" };
const release = { tag_name: "v1.10.0", draft: false, prerelease: false, body: "Release notes", assets: [uploaded] };

test("compares versions numerically and ignores equal or older releases", () => {
  assert.deepEqual(readLatestRelease(release, "1.9.9", "amd64"), { version: "1.10.0", notes: release.body, asset });
  assert.equal(readLatestRelease(release, "1.10.0", "amd64"), null);
  assert.equal(readLatestRelease(release, "2.0.0", "amd64"), null);
  assert.throws(() => readLatestRelease({ ...release, tag_name: "v1.10.0-rc.1" }, "1.9.9", "amd64"));
  assert.throws(() => readLatestRelease({ ...release, draft: true }, "1.9.9", "amd64"));
});

test("a newer release can be displayed without a verified compatible installer", () => {
  assert.equal(readLatestRelease(release, "1.9.9", "arm64")?.asset, null);
  for (const invalid of [
    { ...uploaded, digest: null },
    { ...uploaded, state: "open" },
    { ...uploaded, browser_download_url: "https://example.org/installer.deb" },
  ]) assert.equal(readLatestRelease({ ...release, assets: [invalid] }, "1.9.9", "amd64")?.asset, null);
});

test("checks share a cached response and an unsupported installation cannot be started", async () => {
  let requests = 0;
  const updates = createAppUpdates("1.9.9", "amd64", null, async () => assert.fail("Unexpected install"),
    async () => {
      requests++;
      return Response.json(release);
    });
  const [first, second] = await Promise.all([updates.check(), updates.check()]);
  assert.deepEqual(first, { status: "available", version: "1.10.0", notes: release.body, bytes, canInstall: false });
  assert.deepEqual(second, first);
  assert.deepEqual(await updates.check(), first);
  assert.equal(requests, 1);
  assert.deepEqual(await updates.check(true), first);
  assert.equal(requests, 2);
  assert.equal(await updates.install("1.10.0", () => {}), "install-failed");
});

test("streams, verifies and rejects modified or truncated installers", async () => {
  const folder = await mkdtemp(join(tmpdir(), "inkbench-update-test-"));
  const signal = new AbortController().signal;
  try {
    const path = join(folder, name);
    const progress: number[] = [];
    await downloadRelease(asset, path, signal, (percent) => progress.push(percent),
      async () => new Response(packageBytes));
    assert.equal(await readFile(path, "utf8"), packageBytes);
    assert.equal(progress.at(-1), 100);
    await assert.rejects(downloadRelease(asset, join(folder, "modified"), signal, () => {},
      async () => new Response(packageBytes.replace("I", "X"))), /digest/);
    await assert.rejects(downloadRelease(asset, join(folder, "oversized"), signal, () => {},
      async () => new Response(packageBytes + "extra")), /size/);
    await assert.rejects(downloadRelease(asset, join(folder, "truncated"), signal, () => {},
      async () => new Response("short")), /digest/);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
