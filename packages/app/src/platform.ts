export interface StorageAdapter {
  readRaw(): Promise<string | null>;
  writeRaw(json: string): Promise<void>;
}

export interface SecretAdapter {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

export interface TrackAdapter {
  saveTrack(id: string, ext: string, text: string): Promise<string>;
  readTrack(ref: string): Promise<string>;
  deleteTrack(ref: string): Promise<void>;
  clearAll(): Promise<void>;
}

export type DriveProgress =
  | { stage: "authorizing" | "preparing" | "uploading" | "downloading" }
  | { stage: "importing"; done: number; total: number };

export interface DriveAdapter {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  backupNow(onProgress?: (p: DriveProgress) => void): Promise<void>;
  backupSilently(): Promise<"uploaded" | "needs_auth">;
  canBackupSilently(): boolean;
  restore(mode: "merge" | "replace", onProgress?: (p: DriveProgress) => void): Promise<{ imported: number; skipped: number }>;
  maybeAutoBackup(): Promise<void>;
}

export interface PlatformAdapter {
  storage: StorageAdapter;
  tracks: TrackAdapter;
  secrets?: SecretAdapter;
  pickTrackFiles(): Promise<{ name: string; text: string }[]>;
  saveBackupFile(name: string, json: string): Promise<void>;
  pickBackupFile(): Promise<string | null>;
  drive: DriveAdapter;
  openExternal(url: string): Promise<void>;
  apkUrl?: string;
  isNative?: boolean;
}

export const DEFAULT_APK_URL =
  "https://github.com/dlccyes/paranalyzer/releases/download/android-latest/paranalyzer.apk";

let _platform: PlatformAdapter | null = null;

export function initPlatform(adapter: PlatformAdapter): void {
  _platform = { ...adapter, apkUrl: adapter.apkUrl || DEFAULT_APK_URL };
}

export function getPlatform(): PlatformAdapter {
  if (!_platform) throw new Error("Platform not initialized");
  return _platform;
}
