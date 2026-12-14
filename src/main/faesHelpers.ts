import { execFile as nodeExecFile } from 'node:child_process';
import { lstatSync } from 'node:fs';
import { basename } from 'node:path';
import { isDeviceNamespacePath, isUncPath } from '../core/canonicalPath';
import type { FaesGuardBlockedEvent } from '../shared/faesGuard';

export type BashCommitClassification =
  | { kind: 'not-bash' }
  | { kind: 'non-commit' }
  | { kind: 'direct-git-commit' }
  | { kind: 'ambiguous-commit'; reason: string };

export interface SecretGuardResult {
  allow: boolean;
  reason?: string;
  authorizedRoot?: string;
}

export type ExecFileLike = (
  file: string,
  args: readonly string[],
  options: {
    cwd: string;
    timeout: number;
    maxBuffer: number;
    windowsHide: boolean;
    env: NodeJS.ProcessEnv;
  },
  callback: (error: (Error & { code?: number | string; killed?: boolean; signal?: string }) | null, stdout: string, stderr: string) => void
) => void;

export interface RunSecretGuardOpts {
  agentCwd: string | null | undefined;
  authorizeGitCwd: (cwd: string) => Promise<{ ok: true; path: string } | { ok: false; error: string }>;
  resolveScript: () => string | null;
  nodeExecutable?: string;
  execFileFn?: ExecFileLike;
  timeoutMs?: number;
  maxBuffer?: number;
}

export interface PreToolUseSecretGuardDeps {
  isEnabled: () => boolean;
  getTrustedAgentCwd: (agentId: string) => string | null | undefined;
  authorizeGitCwd: (cwd: string) => Promise<{ ok: true; path: string } | { ok: false; error: string }>;
  resolveScript: () => string | null;
  nodeExecutable?: string;
  execFileFn?: ExecFileLike;
  timeoutMs?: number;
  maxBuffer?: number;
}

const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_BUFFER = 1024 * 1024;
const WRAPPER_EXECUTABLES = new Set([
  'sh', 'bash', 'zsh', 'dash', 'ksh', 'fish', 'cmd', 'powershell', 'pwsh',
  'eval', 'exec', 'source', '.', 'env', 'xargs', 'nohup', 'timeout',
  'command', 'builtin', 'time', 'nice', 'ionice', 'stdbuf'
]);
const GIT_VALUE_FLAGS = new Set([
  '-C', '-c', '--git-dir', '--work-tree', '--namespace', '--super-prefix', '--config-env'
]);

/**
 * Split a simple shell command into tokens respecting single and double quotes.
 * Returns null if unclosed quotes or shell chaining/subshell operators appear outside quotes.
 */
function tokenizeSimpleShellCommand(command: string): string[] | null {
  const tokens: string[] = [];
  let cur = '';
  let inToken = false;
  let quote: "'" | '"' | null = null;

  for (let i = 0; i < command.length; i++) {
    const ch = command[i];
    if (quote) {
      if (ch === '\\' && quote === '"' && i + 1 < command.length) {
        cur += command[++i];
        continue;
      }
      if (ch === quote) {
        quote = null;
        continue;
      }
      if (quote === '"' && (ch === '`' || (ch === '$' && command[i + 1] === '('))) {
        return null;
      }
      cur += ch;
      inToken = true;
      continue;
    }

    if (ch === "'" || ch === '"') {
      quote = ch;
      inToken = true;
      continue;
    }
    if (ch === '\\' && i + 1 < command.length) {
      cur += command[++i];
      inToken = true;
      continue;
    }
    if (
      ch === ';' ||
      ch === '|' ||
      ch === '&' ||
      ch === '\n' ||
      ch === '\r' ||
      ch === '`' ||
      ch === '(' ||
      ch === ')' ||
      ch === '{' ||
      ch === '}'
    ) {
      return null;
    }
    if ((ch === '$' || ch === '<' || ch === '>') && command[i + 1] === '(') {
      return null;
    }
    if (/\s/.test(ch)) {
      if (inToken) {
        tokens.push(cur);
        cur = '';
        inToken = false;
      }
      continue;
    }
    cur += ch;
    inToken = true;
  }

  if (quote !== null) return null;
  if (inToken) tokens.push(cur);
  return tokens;
}

function mentionsGitCommit(command: string): boolean {
  return /\bgit\b/i.test(command) && /\bcommit\b/i.test(command);
}

/**
 * Conservatively classify a `PreToolUse` Bash tool invocation for `git commit`.
 * Simple standalone `git commit` commands return `direct-git-commit`; chained,
 * wrapped, subshell, `-C`/`--git-dir` targeted, or `-a`/`--all`/`--patch`
 * commands return `ambiguous-commit` so they fail closed instead of bypassing
 * the staged scan.
 */
export function classifyBashCommandForCommit(toolName: unknown, toolInput: unknown): BashCommitClassification {
  if (toolName !== 'Bash') return { kind: 'not-bash' };
  const cmd =
    toolInput && typeof toolInput === 'object' && 'command' in toolInput
      ? (toolInput as { command?: unknown }).command
      : undefined;
  if (typeof cmd !== 'string' || !cmd.trim()) return { kind: 'non-commit' };

  const tokens = tokenizeSimpleShellCommand(cmd);
  if (!tokens) {
    return mentionsGitCommit(cmd)
      ? {
          kind: 'ambiguous-commit',
          reason:
            'secret-guard blocked: chained, subshell, or quoted git commit cannot be verified safely before staging; run git add and git commit as separate commands'
        }
      : { kind: 'non-commit' };
  }

  // Skip leading ENV=VAL assignments
  let idx = 0;
  while (idx < tokens.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[idx])) {
    idx++;
  }
  if (idx >= tokens.length) return { kind: 'non-commit' };

  const exe = basename(tokens[idx]).replace(/\.(exe|cmd|bat)$/i, '').toLowerCase();
  if (WRAPPER_EXECUTABLES.has(exe)) {
    return mentionsGitCommit(cmd)
      ? {
          kind: 'ambiguous-commit',
          reason:
            'secret-guard blocked: shell/wrapper git commit cannot be verified safely; run git commit directly'
        }
      : { kind: 'non-commit' };
  }
  if (exe !== 'git') return { kind: 'non-commit' };

  // Walk git global options before the subcommand
  let i = idx + 1;
  let targetsExternalGitDir = false;
  while (i < tokens.length) {
    const tok = tokens[i];
    if (tok === '--') {
      i++;
      break;
    }
    if (!tok.startsWith('-')) break;
    if (tok === '-C' || tok.startsWith('-C') && tok.length > 2 || tok.startsWith('--git-dir') || tok.startsWith('--work-tree')) {
      targetsExternalGitDir = true;
    }
    if (GIT_VALUE_FLAGS.has(tok)) {
      i += 2;
    } else {
      i++;
    }
  }

  if (i >= tokens.length || tokens[i] !== 'commit') {
    return { kind: 'non-commit' };
  }
  if (targetsExternalGitDir) {
    return {
      kind: 'ambiguous-commit',
      reason:
        'secret-guard blocked: git commit with -C/--git-dir/--work-tree targets an unverified repository path'
    };
  }

  for (let j = i + 1; j < tokens.length; j++) {
    const arg = tokens[j];
    if (arg === '--') break;
    if (
      /^-[^-]*[ap]/.test(arg) ||
      arg === '--all' ||
      arg === '--patch' ||
      arg === '--interactive'
    ) {
      return {
        kind: 'ambiguous-commit',
        reason:
          'secret-guard blocked: git commit -a/--all/--patch stages changes during commit; stage with git add first and run git commit'
      };
    }
  }

  return { kind: 'direct-git-commit' };
}

/**
 * Run canonical `faes-secret-guard.mjs --staged --json` in a validated agent
 * working directory. Fails closed on findings (exit 1), usage/runtime errors
 * (exit 2), missing helper, malformed JSON, or timeouts, without leaking
 * raw secret values.
 */
export async function runFaesSecretGuardStaged(opts: RunSecretGuardOpts): Promise<SecretGuardResult> {
  if (typeof opts.agentCwd !== 'string' || !opts.agentCwd.trim() || opts.agentCwd.includes('\0')) {
    return { allow: false, reason: 'secret-guard blocked: missing trusted agent working directory' };
  }

  const cwdAuth = await opts.authorizeGitCwd(opts.agentCwd);
  if (!cwdAuth.ok) {
    return { allow: false, reason: `secret-guard blocked: ${cwdAuth.error}` };
  }

  const scriptPath = opts.resolveScript();
  if (!scriptPath || isDeviceNamespacePath(scriptPath) || isUncPath(scriptPath)) {
    return { allow: false, reason: 'secret-guard blocked: canonical secret-guard helper unavailable' };
  }

  const nodeBin = opts.nodeExecutable ?? process.execPath;
  const execFileFn = opts.execFileFn ?? (nodeExecFile as unknown as ExecFileLike);
  const timeout = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxBuffer = opts.maxBuffer ?? DEFAULT_MAX_BUFFER;
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    ...(nodeBin === process.execPath ? { ELECTRON_RUN_AS_NODE: '1' } : {})
  };

  return new Promise<SecretGuardResult>((resolve) => {
    execFileFn(
      nodeBin,
      [scriptPath, '--staged', '--json'],
      { cwd: cwdAuth.path, timeout, maxBuffer, windowsHide: true, env },
      (error, stdout) => {
        if (!error) {
          resolve({ allow: true, authorizedRoot: cwdAuth.path });
          return;
        }
        if (error.killed || error.code === 'ETIMEDOUT') {
          resolve({ allow: false, reason: 'secret-guard blocked: staged scan timed out', authorizedRoot: cwdAuth.path });
          return;
        }
        if (error.code === 1) {
          try {
            const parsed: unknown = JSON.parse(stdout || '{}');
            const findingsList = Array.isArray(parsed)
              ? parsed
              : parsed && typeof parsed === 'object' && Array.isArray((parsed as { findings?: unknown }).findings)
                ? (parsed as { findings: unknown[] }).findings
                : null;
            if (findingsList && findingsList.length > 0) {
              const summary = findingsList
                .slice(0, 3)
                .map((f) => {
                  const rec = f && typeof f === 'object' ? (f as { rule?: unknown; file?: unknown; line?: unknown }) : {};
                  const rule = typeof rec.rule === 'string' ? rec.rule : 'secret';
                  const file = typeof rec.file === 'string' ? rec.file : '<unknown>';
                  const line = typeof rec.line === 'number' ? `:${rec.line}` : '';
                  return `${rule} (${file}${line})`;
                })
                .join(', ');
              resolve({
                allow: false,
                reason: `secret-guard blocked commit: ${findingsList.length} staged secret finding(s) [${summary}]`,
                authorizedRoot: cwdAuth.path
              });
              return;
            }
          } catch {
            // Fall through to fail-closed malformed output error
          }
          resolve({ allow: false, reason: 'secret-guard blocked: findings reported with malformed output', authorizedRoot: cwdAuth.path });
          return;
        }
        resolve({ allow: false, reason: 'secret-guard blocked: staged scan failed (helper error)', authorizedRoot: cwdAuth.path });
      }
    );
  });
}

/**
 * Create the opt-in `PreToolUse` guard callback for `HookServer`.
 * Emits a `FaesGuardBlockedEvent` only when a trusted registered agent
 * attempts an eligible operation that is actually blocked.
 */
export function createPreToolUseSecretGuard(deps: PreToolUseSecretGuardDeps) {
  return async (
    agentId: string | undefined,
    toolName: string | undefined,
    toolInput: unknown
  ): Promise<{ deny: true; reason: string; guardEvent?: FaesGuardBlockedEvent } | { deny: false }> => {
    if (!deps.isEnabled()) return { deny: false };
    const cls = classifyBashCommandForCommit(toolName, toolInput);
    if (cls.kind === 'not-bash' || cls.kind === 'non-commit') {
      return { deny: false };
    }
    const trustedCwd = agentId ? deps.getTrustedAgentCwd(agentId) : null;
    const buildEvent = (reason: string, authorizedRoot?: string): FaesGuardBlockedEvent | undefined => {
      if (!agentId || !trustedCwd) return undefined;
      return {
        agentId,
        ...(authorizedRoot ? { project: basename(authorizedRoot) || authorizedRoot } : {}),
        timestamp: Date.now(),
        category: 'secret-guard',
        reason,
        operation: 'git-commit'
      };
    };
    if (cls.kind === 'ambiguous-commit') {
      return { deny: true, reason: cls.reason, guardEvent: buildEvent(cls.reason) };
    }
    const res = await runFaesSecretGuardStaged({
      agentCwd: trustedCwd,
      authorizeGitCwd: deps.authorizeGitCwd,
      resolveScript: deps.resolveScript,
      nodeExecutable: deps.nodeExecutable,
      execFileFn: deps.execFileFn,
      timeoutMs: deps.timeoutMs,
      maxBuffer: deps.maxBuffer
    });
    if (!res.allow) {
      const reason = res.reason ?? 'secret-guard blocked commit';
      return { deny: true, reason, guardEvent: buildEvent(reason, res.authorizedRoot) };
    }
    return { deny: false };
  };
}

export const LEDGER_CANDIDATE_REL_PATHS = [
  'verification-ledger.tsv',
  'evidence/verification-ledger.tsv'
] as const;

export interface Python3Command {
  file: string;
  prefixArgs: string[];
}

export type VerifyLedgerStatus =
  | 'passed'
  | 'failed'
  | 'error'
  | 'disabled'
  | 'unauthorized'
  | 'missing-ledger'
  | 'missing-helper'
  | 'python-unavailable'
  | 'timeout';

export interface VerifyLedgerResult {
  ok: boolean;
  status: VerifyLedgerStatus;
  repoPath?: string;
  ledgerPath?: string;
  summary?: string;
  lines?: string[];
  error?: string;
}

export interface RunVerifyLedgerOpts {
  isEnabled: () => boolean;
  repoPath: unknown;
  authorizeRepoRoot: (rawRoot: unknown) => Promise<{ ok: true; path: string } | { ok: false; error: string }>;
  authorizeLedgerFile: (
    authorizedRoot: string,
    relPath: string
  ) => Promise<{ ok: true; path: string } | { ok: false; error: string }>;
  resolveScript: () => string | null;
  detectPython?: () => Promise<Python3Command | null>;
  execFileFn?: ExecFileLike;
  lstatFn?: typeof lstatSync;
  timeoutMs?: number;
  maxBuffer?: number;
}

const DEFAULT_LEDGER_TIMEOUT_MS = 15_000;
const DEFAULT_LEDGER_MAX_BUFFER = 512 * 1024;
const SAFE_PYTHON_ENV_KEYS = [
  'PATH',
  'Path',
  'SYSTEMROOT',
  'SystemRoot',
  'COMSPEC',
  'ComSpec',
  'PATHEXT',
  'WINDIR',
  'TEMP',
  'TMP',
  'HOME',
  'USERPROFILE',
  'LANG',
  'LC_ALL',
  'LC_CTYPE'
] as const;

/**
 * Construct a minimal environment for Python execution, stripping
 * `PYTHONINSPECT`, `PYTHONSTARTUP`, `PYTHONPATH`, `PYTHONHOME`, etc.
 */
export function sanitizePythonEnv(baseEnv: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const out: NodeJS.ProcessEnv = {};
  for (const key of SAFE_PYTHON_ENV_KEYS) {
    if (typeof baseEnv[key] === 'string') out[key] = baseEnv[key];
  }
  return out;
}

export async function detectPython3(
  execFileFn: ExecFileLike = nodeExecFile as unknown as ExecFileLike,
  platform: NodeJS.Platform = process.platform
): Promise<Python3Command | null> {
  const candidates: Array<{ file: string; args: string[]; prefixArgs: string[] }> =
    platform === 'win32'
      ? [
          { file: 'py', args: ['-3', '--version'], prefixArgs: ['-3'] },
          { file: 'python3', args: ['--version'], prefixArgs: [] },
          { file: 'python', args: ['--version'], prefixArgs: [] }
        ]
      : [
          { file: 'python3', args: ['--version'], prefixArgs: [] },
          { file: 'python', args: ['--version'], prefixArgs: [] }
        ];

  const env = sanitizePythonEnv(process.env);
  for (const c of candidates) {
    const ok = await new Promise<boolean>((resolve) => {
      try {
        execFileFn(
          c.file,
          c.args,
          { cwd: process.cwd(), timeout: 3000, maxBuffer: 16 * 1024, windowsHide: true, env },
          (err, stdout, stderr) => {
            if (err) {
              resolve(false);
              return;
            }
            const combined = `${stdout ?? ''}\n${stderr ?? ''}`;
            resolve(/Python 3\./i.test(combined));
          }
        );
      } catch {
        resolve(false);
      }
    });
    if (ok) return { file: c.file, prefixArgs: c.prefixArgs };
  }
  return null;
}

function parseLedgerDiagnostics(stdout: string): { summary?: string; lines: string[]; validShape: boolean } {
  const rawLines = (stdout ?? '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const safeLines = rawLines
    .filter((l) => /^(OK|STALE|UNSET|ERROR|Checked \d+ ledger row)/i.test(l))
    .slice(0, 20)
    .map((l) => l.slice(0, 200));
  const summaryLine = [...safeLines].reverse().find((l) => /^Checked \d+ ledger row/i.test(l));
  return {
    summary: summaryLine,
    lines: safeLines,
    validShape: safeLines.length > 0
  };
}

/**
 * Run canonical `verify-ledger.py` against an authorized repository root and
 * a fixed-allowlist ledger file (`verification-ledger.tsv` or
 * `evidence/verification-ledger.tsv`). Never uses shell interpolation.
 */
export async function runFaesVerifyLedger(opts: RunVerifyLedgerOpts): Promise<VerifyLedgerResult> {
  if (!opts.isEnabled()) {
    return {
      ok: false,
      status: 'disabled',
      error: 'FAES verification ledger is disabled (enable faesVerificationLedger in config)'
    };
  }

  const rootAuth = await opts.authorizeRepoRoot(opts.repoPath);
  if (!rootAuth.ok) {
    return { ok: false, status: 'unauthorized', error: rootAuth.error };
  }

  const scriptPath = opts.resolveScript();
  if (!scriptPath || isDeviceNamespacePath(scriptPath) || isUncPath(scriptPath)) {
    return {
      ok: false,
      status: 'missing-helper',
      repoPath: rootAuth.path,
      error: 'canonical verify-ledger.py helper is unavailable'
    };
  }

  const lstatFn = opts.lstatFn ?? lstatSync;
  let matchedRel: string | null = null;
  let ledgerPath: string | null = null;

  for (const rel of LEDGER_CANDIDATE_REL_PATHS) {
    const ledgerAuth = await opts.authorizeLedgerFile(rootAuth.path, rel);
    if (!ledgerAuth.ok) continue;
    try {
      const st = lstatFn(ledgerAuth.path);
      if (!st.isSymbolicLink() && st.isFile()) {
        matchedRel = rel;
        ledgerPath = ledgerAuth.path;
        break;
      }
    } catch {
      // candidate absent
    }
  }

  if (!matchedRel || !ledgerPath) {
    return {
      ok: false,
      status: 'missing-ledger',
      repoPath: rootAuth.path,
      error: 'no verification-ledger.tsv found in authorized repository'
    };
  }

  const py = opts.detectPython ? await opts.detectPython() : await detectPython3(opts.execFileFn);
  if (!py) {
    return {
      ok: false,
      status: 'python-unavailable',
      repoPath: rootAuth.path,
      ledgerPath,
      error: 'Python 3 interpreter not found on system PATH'
    };
  }

  // Revalidate both root and ledger immediately before execution
  const recheckRoot = await opts.authorizeRepoRoot(rootAuth.path);
  if (!recheckRoot.ok) {
    return { ok: false, status: 'unauthorized', error: recheckRoot.error };
  }
  const recheckLedger = await opts.authorizeLedgerFile(recheckRoot.path, matchedRel);
  if (!recheckLedger.ok) {
    return { ok: false, status: 'unauthorized', error: recheckLedger.error };
  }

  const execFileFn = opts.execFileFn ?? (nodeExecFile as unknown as ExecFileLike);
  const timeout = opts.timeoutMs ?? DEFAULT_LEDGER_TIMEOUT_MS;
  const maxBuffer = opts.maxBuffer ?? DEFAULT_LEDGER_MAX_BUFFER;
  const env = sanitizePythonEnv(process.env);

  return new Promise<VerifyLedgerResult>((resolve) => {
    try {
      execFileFn(
        py.file,
        [...py.prefixArgs, scriptPath, '--ledger', recheckLedger.path, '--root', recheckRoot.path],
        { cwd: recheckRoot.path, timeout, maxBuffer, windowsHide: true, env },
        (error, stdout) => {
          const parsed = parseLedgerDiagnostics(stdout ?? '');
          if (!error) {
            if (!parsed.validShape) {
              resolve({
                ok: false,
                status: 'error',
                repoPath: recheckRoot.path,
                ledgerPath: recheckLedger.path,
                error: 'verification ledger produced unexpected or malformed output'
              });
              return;
            }
            resolve({
              ok: true,
              status: 'passed',
              repoPath: recheckRoot.path,
              ledgerPath: recheckLedger.path,
              summary: parsed.summary,
              lines: parsed.lines
            });
            return;
          }
          if (error.killed || error.code === 'ETIMEDOUT') {
            resolve({
              ok: false,
              status: 'timeout',
              repoPath: recheckRoot.path,
              ledgerPath: recheckLedger.path,
              error: 'verification ledger check timed out'
            });
            return;
          }
          if (error.code === 1) {
            resolve({
              ok: false,
              status: 'failed',
              repoPath: recheckRoot.path,
              ledgerPath: recheckLedger.path,
              summary: parsed.summary,
              lines: parsed.lines,
              error: 'verification ledger check failed or evidence is stale'
            });
            return;
          }
          if (error.code === 2) {
            resolve({
              ok: false,
              status: 'error',
              repoPath: recheckRoot.path,
              ledgerPath: recheckLedger.path,
              summary: parsed.summary,
              lines: parsed.lines,
              error: 'ledger unreadable, missing required columns, or usage error'
            });
            return;
          }
          resolve({
            ok: false,
            status: 'error',
            repoPath: recheckRoot.path,
            ledgerPath: recheckLedger.path,
            error: 'verification ledger execution failed'
          });
        }
      );
    } catch {
      resolve({
        ok: false,
        status: 'error',
        repoPath: recheckRoot.path,
        ledgerPath: recheckLedger.path,
        error: 'verification ledger execution failed'
      });
    }
  });
}

export interface VerifyLedgerHandlerDeps {
  checkTrustedIpcSender: (evt: unknown) => { ok: true; webContentsId: number } | { ok: false; error: string };
  isEnabled: () => boolean;
  authorizeRepoRoot: (rawRoot: unknown, webContentsId: number) => Promise<{ ok: true; path: string } | { ok: false; error: string }>;
  authorizeLedgerFile: (
    authorizedRoot: string,
    relPath: string,
    webContentsId: number
  ) => Promise<{ ok: true; path: string } | { ok: false; error: string }>;
  resolveScript: () => string | null;
  detectPython?: () => Promise<Python3Command | null>;
  execFileFn?: ExecFileLike;
  lstatFn?: typeof lstatSync;
  timeoutMs?: number;
  maxBuffer?: number;
}

/**
 * Create the explicit user-initiated `faes:verifyLedger` IPC handler.
 * Accepts only `repoPath` from the renderer; helper path, Python interpreter,
 * candidate ledger filename, and CLI arguments are all fixed main-process-side.
 */
export function createVerifyLedgerHandler(deps: VerifyLedgerHandlerDeps) {
  return async (evt: unknown, repoPath: unknown): Promise<VerifyLedgerResult> => {
    const sender = deps.checkTrustedIpcSender(evt);
    if (!sender.ok) {
      return { ok: false, status: 'unauthorized', error: sender.error };
    }
    return runFaesVerifyLedger({
      isEnabled: deps.isEnabled,
      repoPath,
      authorizeRepoRoot: (rawRoot) => deps.authorizeRepoRoot(rawRoot, sender.webContentsId),
      authorizeLedgerFile: (authRoot, rel) => deps.authorizeLedgerFile(authRoot, rel, sender.webContentsId),
      resolveScript: deps.resolveScript,
      detectPython: deps.detectPython,
      execFileFn: deps.execFileFn,
      lstatFn: deps.lstatFn,
      timeoutMs: deps.timeoutMs,
      maxBuffer: deps.maxBuffer
    });
  };
}
