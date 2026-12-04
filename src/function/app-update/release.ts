const repository = "995916639a-coder/Inkbench";
export const releasesUrl = `https://github.com/${repository}/releases`;
export const latestReleaseApi = `https://api.github.com/repos/${repository}/releases/latest`;

export interface ReleaseAsset {
  name: string;
  url: string;
  bytes: number;
  sha256: string;
}

const stableVersion = /^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/;

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

export function readLatestRelease(value: unknown, current: string, architecture: string | null) {
  const release = record(value);
  const version = typeof release?.tag_name === "string" ? release.tag_name.slice(1) : "";
  if (!release || release.draft !== false || release.prerelease !== false || release.tag_name !== `v${version}`
    || !stableVersion.test(version) || !stableVersion.test(current)) throw new Error("Invalid stable release");

  const latest = version.split(".").map(Number);
  const installed = current.split(".").map(Number);
  const firstDifference = latest.findIndex((part, index) => part !== installed[index]);
  if (firstDifference < 0 || latest[firstDifference] < installed[firstDifference]) return null;

  const name = `inkbench_${version}_${architecture}.deb`;
  const url = `${releasesUrl}/download/v${version}/${name}`;
  const item = architecture && Array.isArray(release.assets)
    ? release.assets.map(record).find((candidate) => candidate?.name === name && candidate.state === "uploaded")
    : null;
  const bytes = typeof item?.size === "number" && Number.isSafeInteger(item.size) && item.size > 0 ? item.size : null;
  const digest = typeof item?.digest === "string" ? /^sha256:([a-f0-9]{64})$/.exec(item.digest)?.[1] : undefined;
  const asset: ReleaseAsset | null = bytes && digest && item?.browser_download_url === url
    ? { name, url, bytes, sha256: digest }
    : null;
  return { version, notes: typeof release.body === "string" ? release.body.slice(0, 12000) : "", asset };
}
