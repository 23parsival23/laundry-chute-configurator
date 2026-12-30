/** SolidCraft-inspired Tauri v2 Ed25519 updater (auto-check on startup/daily, release notes, progress, skip, snooze). */

export const RELEASES_PAGE_URL = 'https://github.com/23parsival23/laundry-chute-configurator/releases/latest';
export const MANUAL_COOLDOWN_MS = 30_000;
export const DAILY_CHECK_MS = 24 * 60 * 60 * 1000;
export const REMIND_DELAY_MS = 3 * 24 * 60 * 60 * 1000;

const KEY_AUTO_CHECK = 'lcc.updater.autoCheck';
const KEY_LAST_CHECK = 'lcc.updater.lastCheckedAt';
const KEY_SKIPPED = 'lcc.updater.skippedVersion';
const KEY_REMIND = 'lcc.updater.remindUntil';

export interface AvailableUpdate {
  readonly rid: number;
  readonly currentVersion: string;
  readonly version: string;
  readonly date?: string;
  readonly body?: string;
}

export interface UpdateCheckResult {
  readonly status: 'up-to-date' | 'available' | 'offline-preview' | 'error';
  readonly message: string;
  readonly version?: string;
  readonly update?: AvailableUpdate;
}

export interface UpdatePrefs {
  readonly autoCheck: boolean;
  readonly lastCheckedAt: string | null;
  readonly skippedVersion: string | null;
  readonly remindUntilMs: number;
}

export interface DownloadProgress {
  readonly phase: 'started' | 'progress' | 'finished';
  readonly downloadedBytes: number;
  readonly totalBytes: number;
}

interface TauriInternals {
  invoke?: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;
  transformCallback?: (callback: (payload: unknown) => void, once?: boolean) => number;
}

interface RawUpdateMeta {
  readonly rid?: number;
  readonly currentVersion?: string;
  readonly version?: string;
  readonly date?: string;
  readonly body?: string;
}

interface RawDownloadEvent {
  readonly event?: string;
  readonly data?: {
    readonly contentLength?: number;
    readonly chunkLength?: number;
  };
}

export function loadUpdatePrefs(): UpdatePrefs {
  const autoRaw = localStorage.getItem(KEY_AUTO_CHECK);
  const autoCheck = autoRaw === null ? true : autoRaw === 'true'; // default ON per user request
  const lastCheckedAt = localStorage.getItem(KEY_LAST_CHECK);
  const skippedVersion = localStorage.getItem(KEY_SKIPPED);
  const remindRaw = Number(localStorage.getItem(KEY_REMIND) || '0');
  return {
    autoCheck,
    lastCheckedAt,
    skippedVersion,
    remindUntilMs: Number.isFinite(remindRaw) ? remindRaw : 0,
  };
}

export function saveAutoCheck(enabled: boolean): void {
  localStorage.setItem(KEY_AUTO_CHECK, enabled ? 'true' : 'false');
}

export function skipVersion(version: string): void {
  localStorage.setItem(KEY_SKIPPED, version);
}

export function remindLater(days = 3): void {
  localStorage.setItem(KEY_REMIND, String(Date.now() + days * 24 * 60 * 60 * 1000));
}

export function shouldShowUpdatePill(version: string, prefs: UpdatePrefs): boolean {
  if (prefs.skippedVersion === version) return false;
  if (prefs.remindUntilMs > Date.now()) return false;
  return true;
}

export async function checkForUpdatesManually(currentVersion: string): Promise<UpdateCheckResult> {
  const win = window as unknown as { __TAURI_INTERNALS__?: TauriInternals };
  const invoke = win.__TAURI_INTERNALS__?.invoke;
  const nowIso = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  localStorage.setItem(KEY_LAST_CHECK, nowIso);

  if (!invoke) {
    return {
      status: 'offline-preview',
      message: `v${currentVersion} · Browser-/Offline-Modus (Desktop-Updater inaktiv).`,
    };
  }
  try {
    const result = (await invoke('plugin:updater|check')) as RawUpdateMeta | null;
    if (!result || !result.version || typeof result.rid !== 'number') {
      return { status: 'up-to-date', message: `✓ Version v${currentVersion} ist aktuell.` };
    }
    const update: AvailableUpdate = {
      rid: result.rid,
      currentVersion: result.currentVersion ?? currentVersion,
      version: result.version,
      ...(result.date ? { date: result.date } : {}),
      ...(result.body ? { body: result.body } : {}),
    };
    return {
      status: 'available',
      version: result.version,
      update,
      message: `Update v${result.version} ist verfügbar.`,
    };
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    if (raw.includes('pubkey') || raw.includes('base64') || raw.includes('DUMMY') || raw.includes('decode')) {
      return {
        status: 'offline-preview',
        message: `v${currentVersion} · Updater noch nicht signiert (Ed25519-Key hinterlegen).`,
      };
    }
    return {
      status: 'error',
      message: `⚠ Update-Prüfung fehlgeschlagen: ${raw}`,
    };
  }
}

export async function installAvailableUpdate(
  update: AvailableUpdate,
  onProgress: (p: DownloadProgress) => void,
): Promise<void> {
  const win = window as unknown as { __TAURI_INTERNALS__?: TauriInternals };
  const internals = win.__TAURI_INTERNALS__;
  if (!internals?.invoke || !internals.transformCallback) {
    throw new Error('Desktop-Updater ist in dieser Umgebung nicht verfügbar.');
  }
  let downloadedBytes = 0;
  let totalBytes = 0;

  const cbId = internals.transformCallback((raw) => {
    const ev = raw as RawDownloadEvent;
    if (ev.event === 'Started') {
      totalBytes = ev.data?.contentLength ?? 0;
      onProgress({ phase: 'started', downloadedBytes: 0, totalBytes });
    } else if (ev.event === 'Progress') {
      downloadedBytes += ev.data?.chunkLength ?? 0;
      onProgress({ phase: 'progress', downloadedBytes, totalBytes });
    } else if (ev.event === 'Finished') {
      onProgress({ phase: 'finished', downloadedBytes: totalBytes || downloadedBytes, totalBytes });
    }
  });

  await internals.invoke('plugin:updater|download_and_install', {
    rid: update.rid,
    onEvent: `__CHANNEL__:${cbId}`,
    restartAfterInstall: true,
  });
}
