import { spawn as nodeSpawn } from 'node:child_process';
import { lstatSync } from 'node:fs';
import type { IpcMainInvokeEvent } from 'electron';
import type { PathAuthorizer } from './pathAuth';

export type TrustedSenderCheck = (
  evt: IpcMainInvokeEvent
) => { ok: true; webContentsId: number } | { ok: false; error: string };

export interface TerminalOpenDeps {
  checkTrustedIpcSender: TrustedSenderCheck;
  pathAuthorizer:
    | Pick<PathAuthorizer, 'authorizeAgentCwd'>
    | (() => Pick<PathAuthorizer, 'authorizeAgentCwd'>);
  spawn?: typeof nodeSpawn;
  lstat?: typeof lstatSync;
}

/**
 * Create the `terminal:openAtFolder` IPC handler with sender validation,
 * canonical agent-CWD authorization, and directory verification.
 */
export function createTerminalOpenHandler(deps: TerminalOpenDeps) {
  const spawnFn = deps.spawn ?? nodeSpawn;
  const lstatFn = deps.lstat ?? lstatSync;

  return async (evt: IpcMainInvokeEvent, cwd: unknown): Promise<{ ok: boolean; error?: string }> => {
    const sender = deps.checkTrustedIpcSender(evt);
    if (!sender.ok) return { ok: false, error: sender.error };
    if (typeof cwd !== 'string' || !cwd.trim() || cwd.includes('\0')) {
      return { ok: false, error: 'invalid cwd' };
    }
    const authorizer =
      typeof deps.pathAuthorizer === 'function' ? deps.pathAuthorizer() : deps.pathAuthorizer;
    const auth = await authorizer.authorizeAgentCwd(cwd, sender.webContentsId);
    if (!auth.ok) return { ok: false, error: auth.error };
    try {
      const st = lstatFn(auth.path);
      if (st.isSymbolicLink() || !st.isDirectory()) {
        return { ok: false, error: 'target is not a directory' };
      }
    } catch {
      return { ok: false, error: 'target directory does not exist' };
    }
    return new Promise<{ ok: boolean; error?: string }>((resolve) => {
      const p = spawnFn('open', ['-a', 'Terminal', auth.path]);
      let err = '';
      p.stderr?.on('data', (d) => { err += String(d); });
      p.on('error', (e) => resolve({ ok: false, error: e.message }));
      p.on('close', (code) => {
        if (code === 0) resolve({ ok: true });
        else resolve({ ok: false, error: err.trim() || `open exited ${code}` });
      });
    });
  };
}
