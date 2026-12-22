// App root
export { AppRoot } from "./AppRoot";

// Screens
export { FlightsListScreen } from "./screens/FlightsListScreen";
export { FlightDetailScreen } from "./screens/FlightDetailScreen";
export { ManualFlightScreen } from "./screens/ManualFlightScreen";
export { SettingsScreen } from "./screens/SettingsScreen";

// Components
export { ErrorBoundary } from "./components/ErrorBoundary";
export { FilterBar } from "./components/FilterBar";
export { FlightsTable } from "./components/FlightsTable";
export { ColumnConfigSheet } from "./components/ColumnConfigSheet";
export { ImportButton } from "./components/ImportButton";
export { NoteEditor } from "./components/NoteEditor";
export { SiteSelect } from "./components/SiteSelect";
export { DuplicateDialog } from "./components/DuplicateDialog";

// Platform
export {
  initPlatform,
  getPlatform,
  DEFAULT_APK_URL,
  DEFAULT_UPDATE_MANIFEST_URL,
} from "./platform";
export type {
  StorageAdapter,
  SecretAdapter,
  TrackAdapter,
  UpdateCheckResult,
  UpdateProgress,
  UpdaterAdapter,
  PlatformAdapter,
} from "./platform";

// Data - db
export {
  loadDb,
  saveDb,
  onDbChanged,
  listFlights,
  getFlight,
  findFlightByStartTime,
  addFlight,
  updateFlight,
  updateNote,
  updateSite,
  updateXcontestPoints,
  updateXcontestUrl,
  deleteFlight,
  getSettings,
  saveSettings,
  addSiteOption,
  renameSiteOption,
  removeSiteOption,
  clearAllData,
} from "./data/db";

// Data - backup
export { createBackupJson, exportBackup, importBackup } from "./data/backup";
export type { BackupBundle } from "./data/backup";

export {
  DEFAULT_GITHUB_REPO,
  DEFAULT_GITHUB_BRANCH,
  getGitHubSyncState,
  subscribeGitHubSync,
  connectGitHub,
  disconnectGitHub,
  backupToGitHub,
  maybeGitHubAutoBackup,
  pullFromGitHub,
  restoreFromGitHub,
  type GitHubProgress,
  type GitHubSyncState,
  type GitHubSyncStatus,
} from "./data/github";

export {
  checkForAppUpdate,
  offerAppUpdate,
  dismissAppUpdate,
  getUpdateModalInfo,
  subscribeUpdateModal,
} from "./data/updater";

// Data — filter
export { makeFilterFn, applyFilters } from "./data/filter";

// Data — breakdown
export { siteBreakdown } from "./data/breakdown";
export type { SiteMetric, SiteSegment } from "./data/breakdown";

// Data — manual flight
export { addManualFlight, updateManualFlight } from "./data/manualFlight";
export type { ManualFlightInput, ManualFlightResult } from "./data/manualFlight";

// Data — import
export { importFlights, commitDuplicate } from "./data/importFlight";
export type { ImportResult, DuplicateInfo } from "./data/importFlight";

// Data — recalc
export { recalcAll } from "./data/recalc";
export type { RecalcResult } from "./data/recalc";

// Data — model
export type {
  FieldId,
  FilterFieldType,
  FilterOp,
  FilterRule,
  SortRule,
  ColumnConfig,
  Settings,
  DbDocument,
} from "./data/model";
export {
  FIELD_TYPES,
  FIELD_LABELS,
  ALL_FIELDS,
  DEFAULT_SETTINGS,
  DB_SCHEMA_VERSION,
} from "./data/model";

// Re-export FlightRecord and XcScore from core for convenience
export type { FlightRecord, XcScore } from "@paranalyzer/core";
