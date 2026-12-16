import { existsSync, statSync } from 'node:fs';
import { spawn } from 'node:child_process';
import {
  installInfoForProvider,
  isAgentProvider,
  providerPreset,
  type AgentProvider
} from '../shared/agentProvider';
import type { ProviderCliProbe } from '../shared/cliProbe';
import { checkSignedIn, hasSignInCheck } from './cliReadiness';
import { isSafeCommandName, resolveCommands } from './shellEnv';

export interface ProbeVersionResult {
  executable: boolean;
  version: string | null;
  error?: string;
}

export interface CliProbeDeps {
  platform?: NodeJS.Platform;
  resolveBin?: (bin: string) => Promise<string | null>;
  probeVersion?: (binPath: string, platform: NodeJS.Platform) => Promise<ProbeVersionResult>;
  checkAuth?: (provider: AgentProvider, binPath: string) => Promise<'signed-in' | 'signed-out' | 'unknown'>;
}

function extractBinaryToken(command: string | undefined): string {
  const trimmed = (command ?? '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('"')) {
    const end = trimmed.indexOf('"', 1);
    return end > 1 ? trimmed.slice(1, end) : trimmed.slice(1);
  }
  return trimmed.split(/\s+/)[0] ?? '';
}

async function defaultResolveBin(bin: string): Promise<string | null> {
  if (!bin) return null;
  if (bin.includes('/') || bin.includes('\\')) {
    try {
      return existsSync(bin) && statSync(bin).isFile() ? bin : null;
    } catch {
      return null;
    }
  }
  if (!isSafeCommandName(bin)) return null;
  const resolved = (await resolveCommands([bin])).get(bin) ?? null;
  if (!resolved || resolved === bin) return null;
  try {
    return existsSync(resolved) && statSync(resolved).isFile() ? resolved : null;
  } catch {
    return null;
  }
}

export function defaultProbeVersion(
  binPath: string,
  platform: NodeJS.Platform = process.platform
): Promise<ProbeVersionResult> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (res: ProbeVersionResult): void => {
      if (settled) return;
      settled = true;
      resolve(res);
    };
    const isWinBatch = platform === 'win32' && /\.(cmd|bat)$/i.test(binPath);
    const cmd = isWinBatch ? 'cmd.exe' : binPath;
    const args = isWinBatch ? ['/d', '/s', '/c', binPath, '--version'] : ['--version'];
    let child: ReturnType<typeof spawn>;
    try {
      child = spawn(cmd, args, {
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
        shell: false
      });
    } catch (e) {
      finish({ executable: false, version: null, error: e instanceof Error ? e.message : String(e) });
      return;
    }
    let out = '';
    child.stdout?.on('data', (d: Buffer) => {
      if (out.length < 4096) out += d.toString('utf8');
    });
    child.stderr?.on('data', (d: Buffer) => {
      if (out.length < 4096) out += d.toString('utf8');
    });
    const timer = setTimeout(() => {
      try { child.kill(); } catch { /* gone */ }
      finish({ executable: true, version: null });
    }, 3000);
    timer.unref?.();
    child.on('error', (e) => {
      clearTimeout(timer);
      finish({ executable: false, version: null, error: e.message });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      const firstLine = out
        .split(/\r?\n/)
        .map((l) => l.trim())
        .find((l) => l.length > 0) ?? null;
      if (code === 0) {
        finish({ executable: true, version: firstLine });
      } else {
        finish({ executable: true, version: firstLine });
      }
    });
  });
}

export async function probeProviderCli(
  providerInput: unknown,
  customCommand?: string,
  deps: CliProbeDeps = {}
): Promise<ProviderCliProbe> {
  const platform = deps.platform ?? process.platform;
  if (!isAgentProvider(providerInput)) {
    return {
      provider: String(providerInput ?? ''),
      supported: false,
      label: String(providerInput ?? 'Unsupported'),
      bin: '',
      installed: false,
      executable: false,
      path: null,
      version: null,
      signIn: 'unknown',
      hasSignInCheck: false,
      installCommand: null,
      nativeInstallCommand: null,
      error: `Unsupported provider: ${String(providerInput ?? '')}`
    };
  }

  const provider = providerInput;
  const preset = providerPreset(provider);
  const installInfo = installInfoForProvider(provider, platform);
  const bin = extractBinaryToken(customCommand) || preset.defaultCommand;
  const resolveBin = deps.resolveBin ?? defaultResolveBin;
  const probeVer = deps.probeVersion ?? defaultProbeVersion;
  const checkAuth = deps.checkAuth ?? ((p, pPath) => checkSignedIn(p, pPath, process.env, process.cwd()));

  if (!bin) {
    return {
      provider,
      supported: true,
      label: preset.label,
      bin: '',
      installed: false,
      executable: false,
      path: null,
      version: null,
      signIn: 'unknown',
      hasSignInCheck: hasSignInCheck(provider),
      installCommand: installInfo.command ?? null,
      nativeInstallCommand: installInfo.nativeCommand ?? null,
      ...(installInfo.docsUrl ? { docsUrl: installInfo.docsUrl } : {}),
      error: 'Enter a command to verify'
    };
  }

  const resolvedPath = await resolveBin(bin);
  if (!resolvedPath) {
    return {
      provider,
      supported: true,
      label: preset.label,
      bin,
      installed: false,
      executable: false,
      path: null,
      version: null,
      signIn: 'unknown',
      hasSignInCheck: hasSignInCheck(provider),
      installCommand: installInfo.command ?? null,
      nativeInstallCommand: installInfo.nativeCommand ?? null,
      ...(installInfo.docsUrl ? { docsUrl: installInfo.docsUrl } : {})
    };
  }

  const ver = await probeVer(resolvedPath, platform);
  const signInSupported = hasSignInCheck(provider);
  const signIn = ver.executable && signInSupported
    ? await checkAuth(provider, resolvedPath)
    : 'unknown';

  return {
    provider,
    supported: true,
    label: preset.label,
    bin,
    installed: ver.executable,
    executable: ver.executable,
    path: resolvedPath,
    version: ver.version,
    signIn,
    hasSignInCheck: signInSupported,
    installCommand: installInfo.command ?? null,
    nativeInstallCommand: installInfo.nativeCommand ?? null,
    ...(installInfo.docsUrl ? { docsUrl: installInfo.docsUrl } : {}),
    ...(ver.error ? { error: ver.error } : {})
  };
}
