'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');

const {
  AGENT_PROVIDER_PRESETS,
  commandForExplicitProvider,
  inferAgentProvider,
  providerPreset
} = loadTs('src/shared/agentProvider.ts');
const { pickInitialProvider, providerInstallInstruction } =
  loadTs('src/shared/providerSelection.ts');
const { probeProviderCli } = loadTs('src/main/cliProbe.ts');
const { windowsFallbackCandidates } = loadTs('src/main/shellEnv.ts');
const { createTerminalOpenHandler } = loadTs('src/main/terminalOpen.ts');
const { readSignInStatus } = loadTs('src/main/cliReadiness.ts');
const { buildMissingCliScript, describeMissingCli } = loadTs('src/main/cliInstall.ts');

test('provider selection prefers installed engine when default is missing and honors explicit hire provider', () => {
  const tools = [
    { id: 'claude', kind: 'engine', found: false },
    { id: 'codex', kind: 'engine', found: true, path: 'C:\\npm\\codex.cmd' },
    { id: 'gemini', kind: 'engine', found: true, path: 'C:\\npm\\gemini.cmd' }
  ];
  assert.equal(pickInitialProvider('claude', tools), 'codex');
  assert.equal(pickInitialProvider('claude', tools, 'gemini'), 'gemini');
  assert.equal(pickInitialProvider('codex', tools), 'codex');

  const noneInstalled = [
    { id: 'claude', kind: 'engine', found: false },
    { id: 'codex', kind: 'engine', found: false }
  ];
  assert.equal(pickInitialProvider('claude', noneInstalled), 'claude');
});

test('supported providers are launchable presets and unsupported provider is rejected cleanly', async () => {
  for (const preset of AGENT_PROVIDER_PRESETS) {
    assert.ok(preset.id);
    assert.ok(preset.label);
  }
  const unsupported = await probeProviderCli('not-a-real-provider');
  assert.equal(unsupported.supported, false);
  assert.equal(unsupported.installed, false);
  assert.match(unsupported.error, /Unsupported provider/i);
});

test('installed CLI detection reports version, executable=true, path, and signIn status', async () => {
  const probe = await probeProviderCli('codex', 'codex', {
    platform: 'win32',
    resolveBin: async () => 'C:\\Users\\test\\AppData\\Roaming\\npm\\codex.cmd',
    probeVersion: async () => ({ executable: true, version: 'codex-cli 0.153.1' }),
    checkAuth: async () => 'signed-in'
  });
  assert.equal(probe.supported, true);
  assert.equal(probe.installed, true);
  assert.equal(probe.executable, true);
  assert.equal(probe.version, 'codex-cli 0.153.1');
  assert.equal(probe.signIn, 'signed-in');
  assert.equal(probe.path, 'C:\\Users\\test\\AppData\\Roaming\\npm\\codex.cmd');
});

test('missing CLI detection returns provider-specific install instructions without running anything', async () => {
  let ranProbe = false;
  const probe = await probeProviderCli('codex', undefined, {
    platform: 'win32',
    resolveBin: async () => null,
    probeVersion: async () => { ranProbe = true; return { executable: true, version: '1.0' }; }
  });
  assert.equal(ranProbe, false);
  assert.equal(probe.installed, false);
  assert.equal(probe.executable, false);
  assert.equal(providerInstallInstruction(probe), 'npm install -g @openai/codex');

  // Missing-CLI card describes the selected provider (never hardcoded to Claude).
  const missingCodex = describeMissingCli('codex', 'codex', true, 'win32');
  assert.equal(missingCodex.provider, 'codex');
  assert.equal(missingCodex.command, 'npm install -g @openai/codex');
  const script = buildMissingCliScript('codex', 'codex', true, 'win32');
  assert.match(script, /@openai\/codex/);
  assert.doesNotMatch(script, /anthropic-ai\/claude-code/);
});

test('invalid executable path or non-executable binary fails closed', async () => {
  const missingPath = await probeProviderCli('custom', 'C:\\nonexistent\\missing-cli.exe', {
    platform: 'win32'
  });
  assert.equal(missingPath.installed, false);
  assert.equal(missingPath.executable, false);

  const notExecutable = await probeProviderCli('gemini', 'gemini', {
    platform: 'win32',
    resolveBin: async () => 'C:\\npm\\gemini.cmd',
    probeVersion: async () => ({ executable: false, version: null, error: 'ENOENT' })
  });
  assert.equal(notExecutable.installed, false);
  assert.equal(notExecutable.executable, false);
  assert.equal(notExecutable.error, 'ENOENT');
});

test('selecting Codex launches codex (not Claude), and multiple agents keep distinct providers', () => {
  const codexCmd = commandForExplicitProvider('codex', 'claude --model opus');
  const geminiCmd = commandForExplicitProvider('gemini', 'claude --model opus');
  const claudeCmd = commandForExplicitProvider('claude', 'codex');

  assert.equal(inferAgentProvider(codexCmd), 'codex');
  assert.equal(inferAgentProvider(geminiCmd), 'gemini');
  assert.equal(inferAgentProvider(claudeCmd), 'claude');
  assert.equal(codexCmd, providerPreset('codex').defaultCommand);
  assert.equal(geminiCmd, providerPreset('gemini').defaultCommand);
  assert.equal(claudeCmd, providerPreset('claude').defaultCommand);

  // Agent creation without explicit provider falls back to inferred command provider.
  assert.equal(inferAgentProvider(undefined), 'claude');
  assert.equal(inferAgentProvider('codex --model gpt-5'), 'codex');
});

test('authentication check handles signed-out and cancellation/unknown states safely', () => {
  assert.equal(readSignInStatus('claude', 1, '{"loggedIn":false}', ''), 'signed-out');
  assert.equal(readSignInStatus('codex', 1, 'Not logged in\n', ''), 'signed-out');
  assert.equal(readSignInStatus('codex', null, '', 'killed'), 'unknown');
  assert.equal(readSignInStatus('gemini', 0, '', ''), 'unknown');
});

test('Windows command resolution includes npm and native provider locations', () => {
  const env = {
    APPDATA: 'C:\\Users\\Test\\AppData\\Roaming',
    LOCALAPPDATA: 'C:\\Users\\Test\\AppData\\Local',
    USERPROFILE: 'C:\\Users\\Test'
  };
  assert.ok(windowsFallbackCandidates('codex', env).includes('C:\\Users\\Test\\AppData\\Roaming\\npm\\codex.cmd'));
  assert.ok(windowsFallbackCandidates('claude', env).includes('C:\\Users\\Test\\AppData\\Local\\Programs\\claude\\claude.exe'));
  assert.ok(windowsFallbackCandidates('kimi', env).includes('C:\\Users\\Test\\.kimi-code\\bin\\kimi.exe'));
  assert.ok(windowsFallbackCandidates('grok', env).includes('C:\\Users\\Test\\.grok\\bin\\grok.exe'));
  assert.ok(windowsFallbackCandidates('agy', env).includes('C:\\Users\\Test\\AppData\\Local\\agy\\bin\\agy.exe'));
});

test('Windows terminal:openAtFolder uses wt.exe with shell:false and falls back to cmd.exe on ENOENT (never open)', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'flerken-term-open-'));
  try {
    const calls = [];
    const mockSpawn = (cmd, args, opts) => {
      calls.push({ cmd, args, opts });
      const child = new EventEmitter();
      child.stderr = new EventEmitter();
      process.nextTick(() => {
        if (cmd === 'wt.exe') {
          const err = new Error('spawn wt.exe ENOENT');
          err.code = 'ENOENT';
          child.emit('error', err);
        } else {
          child.emit('close', 0);
        }
      });
      return child;
    };

    const handler = createTerminalOpenHandler({
      checkTrustedIpcSender: () => ({ ok: true, webContentsId: 1 }),
      pathAuthorizer: { authorizeAgentCwd: async (p) => ({ ok: true, path: p }) },
      spawn: mockSpawn,
      platform: 'win32'
    });

    const res = await handler({ sender: { id: 1 } }, tmpDir);
    assert.deepEqual(res, { ok: true });
    assert.equal(calls.length, 2);
    assert.equal(calls[0].cmd, 'wt.exe');
    assert.deepEqual(calls[0].args, ['-d', tmpDir]);
    assert.equal(calls[0].opts.shell, false);
    assert.equal(calls[1].cmd, 'cmd.exe');
    assert.deepEqual(calls[1].args, ['/c', 'start', '', 'cmd.exe']);
    assert.equal(calls[1].opts.cwd, tmpDir);
    assert.equal(calls[1].opts.shell, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
