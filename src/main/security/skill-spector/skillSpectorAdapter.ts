import { execFile as nodeExecFile } from 'node:child_process';
import { existsSync, lstatSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { isDeviceNamespacePath, isUncPath } from '../../../core/canonicalPath';
import { resolveCommand } from '../../shellEnv';
import {
  SKILLSPECTOR_PINNED_COMMIT,
  SKILLSPECTOR_PINNED_VERSION,
  normalizeSkillSpectorReport,
  redactSkillScanText,
  type SkillScanMode,
  type SkillScanReport,
  type SkillScanRuntimeKind,
  type SkillSpectorRuntimeStatus
} from '../../../shared/skillScan';

export interface ExecFileAdapter {
  (
    file: string,
    args: readonly string[],
    options: {
      timeout: number;
      maxBuffer: number;
      windowsHide: boolean;
      env: NodeJS.ProcessEnv;
      signal?: AbortSignal;
    },
    callback: (
      error: (Error & { code?: number | string; killed?: boolean; signal?: string }) | null,
      stdout: string,
      stderr: string
    ) => void
  ): void;
}

export interface AdapterDeps {
  platform?: NodeJS.Platform;
  userDataDir?: () => string;
  env?: NodeJS.ProcessEnv;
  execFileFn?: ExecFileAdapter;
  timeoutMs?: number;
  maxBuffer?: number;
}

const DEFAULT_TIMEOUT_MS = 60_000;
const DEFAULT_MAX_BUFFER = 8 * 1024 * 1024;
const PROBE_TIMEOUT_MS = 5_000;

function isSafeRegularFile(p: string): boolean {
  if (!p || isUncPath(p) || isDeviceNamespacePath(p)) return false;
  try {
    if (!existsSync(p)) return false;
    const lst = lstatSync(p);
    if (lst.isSymbolicLink()) return false;
    return statSync(p).isFile();
  } catch {
    return false;
  }
}

export function venvSkillSpectorPath(userDataDir: string, platform: NodeJS.Platform = process.platform): string {
  return platform === 'win32'
    ? join(userDataDir, 'skillspector-venv', 'Scripts', 'skillspector.exe')
    : join(userDataDir, 'skillspector-venv', 'bin', 'skillspector');
}

function runExec(
  execFileFn: ExecFileAdapter,
  file: string,
  args: readonly string[],
  timeout: number,
  maxBuffer: number,
  env: NodeJS.ProcessEnv,
  signal?: AbortSignal
): Promise<{ ok: boolean; code: number | string | null; killed: boolean; stdout: string; stderr: string; error?: string }> {
  return new Promise((resolve) => {
    try {
      execFileFn(
        file,
        args,
        { timeout, maxBuffer, windowsHide: true, env, signal },
        (err, stdout, stderr) => {
          resolve({
            ok: !err,
            code: err?.code ?? 0,
            killed: Boolean(err?.killed || signal?.aborted),
            stdout: stdout ?? '',
            stderr: stderr ?? '',
            ...(err ? { error: err.message } : {})
          });
        }
      );
    } catch (e) {
      resolve({
        ok: false,
        code: null,
        killed: false,
        stdout: '',
        stderr: '',
        error: e instanceof Error ? e.message : String(e)
      });
    }
  });
}

function parseVersionString(output: string): string | null {
  const m = /(?:^|[\sv])(\d+\.\d+\.\d+(?:[.-][0-9A-Za-z]+)*)\b/i.exec(output);
  return m ? m[1] : null;
}

export async function probeSkillSpectorRuntime(deps: AdapterDeps = {}): Promise<SkillSpectorRuntimeStatus> {
  const platform = deps.platform ?? process.platform;
  const env = deps.env ?? process.env;
  const execFileFn = deps.execFileFn ?? (nodeExecFile as unknown as ExecFileAdapter);
  const userDataDir = deps.userDataDir?.() ?? '';

  const candidates: Array<{ kind: SkillScanRuntimeKind; path: string }> = [];
  if (userDataDir) {
    candidates.push({ kind: 'windows-venv', path: venvSkillSpectorPath(userDataDir, platform) });
  }
  const envOverride = env.FAES_SKILLSPECTOR_BIN?.trim();
  if (envOverride) {
    candidates.push({ kind: 'path', path: envOverride });
  }
  if (!deps.execFileFn) {
    const resolved = resolveCommand('skillspector');
    if (resolved && resolved !== 'skillspector') {
      candidates.push({ kind: 'path', path: resolved });
    }
  }

  let wslAvailable = false;
  if (platform === 'win32') {
    const wslCheck = await runExec(execFileFn, 'wsl.exe', ['-e', 'which', 'skillspector'], PROBE_TIMEOUT_MS, 64 * 1024, env);
    wslAvailable = wslCheck.ok && wslCheck.stdout.trim().length > 0;
  }

  const recommendedVenvPath = userDataDir ? venvSkillSpectorPath(userDataDir, platform) : undefined;

  async function probePythonVersion(skillSpectorExe?: string): Promise<string | null> {
    const pyCandidates: Array<{ file: string; args: string[] }> = [];
    if (skillSpectorExe) {
      const sibling = join(dirname(skillSpectorExe), platform === 'win32' ? 'python.exe' : 'python');
      if (isSafeRegularFile(sibling)) {
        pyCandidates.push({ file: sibling, args: ['--version'] });
      }
    }
    if (!deps.execFileFn) {
      if (platform === 'win32') {
        const pyLauncher = resolveCommand('py');
        if (pyLauncher && pyLauncher !== 'py' && isSafeRegularFile(pyLauncher)) {
          pyCandidates.push({ file: pyLauncher, args: ['-3', '--version'] });
        }
      }
      const py3 = resolveCommand(platform === 'win32' ? 'python' : 'python3');
      if (py3 && py3 !== 'python' && py3 !== 'python3' && isSafeRegularFile(py3)) {
        pyCandidates.push({ file: py3, args: ['--version'] });
      }
    }
    for (const pc of pyCandidates) {
      const r = await runExec(execFileFn, pc.file, pc.args, PROBE_TIMEOUT_MS, 16 * 1024, env);
      if (r.ok) {
        const ver = parseVersionString(`${r.stdout}\n${r.stderr}`);
        if (ver) return ver;
      }
    }
    return null;
  }

  for (const c of candidates) {
    if (!isSafeRegularFile(c.path)) continue;
    const res = await runExec(execFileFn, c.path, ['--version'], PROBE_TIMEOUT_MS, 64 * 1024, env);
    if (res.ok) {
      const pythonVersion = await probePythonVersion(c.path);
      return {
        available: true,
        runtimeKind: c.kind,
        executablePath: c.path,
        version: parseVersionString(`${res.stdout}\n${res.stderr}`),
        pythonVersion,
        recommendedVenvPath,
        pinnedVersion: SKILLSPECTOR_PINNED_VERSION,
        pinnedCommit: SKILLSPECTOR_PINNED_COMMIT,
        wslAvailable
      };
    }
  }

  if (platform === 'win32' && wslAvailable) {
    const ver = await runExec(execFileFn, 'wsl.exe', ['-e', 'skillspector', '--version'], PROBE_TIMEOUT_MS, 64 * 1024, env);
    if (ver.ok) {
      const pyVerRes = await runExec(execFileFn, 'wsl.exe', ['-e', 'python3', '--version'], PROBE_TIMEOUT_MS, 16 * 1024, env);
      return {
        available: true,
        runtimeKind: 'wsl',
        executablePath: 'wsl.exe',
        version: parseVersionString(`${ver.stdout}\n${ver.stderr}`),
        pythonVersion: pyVerRes.ok ? parseVersionString(`${pyVerRes.stdout}\n${pyVerRes.stderr}`) : null,
        recommendedVenvPath,
        pinnedVersion: SKILLSPECTOR_PINNED_VERSION,
        pinnedCommit: SKILLSPECTOR_PINNED_COMMIT,
        wslAvailable: true
      };
    }
  }

  return {
    available: false,
    runtimeKind: 'unavailable',
    executablePath: null,
    version: null,
    pythonVersion: await probePythonVersion(),
    recommendedVenvPath,
    pinnedVersion: SKILLSPECTOR_PINNED_VERSION,
    pinnedCommit: SKILLSPECTOR_PINNED_COMMIT,
    wslAvailable,
    error: 'NVIDIA SkillSpector CLI not found in isolated Python 3.12 venv, PATH, or WSL.'
  };
}

export function buildSkillSpectorScanArgs(opts: {
  target: string;
  mode: SkillScanMode;
  llmOptIn?: boolean;
  inspectDependencies?: boolean;
}): string[] {
  const args = ['scan', opts.target, '--format', 'json'];
  if (opts.mode !== 'enhanced' || !opts.llmOptIn) {
    args.push('--no-llm');
  }
  if (opts.inspectDependencies) {
    args.push('--inspect-dependencies');
  }
  return args;
}

export async function runSkillSpectorScan(
  opts: {
    scanId: string;
    target: string;
    mode: SkillScanMode;
    llmOptIn?: boolean;
    osvDbPath?: string;
    inspectDependencies?: boolean;
    signal?: AbortSignal;
  },
  deps: AdapterDeps = {}
): Promise<SkillScanReport> {
  const env: NodeJS.ProcessEnv = { ...(deps.env ?? process.env) };
  const execFileFn = deps.execFileFn ?? (nodeExecFile as unknown as ExecFileAdapter);
  const timeoutMs = deps.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxBuffer = deps.maxBuffer ?? DEFAULT_MAX_BUFFER;

  const status = await probeSkillSpectorRuntime(deps);
  if (!status.available || !status.executablePath) {
    return {
      ok: false,
      scanId: opts.scanId,
      target: opts.target,
      skillName: opts.target,
      mode: opts.mode,
      scannerVersion: null,
      runtimeKind: 'unavailable',
      scannedAt: new Date().toISOString(),
      riskScore: null,
      riskSeverity: null,
      recommendation: 'INCOMPLETE',
      analysisCompleteness: 'failed',
      supplyChainCoverage: 'unknown',
      findings: [],
      suppressedCount: 0,
      error: status.error ?? 'SkillSpector runtime is unavailable.'
    };
  }

  if (opts.osvDbPath && !isUncPath(opts.osvDbPath) && !isDeviceNamespacePath(opts.osvDbPath)) {
    env.SKILLSPECTOR_OSV_DB_PATH = opts.osvDbPath;
  }

  const scanArgs = buildSkillSpectorScanArgs({
    target: opts.target,
    mode: opts.mode,
    llmOptIn: opts.llmOptIn,
    inspectDependencies: opts.inspectDependencies
  });
  const finalArgs = status.runtimeKind === 'wsl' ? ['-e', 'skillspector', ...scanArgs] : scanArgs;

  const res = await runExec(execFileFn, status.executablePath, finalArgs, timeoutMs, maxBuffer, env, opts.signal);
  if (res.killed) {
    return {
      ok: false,
      scanId: opts.scanId,
      target: opts.target,
      skillName: opts.target,
      mode: opts.mode,
      scannerVersion: status.version,
      runtimeKind: status.runtimeKind,
      scannedAt: new Date().toISOString(),
      riskScore: null,
      riskSeverity: null,
      recommendation: 'INCOMPLETE',
      analysisCompleteness: 'incomplete',
      supplyChainCoverage: 'unknown',
      findings: [],
      suppressedCount: 0,
      error: opts.signal?.aborted ? 'Skill scan was cancelled.' : `Skill scan timed out after ${timeoutMs}ms.`
    };
  }

  const trimmedStdout = res.stdout.trim();
  if (!trimmedStdout) {
    return {
      ok: false,
      scanId: opts.scanId,
      target: opts.target,
      skillName: opts.target,
      mode: opts.mode,
      scannerVersion: status.version,
      runtimeKind: status.runtimeKind,
      scannedAt: new Date().toISOString(),
      riskScore: null,
      riskSeverity: null,
      recommendation: 'INCOMPLETE',
      analysisCompleteness: 'failed',
      supplyChainCoverage: 'unknown',
      findings: [],
      suppressedCount: 0,
      error: redactSkillScanText(res.stderr.trim() || res.error || 'SkillSpector produced no output.')
    };
  }

  try {
    const parsed = JSON.parse(trimmedStdout) as unknown;
    return normalizeSkillSpectorReport(parsed, {
      scanId: opts.scanId,
      target: opts.target,
      mode: opts.mode,
      scannerVersion: status.version,
      runtimeKind: status.runtimeKind
    });
  } catch {
    return {
      ok: false,
      scanId: opts.scanId,
      target: opts.target,
      skillName: opts.target,
      mode: opts.mode,
      scannerVersion: status.version,
      runtimeKind: status.runtimeKind,
      scannedAt: new Date().toISOString(),
      riskScore: null,
      riskSeverity: null,
      recommendation: 'INCOMPLETE',
      analysisCompleteness: 'failed',
      supplyChainCoverage: 'unknown',
      findings: [],
      suppressedCount: 0,
      error: redactSkillScanText(`Failed to parse SkillSpector JSON output: ${res.stderr.trim() || 'invalid JSON'}`)
    };
  }
}
