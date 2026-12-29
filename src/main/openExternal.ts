import type { IpcMainInvokeEvent } from 'electron';

export type TrustedSenderCheck = (
  evt: IpcMainInvokeEvent
) => { ok: true; webContentsId: number } | { ok: false; error: string };

export interface OpenExternalDeps {
  checkTrustedIpcSender: TrustedSenderCheck;
  openExternal: (url: string) => Promise<void>;
}

const ALLOWED_EXTERNAL_PREFIX = /^(x-apple\.systempreferences:|ms-settings:|https:\/\/)/;

/**
 * Validate an external URL for `app:openExternal`.
 * Enforces the existing scheme allowlist, parses with `URL`, and rejects
 * malformed URLs or embedded `username`/`password` credentials.
 */
export function validateExternalUrl(url: unknown): { ok: true; url: string } | { ok: false; error: string } {
  if (typeof url !== 'string' || !url.trim() || url.includes('\0')) {
    return { ok: false, error: 'blocked url' };
  }
  if (!ALLOWED_EXTERNAL_PREFIX.test(url)) {
    return { ok: false, error: 'blocked url' };
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { ok: false, error: 'blocked url' };
  }
  if (
    parsed.protocol !== 'https:' &&
    parsed.protocol !== 'ms-settings:' &&
    parsed.protocol !== 'x-apple.systempreferences:'
  ) {
    return { ok: false, error: 'blocked url' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'blocked url' };
  }
  return { ok: true, url };
}

/**
 * Create the `app:openExternal` IPC handler with trusted sender validation
 * and strict credential-free external URL checks.
 */
export function createOpenExternalHandler(deps: OpenExternalDeps) {
  return async (evt: IpcMainInvokeEvent, url: unknown): Promise<{ ok: boolean; error?: string }> => {
    const sender = deps.checkTrustedIpcSender(evt);
    if (!sender.ok) return { ok: false, error: sender.error };
    const validated = validateExternalUrl(url);
    if (!validated.ok) return { ok: false, error: validated.error };
    await deps.openExternal(validated.url);
    return { ok: true };
  };
}
