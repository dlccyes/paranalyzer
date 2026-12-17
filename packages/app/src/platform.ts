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

export interface UpdateCheckResult {
  available: boolean;
  mode: "ota" | "apk";
  currentBuild: number;
  latestBuild: number;
  currentNativeVersion: number;
  latestNativeVersion: number;
  notes?: string;
  commit?: string;
  bundleUrl?: string;
  apkUrl?: string;
}

export interface UpdateProgress {
  stage: "downloading" | "extracting" | "installing";
  percent: number;
}

export interface UpdaterAdapter {
  getCurrentBuild(): Promise<{ build: number; nativeVersion: number; isOta: boolean }>;
  checkForUpdate(): Promise<UpdateCheckResult>;
  installUpdate(
    info: UpdateCheckResult,
    onProgress?: (progress: UpdateProgress) => void,
  ): Promise<void>;
  notifyAppReady?: () => Promise<void>;
}

export interface PlatformAdapter {
  storage: StorageAdapter;
  tracks: TrackAdapter;
  secrets?: SecretAdapter;
  updater?: UpdaterAdapter;
  pickTrackFiles(): Promise<{ name: string; text: string }[]>;
  saveBackupFile(name: string, json: string): Promise<void>;
  pickBackupFile(): Promise<string | null>;
  openExternal(url: string): Promise<void>;
  apkUrl?: string;
  isNative?: boolean;
  loadSampleTrack?(): Promise<{ name: string; text: string }>;
}

export const DEFAULT_APK_URL =
  "https://github.com/dlccyes/paranalyzer/releases/download/android-latest/paranalyzer.apk";

export const DEFAULT_UPDATE_MANIFEST_URL =
  "https://github.com/dlccyes/paranalyzer/releases/download/android-latest/latest.json";

let _platform: PlatformAdapter | null = null;

export function initPlatform(adapter: PlatformAdapter): void {
  _platform = { ...adapter, apkUrl: adapter.apkUrl || DEFAULT_APK_URL };
}

export function getPlatform(): PlatformAdapter {
  if (!_platform) throw new Error("Platform not initialized");
  return _platform;
}
