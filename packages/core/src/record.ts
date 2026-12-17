import type { Flight, ParsedTrack } from "./types";

export const ANALYSIS_VERSION = 7;

export interface GroundProfile {
  sampleIdx: number[];
  elev: number[];
}

export interface FlightRecord {
  id: string;
  importedAt: number;
  source: "igc" | "gpx" | "kml" | "manual";
  fileName?: string;
  trackRef: string;
  analysisVersion: number;
  /** True for records created without a track file. */
  manual?: boolean;
  /** True for the bundled default demo flight (excluded from backups, replaced by real data). */
  isDemo?: boolean;

  startTime: number;
  tzOffsetMinutes?: number;
  pilot?: string;
  site?: string;
  glider?: string;

  airtime: number;
  timeInThermal: number;
  timeInGlide: number;
  timeInRidge: number;

  maxAlt: number;
  maxAltGain: number;
  /** Computed for flights imported from a track. */
  elevationDrop?: number;
  maxClimb: number;
  maxSink: number;

  trackLength: number;
  straightDistance: number;
  /** Computed for flights imported from a track. */
  straightGlideRatio?: number;
  /** Computed for flights imported from a track. */
  trackGlideRatio?: number;
  freeDistance: number;
  /** Computed for flights imported from a track. */
  freeDistanceGlideRatio?: number;
  avgSpeed: number;

  thermalCount: number;
  glideCount: number;
  ridgeCount: number;

  windSpeed?: number;
  windFromDeg?: number;

  note: string;
  xcontestPoints?: number;
  xcontestUrl?: string;
  groundProfile?: GroundProfile;
}

export function buildFlightRecord(
  parsed: ParsedTrack,
  flight: Flight,
  opts: { id: string; trackRef: string; importedAt?: number; site?: string; note?: string; xcontestUrl?: string },
): FlightRecord {
  const { meta } = parsed;
  const { stats, thermals, glides, ridgeSoars } = flight;

  return {
    id: opts.id,
    importedAt: opts.importedAt ?? Date.now(),
    source: meta.source,
    fileName: meta.fileName,
    trackRef: opts.trackRef,
    analysisVersion: ANALYSIS_VERSION,

    startTime: stats.start,
    tzOffsetMinutes: meta.tzOffsetMinutes,
    pilot: meta.pilot,
    site: opts.site ?? meta.site,
    glider: meta.gliderType,

    airtime: stats.airtime,
    timeInThermal: stats.timeInThermal,
    timeInGlide: stats.timeInGlide,
    timeInRidge: stats.timeInRidge,

    maxAlt: stats.maxAlt,
    maxAltGain: stats.maxAltGain,
    elevationDrop: stats.elevationDrop,
    maxClimb: stats.maxClimb,
    maxSink: stats.maxSink,

    trackLength: stats.trackLength,
    straightDistance: stats.straightDistance,
    straightGlideRatio: stats.straightGlideRatio ?? undefined,
    trackGlideRatio: stats.trackGlideRatio ?? undefined,
    freeDistance: stats.freeDistance,
    freeDistanceGlideRatio: stats.freeDistanceGlideRatio ?? undefined,
    avgSpeed: stats.avgSpeed,

    thermalCount: thermals.length,
    glideCount: glides.length,
    ridgeCount: ridgeSoars.length,

    windSpeed: stats.wind?.speed,
    windFromDeg: stats.wind?.fromDeg,

    note: opts.note ?? "",
    xcontestPoints: stats.xcScore.points > 0 ? Math.round(stats.xcScore.points * 100) / 100 : undefined,
    xcontestUrl: opts.xcontestUrl,
  };
}
