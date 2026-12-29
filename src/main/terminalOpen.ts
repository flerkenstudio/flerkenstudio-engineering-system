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
  platform?: NodeJS.Platform;
}

interface SpawnResult {
  ok: boolean;
  error?: string;
  enoent?: boolean;
}

function runSpawn(
  spawnFn: typeof nodeSpawn,
  cmd: string,
  args: string[],
  options: { cwd?: string; shell: false }
): Promise<SpawnResult> {
  return new Promise<SpawnResult>((resolve) => {
    let settled = false;
    const finish = (res: SpawnResult) => {
      if (settled) return;
      settled = true;
      resolve(res);
    };
    const p = spawnFn(cmd, args, options);
    let err = '';
    p.stderr?.on('data', (d) => { err += String(d); });
    p.on('error', (e: NodeJS.ErrnoException) => {
      finish({ ok: false, error: e.message, enoent: e.code === 'ENOENT' });
    });
    p.on('close', (code) => {
      if (code === 0) finish({ ok: true });
      else finish({ ok: false, error: err.trim() || `${cmd} exited ${code}` });
    });
  });
}

/**
 * Create the `terminal:openAtFolder` IPC handler with sender validation,
 * canonical agent-CWD authorization, and directory verification.
 */
export function createTerminalOpenHandler(deps: TerminalOpenDeps) {
  const spawnFn = deps.spawn ?? nodeSpawn;
  const lstatFn = deps.lstat ?? lstatSync;
  const platform = deps.platform ?? process.platform;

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
    if (platform === 'darwin') {
      const res = await runSpawn(spawnFn, 'open', ['-a', 'Terminal', auth.path], { shell: false });
      return res.ok ? { ok: true } : { ok: false, error: res.error };
    }
    if (platform === 'win32') {
      const wtRes = await runSpawn(spawnFn, 'wt.exe', ['-d', auth.path], { shell: false });
      if (wtRes.ok || !wtRes.enoent) {
        return wtRes.ok ? { ok: true } : { ok: false, error: wtRes.error };
      }
      const cmdRes = await runSpawn(
        spawnFn,
        'cmd.exe',
        ['/c', 'start', '', 'cmd.exe'],
        { cwd: auth.path, shell: false }
      );
      return cmdRes.ok ? { ok: true } : { ok: false, error: cmdRes.error };
    }
    return { ok: false, error: `Opening an external terminal is not supported on ${platform}` };
  };
}
