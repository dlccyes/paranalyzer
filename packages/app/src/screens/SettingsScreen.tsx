import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useNavigate } from "react-router-dom";
import {
  getSettings,
  saveSettings,
  addSiteOption,
  renameSiteOption,
  removeSiteOption,
  clearAllData,
} from "../data/db";
import { recalcAll } from "../data/recalc";
import { exportBackup, importBackup } from "../data/backup";
import {
  connectDrive,
  disconnectDrive,
  backupToDrive,
  restoreFromDrive,
  getDriveSyncState,
  subscribeDriveSync,
  type DriveProgress,
} from "../data/drive";
import {
  backupToGitHub,
  connectGitHub,
  DEFAULT_GITHUB_BRANCH,
  DEFAULT_GITHUB_REPO,
  disconnectGitHub,
  getGitHubSyncState,
  restoreFromGitHub,
  subscribeGitHubSync,
  type GitHubProgress,
} from "../data/github";
import { getPlatform } from "../platform";
import type { Settings } from "../data/model";

function driveProgressLabel(p: DriveProgress): string {
  if (p.stage === "authorizing") return "Authorizing…";
  if (p.stage === "preparing") return "Preparing…";
  if (p.stage === "uploading") return "Uploading…";
  if (p.stage === "downloading") return "Downloading…";
  if (p.stage === "importing") return `Importing… ${p.done}/${p.total}`;
  return "Working…";
}

function githubProgressLabel(p: GitHubProgress): string {
  if (p.stage === "connecting") return "Connecting…";
  if (p.stage === "preparing") return "Preparing…";
  if (p.stage === "uploading") return `Uploading… ${p.done}/${p.total}`;
  if (p.stage === "committing") return "Committing…";
  if (p.stage === "downloading") return "Downloading…";
  if (p.stage === "importing") return `Importing… ${p.done}/${p.total}`;
  return "Working…";
}

export function SettingsScreen() {
  const navigate = useNavigate();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [recalcProgress, setRecalcProgress] = useState<string | null>(null);
  const [driveProgress, setDriveProgress] = useState<DriveProgress | null>(null);
  const [githubProgress, setGithubProgress] = useState<GitHubProgress | null>(null);
  const [ghRepo, setGhRepo] = useState(DEFAULT_GITHUB_REPO);
  const [ghBranch, setGhBranch] = useState(DEFAULT_GITHUB_BRANCH);
  const [ghToken, setGhToken] = useState("");
  const [newSiteName, setNewSiteName] = useState("");
  const [editingSiteIdx, setEditingSiteIdx] = useState<number | null>(null);
  const [editSiteValue, setEditSiteValue] = useState("");
  const driveSync = useSyncExternalStore(subscribeDriveSync, getDriveSyncState, getDriveSyncState);
  const githubSync = useSyncExternalStore(subscribeGitHubSync, getGitHubSyncState, getGitHubSyncState);

  useEffect(() => {
    getSettings().then((s) => {
      setSettings(s);
      if (s.github?.repo) setGhRepo(s.github.repo);
      if (s.github?.branch) setGhBranch(s.github.branch);
    });
  }, []);

  const persist = async (next: Settings) => {
    setSettings(next);
    await saveSettings(next, { markDirty: true });
  };

  const toast = (msg: string) => {
    setStatus(msg);
    setTimeout(() => setStatus(null), 3000);
  };

  const doRecalc = async () => {
    setBusy(true);
    setRecalcProgress("Starting…");
    try {
      const { updated, failed } = await recalcAll((done, total) => {
        setRecalcProgress(`${done} / ${total}`);
      });
      setRecalcProgress(null);
      toast(`Recalculated ${updated} flight${updated === 1 ? "" : "s"}${failed ? ` (${failed} failed)` : ""}`);
    } catch (err) {
      setRecalcProgress(null);
      toast(err instanceof Error ? err.message : "Error");
    } finally {
      setBusy(false);
    }
  };

  // Changing an analysis threshold persists immediately, then recalculates all
  // stored flights after a short debounce so rapid edits coalesce into one run.
  const recalcTimer = useRef<number | null>(null);
  const persistAndRecalc = (next: Settings) => {
    void persist(next);
    if (recalcTimer.current != null) clearTimeout(recalcTimer.current);
    recalcTimer.current = window.setTimeout(() => {
      recalcTimer.current = null;
      void doRecalc();
    }, 800);
  };
  useEffect(() => () => {
    if (recalcTimer.current != null) clearTimeout(recalcTimer.current);
  }, []);

  const run = async (fn: () => Promise<void>, success: string) => {
    setBusy(true);
    try { await fn(); if (success) toast(success); }
    catch (err) { setDriveProgress(null); setGithubProgress(null); toast(err instanceof Error ? err.message : "Error"); }
    finally { setBusy(false); }
  };

  const handleExport = () =>
    run(async () => { await exportBackup(); }, "Backup saved");

  const handleImport = async () => {
    const json = await getPlatform().pickBackupFile();
    if (!json) return;
    const { imported, skipped } = await importBackup(json, "merge");
    toast(`Imported ${imported} flights, skipped ${skipped}`);
  };

  const handleAddSite = async () => {
    const name = newSiteName.trim();
    if (!name || !settings) return;
    const updated = await addSiteOption(name);
    setNewSiteName("");
    setSettings({ ...settings, sites: updated });
  };

  const handleRenameSite = async (oldName: string) => {
    const trimmed = editSiteValue.trim();
    if (!trimmed || !settings) { setEditingSiteIdx(null); return; }
    const updated = await renameSiteOption(oldName, trimmed);
    setEditingSiteIdx(null);
    setSettings({ ...settings, sites: updated });
  };

  const handleRemoveSite = async (name: string) => {
    if (!settings) return;
    if (!confirm(`Remove site "${name}"? It will be cleared from all flights.`)) return;
    const updated = await removeSiteOption(name);
    setSettings({ ...settings, sites: updated });
  };

  const handleClearAll = async () => {
    if (!confirm("Remove ALL flights and reset settings? Google Drive connection will be kept. This cannot be undone.")) return;
    await clearAllData();
    const fresh = await getSettings();
    setSettings(fresh);
    toast("All data removed");
  };

  if (!settings) return <div className="screen"><div className="loading">Loading…</div></div>;

  const driveConnected = settings.drive?.connected ?? false;
  const lastBackupAt = driveSync.lastBackupAt ?? settings.lastBackupAt;
  const githubConnected = settings.github?.connected ?? false;
  const githubLastBackupAt = githubSync.lastBackupAt ?? settings.github?.lastBackupAt;
  const apkUrl = getPlatform().apkUrl;

  return (
    <div className="screen">
      <header className="app-header">
        <button className="btn btn-sm btn-ghost" onClick={() => navigate(-1)}>← Back</button>
        <span className="app-title">Settings</span>
      </header>

      <div className="settings-body">
        {status && <div className="status-toast">{status}</div>}

        <section className="settings-section">
          <h3>Units</h3>
          <div className="unit-toggle">
            {(["metric", "imperial"] as const).map((sys) => (
              <button
                key={sys}
                className={settings.units === sys ? "active" : ""}
                onClick={() => persist({ ...settings, units: sys })}
              >
                {sys === "metric" ? "Metric" : "Imperial"}
              </button>
            ))}
          </div>
        </section>

        <section className="settings-section">
          <h3>Date format</h3>
          <div className="unit-toggle">
            <button
              className={settings.dateFormat === "dmy" ? "active" : ""}
              onClick={() => persist({ ...settings, dateFormat: "dmy" })}
            >
              DD.MM.YYYY
            </button>
            <button
              className={settings.dateFormat === "ymd" ? "active" : ""}
              onClick={() => persist({ ...settings, dateFormat: "ymd" })}
            >
              YYYY-MM-DD
            </button>
          </div>
        </section>

        <section className="settings-section">
          <h3>Thermals</h3>
          <div className="settings-field-row">
            <label htmlFor="thermal-min-turns">Turn threshold</label>
            <div className="settings-input-group">
              <input
                id="thermal-min-turns"
                type="number"
                min={0}
                max={10}
                step={0.5}
                value={settings.thermalMinTurns}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (!Number.isFinite(n)) return;
                  persistAndRecalc({ ...settings, thermalMinTurns: Math.min(10, Math.max(0, n)) });
                }}
              />
              <span className="settings-input-unit">turns</span>
            </div>
          </div>
          <div className="settings-field-row">
            <label htmlFor="thermal-bridge-gap">Bridge gap</label>
            <div className="settings-input-group">
              <input
                id="thermal-bridge-gap"
                type="number"
                min={0}
                max={120}
                step={1}
                value={settings.thermalBridgeGapSec}
                onChange={(e) => {
                  const n = Math.round(Number(e.target.value));
                  if (!Number.isFinite(n)) return;
                  persistAndRecalc({ ...settings, thermalBridgeGapSec: Math.min(120, Math.max(0, n)) });
                }}
              />
              <span className="settings-input-unit">s</span>
            </div>
          </div>
          <p className="settings-note">
            A climbing circle must complete at least this many full turns to count as a thermal.
            Circling sections separated by the bridge gap or less are merged before detection.
            Changing this recalculates all stored flights automatically.
          </p>
        </section>

        <section className="settings-section">
          <h3>Ridge soaring</h3>
          <div className="settings-field-row">
            <label htmlFor="ridge-bridge-gap">Bridge gap</label>
            <div className="settings-input-group">
              <input
                id="ridge-bridge-gap"
                type="number"
                min={0}
                max={120}
                step={1}
                value={settings.ridgeBridgeGapSec}
                onChange={(e) => {
                  const n = Math.round(Number(e.target.value));
                  if (!Number.isFinite(n)) return;
                  persistAndRecalc({ ...settings, ridgeBridgeGapSec: Math.min(120, Math.max(0, n)) });
                }}
              />
              <span className="settings-input-unit">s</span>
            </div>
          </div>
          <p className="settings-note">
            Consecutive ridge-soaring runs separated by a shorter gap are merged into one.
            Larger values join runs split by brief turns; smaller values keep them apart.
            Changing this recalculates all stored flights automatically.
          </p>
        </section>

        <section className="settings-section">
          <h3>Sites</h3>
          <div className="sites-list">
            {settings.sites.length === 0 && (
              <p className="settings-note">No sites yet — add one below or set it on a flight.</p>
            )}
            {settings.sites.map((s, i) => (
              <div key={s} className="site-list-row">
                {editingSiteIdx === i ? (
                  <input
                    className="site-edit-input"
                    autoFocus
                    value={editSiteValue}
                    onChange={(e) => setEditSiteValue(e.target.value)}
                    onBlur={() => handleRenameSite(s)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleRenameSite(s);
                      if (e.key === "Escape") setEditingSiteIdx(null);
                    }}
                  />
                ) : (
                  <span className="site-list-name">{s}</span>
                )}
                <div className="site-list-actions">
                  <button
                    className="btn btn-xs btn-ghost"
                    onClick={() => { setEditingSiteIdx(i); setEditSiteValue(s); }}
                  >
                    Rename
                  </button>
                  <button
                    className="btn btn-xs btn-ghost"
                    style={{ color: "var(--clr-danger)" }}
                    onClick={() => handleRemoveSite(s)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="site-add-row">
            <input
              className="site-add-input"
              placeholder="New site name…"
              value={newSiteName}
              onChange={(e) => setNewSiteName(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") handleAddSite(); }}
            />
            <button className="btn btn-sm" onClick={handleAddSite} disabled={!newSiteName.trim()}>
              Add
            </button>
          </div>
        </section>

        <section className="settings-section">
          <h3>Local backup</h3>
          <div className="settings-row">
            <button className="btn" onClick={handleExport} disabled={busy}>
              Export backup (JSON)
            </button>
            <button className="btn btn-ghost" onClick={handleImport} disabled={busy}>
              Import backup
            </button>
          </div>
        </section>

        <section className="settings-section">
          <h3>Google Drive</h3>
          {!driveConnected ? (
            <button
              className="btn"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await connectDrive();
                  const s = await getSettings();
                  setSettings(s);
                }, "Connected to Google Drive")
              }
            >
              Connect Google Drive
            </button>
          ) : (
            <div className="settings-row">
              <button
                className="btn"
                disabled={busy}
                onClick={() => run(async () => {
                  await backupToDrive((p) => setDriveProgress(p));
                  setDriveProgress(null);
                  const s = await getSettings();
                  setSettings({ ...s });
                }, "Backup uploaded to Drive")}
              >
                {driveProgress && driveProgress.stage !== "importing"
                  ? driveProgressLabel(driveProgress)
                  : driveProgress?.stage === "importing"
                    ? `Preparing… ${driveProgress.done}/${driveProgress.total}`
                    : "Back up now"}
              </button>
              <button
                className="btn btn-ghost"
                disabled={busy}
                onClick={async () => {
                  const mode = confirm("Replace all local data with Drive backup?") ? "replace" : "merge";
                  await run(async () => {
                    const { imported, skipped } = await restoreFromDrive(mode, (p) => setDriveProgress(p));
                    setDriveProgress(null);
                    const s = await getSettings();
                    setSettings({ ...s });
                    toast(`Restored: ${imported} imported, ${skipped} skipped`);
                  }, "");
                }}
              >
                {driveProgress
                  ? driveProgress.stage === "importing"
                    ? `Importing… ${driveProgress.done}/${driveProgress.total}`
                    : driveProgressLabel(driveProgress)
                  : "Import backup from Drive"}
              </button>
              <button
                className="btn btn-ghost"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await disconnectDrive();
                    const s = await getSettings();
                    setSettings({ ...s });
                  }, "Disconnected")
                }
              >
                Disconnect
              </button>
            </div>
          )}
          {lastBackupAt && (
            <p className="settings-note">
              Last backup: {new Date(lastBackupAt).toLocaleString()}
              {driveConnected && driveSync.status === "synced" && " · Up to date"}
              {driveConnected && driveSync.status === "pending" && " · Auto-backup scheduled…"}
              {driveConnected && driveSync.status === "backing_up" && " · Backing up…"}
              {driveConnected && driveSync.status === "needs_auth" && " · Unsaved changes (click Back up now)"}
              {driveConnected && driveSync.status === "error" && ` · Auto-backup failed${driveSync.error ? ` (${driveSync.error})` : ""}`}
            </p>
          )}
          {!lastBackupAt && driveConnected && (
            <p className="settings-note">
              {driveSync.status === "pending" && "Auto-backup scheduled…"}
              {driveSync.status === "backing_up" && "Backing up…"}
              {driveSync.status === "needs_auth" && "Unsaved changes: click Back up now to sync."}
              {driveSync.status === "error" && `Auto-backup failed${driveSync.error ? `: ${driveSync.error}` : ""}`}
            </p>
          )}
          {driveConnected && (
            <p className="settings-note">
              Changes back up automatically after edits. On web, silent backups run while your 1-hour Google session is active; afterward, click &ldquo;Sync pending&rdquo; in the header.
            </p>
          )}
        </section>

        <section className="settings-section">
          <h3>GitHub backup</h3>
          {!githubConnected ? (
            <div className="github-form">
              <div className="github-form-row">
                <input
                  className="site-add-input"
                  type="text"
                  placeholder="owner/repo (e.g. dlccyes/paranalyzer-data)"
                  value={ghRepo}
                  onChange={(e) => setGhRepo(e.target.value)}
                  disabled={busy}
                />
                <input
                  className="site-add-input github-branch-input"
                  type="text"
                  placeholder="main"
                  value={ghBranch}
                  onChange={(e) => setGhBranch(e.target.value)}
                  disabled={busy}
                />
              </div>
              <div className="github-form-row">
                <input
                  className="site-add-input"
                  type="password"
                  autoComplete="off"
                  placeholder="Fine-grained PAT (Contents: Read and write)"
                  value={ghToken}
                  onChange={(e) => setGhToken(e.target.value)}
                  disabled={busy}
                />
                <button
                  type="button"
                  className="btn"
                  disabled={busy || !ghRepo.trim() || !ghToken.trim()}
                  onClick={() =>
                    run(async () => {
                      await connectGitHub(ghRepo, ghBranch, ghToken);
                      setGhToken("");
                      const s = await getSettings();
                      setSettings({ ...s });
                    }, "Connected to GitHub")
                  }
                >
                  Connect GitHub
                </button>
              </div>
              <p className="settings-note">
                Create a{" "}
                <a
                  href="https://github.com/settings/personal-access-tokens/new"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    if (getPlatform().isNative) {
                      e.preventDefault();
                      void getPlatform().openExternal("https://github.com/settings/personal-access-tokens/new");
                    }
                  }}
                >
                  fine-grained PAT
                </a>{" "}
                scoped only to your private backup repo with Contents: Read and write. The token stays on this device and is never included in backups.
              </p>
            </div>
          ) : (
            <>
              <p className="settings-note">
                Repo: <code>{settings.github?.repo}</code> ({settings.github?.branch || DEFAULT_GITHUB_BRANCH})
              </p>
              <div className="settings-row">
                <button
                  type="button"
                  className="btn"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await backupToGitHub((p) => setGithubProgress(p));
                      setGithubProgress(null);
                      const s = await getSettings();
                      setSettings({ ...s });
                    }, "Backup pushed to GitHub")
                  }
                >
                  {githubProgress && githubProgress.stage !== "downloading" && githubProgress.stage !== "importing"
                    ? githubProgressLabel(githubProgress)
                    : "Back up now"}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={busy}
                  onClick={async () => {
                    const mode = confirm("Replace all local data with GitHub backup? (Cancel to merge)") ? "replace" : "merge";
                    await run(async () => {
                      const { imported, skipped } = await restoreFromGitHub(mode, (p) => setGithubProgress(p));
                      setGithubProgress(null);
                      const s = await getSettings();
                      setSettings({ ...s });
                      toast(`Restored: ${imported} imported, ${skipped} skipped`);
                    }, "");
                  }}
                >
                  {githubProgress && (githubProgress.stage === "downloading" || githubProgress.stage === "importing")
                    ? githubProgressLabel(githubProgress)
                    : "Import backup from GitHub"}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await disconnectGitHub();
                      const s = await getSettings();
                      setSettings({ ...s });
                    }, "Disconnected GitHub")
                  }
                >
                  Disconnect
                </button>
              </div>
              {githubLastBackupAt && (
                <p className="settings-note">
                  Last backup: {new Date(githubLastBackupAt).toLocaleString()}
                  {githubSync.status === "synced" && " · Up to date"}
                  {githubSync.status === "pending" && " · Auto-backup scheduled…"}
                  {githubSync.status === "backing_up" && " · Backing up…"}
                  {githubSync.status === "error" && ` · Auto-backup failed${githubSync.error ? ` (${githubSync.error})` : ""}`}
                </p>
              )}
              {!githubLastBackupAt && (
                <p className="settings-note">
                  {githubSync.status === "pending" && "Auto-backup scheduled…"}
                  {githubSync.status === "backing_up" && "Backing up…"}
                  {githubSync.status === "error" && `Auto-backup failed${githubSync.error ? `: ${githubSync.error}` : ""}`}
                </p>
              )}
              <p className="settings-note">
                Changes push silently after edits on both web and Android. Raw tracks upload once under <code>tracks/</code>; metadata edits push only <code>index.json</code>.
              </p>
            </>
          )}
        </section>

        {apkUrl && (
          <section className="settings-section">
            <h3>Android app</h3>
            <a
              className="btn"
              href={apkUrl}
              download
              style={{ textDecoration: "none" }}
              onClick={(e) => {
                const p = getPlatform();
                if (p.isNative) {
                  e.preventDefault();
                  void p.openExternal(apkUrl);
                }
              }}
            >
              📲 Download Android app
            </a>
            <p className="settings-note">
              Enable "Install unknown apps" for your browser to sideload.
            </p>
          </section>
        )}

        <section className="settings-section">
          <h3>Maintenance</h3>
          <div className="settings-row">
            <button
              className="btn btn-ghost"
              disabled={busy}
              onClick={doRecalc}
            >
              {recalcProgress ? `Recalculating… ${recalcProgress}` : "Recalculate all flights"}
            </button>
          </div>
          <p className="settings-note">Re-runs analysis on every stored flight. Updates scores, ridge detection, and all derived stats. Keeps your notes, sites, and XContest links. Runs automatically when you change a threshold above.</p>
        </section>

        <section className="settings-section">
          <h3>Data</h3>
          <button
            className="btn btn-ghost"
            style={{ color: "var(--clr-danger)", borderColor: "var(--clr-danger)" }}
            disabled={busy}
            onClick={handleClearAll}
          >
            Remove all data
          </button>
          <p className="settings-note">Clears all flights and resets settings. Keeps Drive connection.</p>
        </section>

        <section className="settings-section">
          <h3>About</h3>
          <p className="settings-note">Paranalyzer · paragliding flight logger</p>
        </section>
      </div>
    </div>
  );
}
