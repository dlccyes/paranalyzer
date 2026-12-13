import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "leaflet/dist/leaflet.css";
import "@paranalyzer/ui/styles.css";
import "@paranalyzer/app/shell.css";
import { initPlatform, AppRoot } from "@paranalyzer/app";
import { webStorage } from "./platform/storage";
import { webTracks } from "./platform/tracks";
import { webPickTrackFiles, webSaveBackupFile, webPickBackupFile } from "./platform/files";
import { webDrive } from "./platform/drive";

initPlatform({
  storage: webStorage,
  tracks: webTracks,
  pickTrackFiles: webPickTrackFiles,
  saveBackupFile: webSaveBackupFile,
  pickBackupFile: webPickBackupFile,
  drive: webDrive,
  openExternal: (url) => { window.open(url, "_blank", "noopener,noreferrer"); return Promise.resolve(); },
  apkUrl: import.meta.env.VITE_APK_URL as string | undefined,
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppRoot />
  </StrictMode>,
);
