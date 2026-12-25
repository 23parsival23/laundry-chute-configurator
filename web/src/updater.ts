/** Explicit user-initiated Tauri v2 Ed25519 updater helper (no background network calls). */

export interface UpdateCheckResult {
  readonly status: 'up-to-date' | 'available' | 'offline-preview' | 'error';
  readonly message: string;
  readonly version?: string;
}

interface TauriInternals {
  invoke?: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;
}

interface TauriUpdatePayload {
  readonly version?: string;
  readonly currentVersion?: string;
}

/**
 * Checks for a signed release ONLY when explicitly triggered by the user.
 * Uses Tauri v2's native IPC directly (zero bare external JS module specifier failures).
 */
export async function checkForUpdatesManually(currentVersion: string): Promise<UpdateCheckResult> {
  const win = window as unknown as { __TAURI_INTERNALS__?: TauriInternals };
  const invoke = win.__TAURI_INTERNALS__?.invoke;
  if (!invoke) {
    return {
      status: 'offline-preview',
      message: `v${currentVersion} · Browser-/Offline-Modus (Desktop-Updater inaktiv).`,
    };
  }
  try {
    const result = (await invoke('plugin:updater|check')) as TauriUpdatePayload | null;
    if (!result || !result.version) {
      return { status: 'up-to-date', message: `✓ Version v${currentVersion} ist aktuell.` };
    }
    return {
      status: 'available',
      version: result.version,
      message: `◆ Signiertes Update v${result.version} verfügbar (GitHub Releases).`,
    };
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    if (raw.includes('pubkey') || raw.includes('base64') || raw.includes('DUMMY') || raw.includes('decode')) {
      return {
        status: 'offline-preview',
        message: `v${currentVersion} · Updater noch nicht signiert (Ed25519-Key vor öffentlichem Release hinterlegen).`,
      };
    }
    return {
      status: 'error',
      message: `⚠ Update-Prüfung fehlgeschlagen: ${raw}`,
    };
  }
}
