import type { ColumnConfig, DbDocument, FlightRecord, Settings } from "./model";
import { DB_SCHEMA_VERSION, DEFAULT_SETTINGS, ALL_FIELDS, DEFAULT_VISIBLE } from "./model";
import { getPlatform } from "../platform";

let cache: DbDocument | null = null;
let persistChain: Promise<void> = Promise.resolve();
const dirtyListeners = new Set<() => void>();
const changeListeners = new Set<() => void>();

export function onDbDirty(listener: () => void): () => void {
  dirtyListeners.add(listener);
  return () => {
    dirtyListeners.delete(listener);
  };
}

export function onDbChanged(listener: () => void): () => void {
  changeListeners.add(listener);
  return () => {
    changeListeners.delete(listener);
  };
}

function emitDirty(): void {
  for (const listener of dirtyListeners) {
    try {
      listener();
    } catch {
      // Non-fatal
    }
  }
}

function emitChanged(): void {
  for (const listener of changeListeners) {
    try {
      listener();
    } catch {
      // Non-fatal
    }
  }
}

// Keep persisted column config in sync with ALL_FIELDS: drop unknown ids and
// append fields added in newer versions (e.g. xcontestPoints) so they show up
// in the Columns menu instead of silently disappearing.
function reconcileColumns(cols: ColumnConfig[] | undefined): ColumnConfig[] {
  const valid = (cols ?? []).filter((c) => ALL_FIELDS.includes(c.id));
  const present = new Set(valid.map((c) => c.id));
  const missing = ALL_FIELDS
    .filter((id) => !present.has(id))
    .map((id) => ({ id, visible: DEFAULT_VISIBLE.includes(id) }));
  return [...valid, ...missing];
}

export async function loadDb(): Promise<DbDocument> {
  if (cache) return cache;
  const raw = await getPlatform().storage.readRaw();
  if (raw) {
    try {
      const doc = JSON.parse(raw) as DbDocument;
      const settings = { ...DEFAULT_SETTINGS, ...doc.settings };
      settings.columns = reconcileColumns(settings.columns);
      cache = { ...doc, settings };
      return cache;
    } catch {
      // fall through to seed
    }
  }
  cache = { schemaVersion: DB_SCHEMA_VERSION, flights: [], settings: { ...DEFAULT_SETTINGS } };
  await saveDb(cache);
  return cache;
}

export async function saveDb(doc: DbDocument, opts?: { markDirty?: boolean }): Promise<void> {
  if (opts?.markDirty) {
    doc.settings.lastModifiedAt = Date.now();
  }
  cache = doc;
  const serialized = JSON.stringify(doc);
  const task = persistChain
    .catch(() => undefined)
    .then(async () => {
      await getPlatform().storage.writeRaw(serialized);
    });
  persistChain = task;
  await task;
  emitChanged();
  if (opts?.markDirty) {
    emitDirty();
  }
}

export function listFlights(): FlightRecord[] {
  return cache?.flights ?? [];
}

export function getFlight(id: string): FlightRecord | undefined {
  return cache?.flights.find((f) => f.id === id);
}

export function findFlightByStartTime(startTime: number): FlightRecord | undefined {
  return cache?.flights.find((f) => f.startTime === startTime);
}

export async function addFlight(rec: FlightRecord): Promise<void> {
  const doc = await loadDb();
  if (!rec.isDemo) {
    const demos = doc.flights.filter((f) => f.isDemo);
    for (const demo of demos) {
      if (!demo.manual && demo.trackRef) {
        await getPlatform().tracks.deleteTrack(demo.trackRef).catch(() => undefined);
      }
    }
    doc.flights = doc.flights.filter((f) => !f.isDemo);
    doc.settings.demoSeeded = true;
  }
  doc.flights.push(rec);
  await saveDb(doc, { markDirty: !rec.isDemo });
}

export async function updateFlight(id: string, patch: Partial<FlightRecord>): Promise<void> {
  const doc = await loadDb();
  const rec = doc.flights.find((f) => f.id === id);
  if (rec) Object.assign(rec, patch);
  await saveDb(doc, { markDirty: true });
}

export async function updateNote(id: string, note: string): Promise<void> {
  return updateFlight(id, { note });
}

export async function updateSite(id: string, site: string): Promise<void> {
  return updateFlight(id, { site });
}

export async function updateXcontestPoints(id: string, points: number | undefined): Promise<void> {
  return updateFlight(id, { xcontestPoints: points });
}

export async function updateXcontestUrl(id: string, url: string | undefined): Promise<void> {
  return updateFlight(id, { xcontestUrl: url });
}

export async function deleteFlight(id: string): Promise<void> {
  const doc = await loadDb();
  const target = doc.flights.find((f) => f.id === id);
  doc.flights = doc.flights.filter((f) => f.id !== id);
  await saveDb(doc, { markDirty: !target?.isDemo });
}

export async function getSettings(): Promise<Settings> {
  const doc = await loadDb();
  return doc.settings;
}

export async function saveSettings(settings: Settings, opts?: { markDirty?: boolean }): Promise<void> {
  const doc = await loadDb();
  doc.settings = settings;
  await saveDb(doc, opts);
}

export async function addSiteOption(name: string): Promise<string[]> {
  const doc = await loadDb();
  const trimmed = name.trim();
  let changed = false;
  if (trimmed && !doc.settings.sites.includes(trimmed)) {
    doc.settings.sites = [...doc.settings.sites, trimmed].sort();
    changed = true;
  }
  if (changed) {
    await saveDb(doc, { markDirty: true });
  }
  return doc.settings.sites;
}

export async function renameSiteOption(oldName: string, newName: string): Promise<string[]> {
  const doc = await loadDb();
  const trimmed = newName.trim();
  if (!trimmed || trimmed === oldName) return doc.settings.sites;
  doc.settings.sites = doc.settings.sites.map((s) => (s === oldName ? trimmed : s)).sort();
  for (const f of doc.flights) {
    if (f.site === oldName) f.site = trimmed;
  }
  await saveDb(doc, { markDirty: true });
  return doc.settings.sites;
}

export async function removeSiteOption(name: string): Promise<string[]> {
  const doc = await loadDb();
  doc.settings.sites = doc.settings.sites.filter((s) => s !== name);
  for (const f of doc.flights) {
    if (f.site === name) f.site = "";
  }
  await saveDb(doc, { markDirty: true });
  return doc.settings.sites;
}

export async function clearAllData(): Promise<void> {
  const doc = await loadDb();
  await getPlatform().tracks.clearAll();
  const prev = doc.settings;
  cache = {
    schemaVersion: DB_SCHEMA_VERSION,
    flights: [],
    settings: { ...DEFAULT_SETTINGS, github: prev.github, demoSeeded: true },
  };
  const reset = JSON.stringify(cache);
  const task = persistChain
    .catch(() => undefined)
    .then(async () => {
      await getPlatform().storage.writeRaw(reset);
    });
  persistChain = task;
  await task;
  emitChanged();
}
