export { readLatestRelease, releasesUrl } from "./release";
export type { ReleaseAsset } from "./release";

export type UpdateCheck =
  | { status: "current" }
  | { status: "available"; version: string; notes: string; bytes: number | null; canInstall: boolean };

export type UpdateProgress =
  | { phase: "downloading"; percent: number }
  | { phase: "installing" };

export type UpdateResult = "installed" | "cancelled" | "download-failed" | "save-failed" | "install-failed";

export interface AppUpdates {
  check(refresh?: boolean): Promise<UpdateCheck>;
  install(version: string): Promise<UpdateResult>;
  cancelDownload(): Promise<void>;
  onProgress(listener: (progress: UpdateProgress) => void): () => void;
}
