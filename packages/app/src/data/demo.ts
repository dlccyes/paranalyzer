import { buildFlightRecord, parseTrack } from "@paranalyzer/core";
import { loadDb, saveDb } from "./db";
import { deleteTrack, saveTrack } from "./trackStore";
import { analyzeWithSettings } from "./analyze";
import { getPlatform } from "../platform";
import type { DbDocument } from "./model";

let seedingPromise: Promise<boolean> | null = null;
const DEMO_VERSION = 2;

/** Remove any demo flights (and their track blobs) from an in-memory DbDocument. */
export async function stripDemoFlightsFromDoc(doc: DbDocument): Promise<boolean> {
  const demos = doc.flights.filter((f) => f.isDemo);
  if (demos.length === 0) return false;
  for (const rec of demos) {
    if (!rec.manual && rec.trackRef) {
      await deleteTrack(rec.trackRef).catch(() => undefined);
    }
  }
  doc.flights = doc.flights.filter((f) => !f.isDemo);
  return true;
}

/** Remove any demo flights from persisted storage without marking dirty for GitHub backup. */
export async function clearDemoFlights(): Promise<boolean> {
  const doc = await loadDb();
  const removed = await stripDemoFlightsFromDoc(doc);
  if (!removed) return false;
  doc.settings.demoSeeded = true;
  await saveDb(doc, { markDirty: false });
  return true;
}

async function importDemoIntoDb(): Promise<string | null> {
  const loader = getPlatform().loadSampleTrack;
  if (!loader) return null;

  const file = await loader();
  const parsed = parseTrack(file.name, file.text);
  const flight = await analyzeWithSettings(parsed);

  const doc = await loadDb();
  const id = crypto.randomUUID();
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "igc";
  const trackRef = await saveTrack(id, ext, file.text);
  const rec = buildFlightRecord(parsed, flight, { id, trackRef });
  rec.isDemo = true;

  await stripDemoFlightsFromDoc(doc);
  doc.flights.push(rec);
  if (rec.site && !doc.settings.sites.includes(rec.site)) {
    doc.settings.sites = [...doc.settings.sites, rec.site].sort();
  }
  doc.settings.demoSeeded = true;
  doc.settings.demoVersion = DEMO_VERSION;
  await saveDb(doc, { markDirty: false });
  return id;
}

/**
 * Auto-seed the bundled representative flight on first launch when there is no
 * local data and GitHub sync is not connected. Safe to call concurrently.
 */
export function ensureDemoSeeded(): Promise<boolean> {
  if (seedingPromise) return seedingPromise;
  seedingPromise = (async () => {
    try {
      const doc = await loadDb();
      if (doc.settings.github?.connected) return false;
      const onlyStaleDemo =
        doc.flights.length > 0 &&
        doc.flights.every((f) => f.isDemo) &&
        doc.settings.demoVersion !== DEMO_VERSION;
      const needsFreshSeed = doc.flights.length === 0 && !doc.settings.demoSeeded;
      if (!onlyStaleDemo && !needsFreshSeed) return false;
      if (!getPlatform().loadSampleTrack) return false;
      const id = await importDemoIntoDb();
      return id !== null;
    } catch {
      return false;
    }
  })().finally(() => {
    seedingPromise = null;
  });
  return seedingPromise;
}

/** Explicitly load the bundled demo flight (e.g. from the empty-state button). */
export async function loadDemoFlight(): Promise<string | null> {
  return importDemoIntoDb();
}
