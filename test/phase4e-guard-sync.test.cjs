'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');

const { createPreToolUseSecretGuard } = loadTs('src/main/faesHelpers.ts');
const { HookServer } = loadTs('src/core/hookServer.ts');
const { ControlRegistry } = loadTs('src/main/control.ts');
const { PathAuthorizer, DialogGrantStore } = loadTs('src/main/pathAuth.ts');
const { appendBoundedGuardEvent, MAX_FAES_GUARD_EVENTS_PER_AGENT } = loadTs('src/shared/faesGuard.ts');

function withTmp(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'faes-phase4e-sync-'));
  return Promise.resolve(fn(dir)).finally(() => fs.rmSync(dir, { recursive: true, force: true }));
}

test('HookServer emits one redacted faes:guardBlocked event on real guard denial and leaks no secrets/raw output', async () => {
  await withTmp(async (tmp) => {
    const projectDir = path.join(tmp, 'my-repo');
    const homeDir = path.join(tmp, 'home');
    const userDataDir = path.join(tmp, 'userData');
    for (const d of [projectDir, homeDir, userDataDir]) fs.mkdirSync(d, { recursive: true });

    const auth = new PathAuthorizer(
      {
        harnessHome: () => homeDir,
        userDataDir: () => userDataDir,
        registeredRepos: () => [projectDir],
        worktreePaths: () => [],
        agentCwds: () => []
      },
      new DialogGrantStore(60_000)
    );

    const fakeHive = {
      recordSession: () => {},
      appendLog: () => {},
      registry: () => ({ agents: { 'agent-1': { cwd: projectDir } } })
    };
    const sentEvents = [];
    const sink = { send: (ch, payload) => sentEvents.push({ ch, payload }) };
    const server = new HookServer(fakeHive, () => sink, () => ({}), new ControlRegistry());

    const fakeSecret = ['ghp', '_VERYSECRET12345678901234567890123456'].join('');
    server.setPreToolUseGuard(
      createPreToolUseSecretGuard({
        isEnabled: () => true,
        getTrustedAgentCwd: (id) => fakeHive.registry().agents[id]?.cwd ?? null,
        authorizeGitCwd: (cwd) => auth.authorizeGitCwd(cwd, 'read'),
        resolveScript: () => path.join(tmp, 'guard.mjs'),
        execFileFn: (_f, _a, _o, cb) => {
          cb(
            Object.assign(new Error('findings'), { code: 1 }),
            JSON.stringify({
              findings: [{ rule: 'github-token', file: 'src/a.ts', line: 7, preview: fakeSecret }]
            }),
            `RAW_STDERR=${fakeSecret}`
          );
        }
      })
    );

    const res = await server.handle({
      hook_event_name: 'PreToolUse',
      agent_id: 'agent-1',
      tool_name: 'Bash',
      tool_input: { command: 'git commit -m "add"' }
    });

    assert.equal(res.hookSpecificOutput.permissionDecision, 'deny');
    const guardEvents = sentEvents.filter((e) => e.ch === 'faes:guardBlocked');
    assert.equal(guardEvents.length, 1);

    const ev = guardEvents[0].payload;
    assert.equal(ev.agentId, 'agent-1');
    assert.equal(ev.project, 'my-repo');
    assert.equal(ev.category, 'secret-guard');
    assert.equal(ev.operation, 'git-commit');
    assert.ok(typeof ev.timestamp === 'number');
    assert.ok(ev.reason.includes('github-token'));
    assert.equal(JSON.stringify(ev).includes(fakeSecret), false);
    assert.equal(JSON.stringify(ev).includes('RAW_STDERR'), false);
  });
});

test('clean scan, opt-in disabled, ControlRegistry denial, and unknown agent emit no faes:guardBlocked event', async () => {
  await withTmp(async (tmp) => {
    const projectDir = path.join(tmp, 'repo');
    fs.mkdirSync(projectDir, { recursive: true });
    const control = new ControlRegistry();
    control.pause('agent-paused', true);

    const fakeHive = {
      recordSession: () => {},
      appendLog: () => {},
      registry: () => ({ agents: { 'agent-1': { cwd: projectDir }, 'agent-paused': { cwd: projectDir } } })
    };
    const sentEvents = [];
    const sink = { send: (ch, payload) => sentEvents.push({ ch, payload }) };
    const server = new HookServer(fakeHive, () => sink, () => ({}), control);

    let enabled = false;
    let exitFindings = false;
    server.setPreToolUseGuard(
      createPreToolUseSecretGuard({
        isEnabled: () => enabled,
        getTrustedAgentCwd: (id) => fakeHive.registry().agents[id]?.cwd ?? null,
        authorizeGitCwd: async (cwd) => ({ ok: true, path: cwd }),
        resolveScript: () => path.join(tmp, 'guard.mjs'),
        execFileFn: (_f, _a, _o, cb) => {
          if (exitFindings) {
            cb(Object.assign(new Error('findings'), { code: 1 }), JSON.stringify({ findings: [{ rule: 'jwt', file: 'x.ts', line: 1 }] }), '');
          } else {
            cb(null, JSON.stringify({ findings: [] }), '');
          }
        }
      })
    );

    // 1. Opt-in disabled -> no block event
    exitFindings = true;
    await server.handle({ hook_event_name: 'PreToolUse', agent_id: 'agent-1', tool_name: 'Bash', tool_input: { command: 'git commit -m "x"' } });
    assert.equal(sentEvents.filter((e) => e.ch === 'faes:guardBlocked').length, 0);

    // 2. Enabled + clean scan -> no block event
    enabled = true;
    exitFindings = false;
    const cleanRes = await server.handle({ hook_event_name: 'PreToolUse', agent_id: 'agent-1', tool_name: 'Bash', tool_input: { command: 'git commit -m "x"' } });
    assert.deepEqual(cleanRes, {});
    assert.equal(sentEvents.filter((e) => e.ch === 'faes:guardBlocked').length, 0);

    // 3. ControlRegistry denial takes precedence and emits no secret-guard event
    exitFindings = true;
    const ctrlRes = await server.handle({ hook_event_name: 'PreToolUse', agent_id: 'agent-paused', tool_name: 'Bash', tool_input: { command: 'git commit -m "x"' } });
    assert.equal(ctrlRes.hookSpecificOutput.permissionDecision, 'deny');
    assert.ok(ctrlRes.hookSpecificOutput.permissionDecisionReason.includes('Paused by operator'));
    assert.equal(sentEvents.filter((e) => e.ch === 'faes:guardBlocked').length, 0);

    // 4. Unknown agent identity fails closed WITHOUT emitting misleading faes:guardBlocked event
    const unknownRes = await server.handle({ hook_event_name: 'PreToolUse', agent_id: 'spoofed-agent', tool_name: 'Bash', tool_input: { command: 'git commit -m "x"' } });
    assert.equal(unknownRes.hookSpecificOutput.permissionDecision, 'deny');
    assert.equal(sentEvents.filter((e) => e.ch === 'faes:guardBlocked').length, 0);
  });
});

test('appendBoundedGuardEvent deduplicates identical deliveries and caps per-agent history', () => {
  const base = {
    agentId: 'agent-1',
    project: 'repo',
    timestamp: 1000,
    category: 'secret-guard',
    reason: 'secret-guard blocked commit: 1 finding',
    operation: 'git-commit'
  };

  let list = appendBoundedGuardEvent(undefined, base);
  list = appendBoundedGuardEvent(list, base); // duplicate ignored
  assert.equal(list.length, 1);

  for (let i = 1; i <= 15; i++) {
    list = appendBoundedGuardEvent(list, { ...base, timestamp: 1000 + i, reason: `reason-${i}` });
  }
  assert.equal(list.length, MAX_FAES_GUARD_EVENTS_PER_AGENT);
  assert.equal(list[0].reason, 'reason-6');
  assert.equal(list[list.length - 1].reason, 'reason-15');
});

test('preload, useHive, and store wire faes:guardBlocked and clear stale events on agent exit', () => {
  const preloadSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'preload', 'index.ts'), 'utf8');
  assert.ok(preloadSrc.includes('onFaesGuardBlocked'));
  assert.ok(preloadSrc.includes("ipcRenderer.on('faes:guardBlocked'"));

  const useHiveSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'src', 'hooks', 'useHive.ts'), 'utf8');
  assert.ok(useHiveSrc.includes('window.cth.onFaesGuardBlocked?.'));
  assert.ok(useHiveSrc.includes('recordFaesGuardBlocked(event)'));
  assert.ok(useHiveSrc.includes('faesGuardEvents: undefined'));

  const storeSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'src', 'store', 'store.ts'), 'utf8');
  assert.ok(storeSrc.includes('recordFaesGuardBlocked'));
  assert.ok(storeSrc.includes("'faesGuardEvents'"));
});
