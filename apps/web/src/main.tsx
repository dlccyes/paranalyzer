import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "leaflet/dist/leaflet.css";
import "@paranalyzer/ui/styles.css";
import "@paranalyzer/app/shell.css";
import { initPlatform, AppRoot } from "@paranalyzer/app";
import { webStorage } from "./platform/storage";
import { webTracks } from "./platform/tracks";
import { webPickTrackFiles, webSaveBackupFile, webPickBackupFile, webLoadSampleTrack } from "./platform/files";

initPlatform({
  storage: webStorage,
  tracks: webTracks,
  pickTrackFiles: webPickTrackFiles,
  saveBackupFile: webSaveBackupFile,
  pickBackupFile: webPickBackupFile,
  loadSampleTrack: webLoadSampleTrack,
  openExternal: (url) => { window.open(url, "_blank", "noopener,noreferrer"); return Promise.resolve(); },
  apkUrl: import.meta.env.VITE_APK_URL as string | undefined,
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppRoot />
  </StrictMode>,
);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("./sw.js").catch(() => undefined);
  });
}
