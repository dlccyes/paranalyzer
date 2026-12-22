import "leaflet/dist/leaflet.css";
import "@paranalyzer/ui/styles.css";
import "@paranalyzer/app/shell.css";
import React from "react";
import ReactDOM from "react-dom/client";
import { App as CapApp } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import {
  initPlatform,
  AppRoot,
  DEFAULT_APK_URL,
  DEFAULT_UPDATE_MANIFEST_URL,
  maybeGitHubAutoBackup,
  type UpdateCheckResult,
  type UpdateProgress,
} from "@paranalyzer/app";
import { mobileStorage } from "./platform/storage";
import { mobileTracks } from "./platform/tracks";
import { mobilePickTrackFiles, mobileSaveBackupFile, mobilePickBackupFile } from "./platform/files";

interface AppUpdaterNativePlugin {
  getInstalledInfo(): Promise<{ build: number; nativeVersion: number; isOta: boolean }>;
  notifyAppReady(): Promise<void>;
  checkUpdate(opts: { manifestUrl: string }): Promise<UpdateCheckResult>;
  applyOtaUpdate(opts: { url: string; build: number }): Promise<void>;
  downloadAndInstallApk(opts: { url: string }): Promise<void>;
  addListener(
    eventName: "updateProgress",
    listenerFunc: (p: UpdateProgress) => void,
  ): Promise<PluginListenerHandle>;
}

const AppUpdater = registerPlugin<AppUpdaterNativePlugin>("AppUpdater");
const isNative = Capacitor.isNativePlatform();

initPlatform({
  storage: mobileStorage,
  tracks: mobileTracks,
  secrets: {
    get: async (key) => (await Preferences.get({ key })).value,
    set: async (key, value) => { await Preferences.set({ key, value }); },
    remove: async (key) => { await Preferences.remove({ key }); },
  },
  updater: isNative
    ? {
        getCurrentBuild: () => AppUpdater.getInstalledInfo(),
        notifyAppReady: () => AppUpdater.notifyAppReady(),
        checkForUpdate: () => {
          const base =
            (import.meta.env.VITE_UPDATE_MANIFEST_URL as string | undefined) ||
            DEFAULT_UPDATE_MANIFEST_URL;
          const sep = base.includes("?") ? "&" : "?";
          return AppUpdater.checkUpdate({
            manifestUrl: `${base}${sep}t=${Date.now()}`,
          });
        },
        installUpdate: async (info, onProgress) => {
          const handle = onProgress
            ? await AppUpdater.addListener("updateProgress", onProgress)
            : null;
          try {
            if (info.mode === "ota" && info.bundleUrl) {
              await AppUpdater.applyOtaUpdate({ url: info.bundleUrl, build: info.latestBuild });
            } else {
              const apk = info.apkUrl || DEFAULT_APK_URL;
              await AppUpdater.downloadAndInstallApk({ url: apk });
            }
          } finally {
            await handle?.remove();
          }
        },
      }
    : undefined,
  pickTrackFiles: mobilePickTrackFiles,
  saveBackupFile: mobileSaveBackupFile,
  pickBackupFile: mobilePickBackupFile,
  openExternal: (url) => Browser.open({ url }),
  apkUrl: import.meta.env.VITE_APK_URL as string | undefined,
  isNative,
});

CapApp.addListener("backButton", ({ canGoBack }) => {
  if (canGoBack) {
    window.history.back();
  } else {
    CapApp.exitApp();
  }
});

CapApp.addListener("appStateChange", () => {
  void maybeGitHubAutoBackup();
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AppRoot />
  </React.StrictMode>,
);
