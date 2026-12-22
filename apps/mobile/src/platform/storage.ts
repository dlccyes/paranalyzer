import { Filesystem, Directory, Encoding } from "@capacitor/filesystem";
import { Capacitor } from "@capacitor/core";
import type { StorageAdapter } from "@paranalyzer/app";

const DB_PATH = "paranalyzer-db.json";
const DB_TMP_PATH = "paranalyzer-db.json.tmp";
const isNative = Capacitor.isNativePlatform();

let writeQueue: Promise<void> = Promise.resolve();

export const mobileStorage: StorageAdapter = {
  readRaw: async () => {
    await writeQueue.catch(() => undefined);
    if (isNative) {
      try {
        const result = await Filesystem.readFile({
          path: DB_PATH,
          directory: Directory.Data,
          encoding: Encoding.UTF8,
        });
        return result.data as string;
      } catch {
        return null;
      }
    }
    return localStorage.getItem("paranalyzer-db");
  },

  writeRaw: (json) => {
    const next = writeQueue
      .catch(() => undefined)
      .then(async () => {
        if (isNative) {
          try {
            await Filesystem.writeFile({
              path: DB_TMP_PATH,
              data: json,
              directory: Directory.Data,
              encoding: Encoding.UTF8,
            });
            await Filesystem.rename({
              from: DB_TMP_PATH,
              to: DB_PATH,
              directory: Directory.Data,
              toDirectory: Directory.Data,
            });
          } catch {
            await Filesystem.writeFile({
              path: DB_PATH,
              data: json,
              directory: Directory.Data,
              encoding: Encoding.UTF8,
            });
          }
        } else {
          localStorage.setItem("paranalyzer-db", json);
        }
      });
    writeQueue = next;
    return next;
  },
};
