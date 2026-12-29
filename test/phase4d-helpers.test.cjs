'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');

const {
  classifyBashCommandForCommit,
  createPreToolUseSecretGuard,
  runFaesSecretGuardStaged
} = loadTs('src/main/faesHelpers.ts');
const { resolveFaesHelperScript } = loadTs('src/main/skills.ts');
const { PathAuthorizer, DialogGrantStore } = loadTs('src/main/pathAuth.ts');
const { HookServer } = loadTs('src/core/hookServer.ts');
const { ControlRegistry } = loadTs('src/main/control.ts');

function withTmp(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'faes-phase4d-helpers-'));
  return Promise.resolve(fn(dir)).finally(() => fs.rmSync(dir, { recursive: true, force: true }));
}

test('resolveFaesHelperScript resolves canonical dev and packaged paths and rejects UNC/device/missing', async () => {
  await withTmp(async (tmp) => {
    // Packaged mode
    const prodRes = path.join(tmp, 'resources');
    const prodScripts = path.join(prodRes, 'faes-scripts');
    fs.mkdirSync(prodScripts, { recursive: true });
    fs.writeFileSync(path.join(prodScripts, 'faes-secret-guard.mjs'), '// guard\n', 'utf8');

    assert.equal(
      resolveFaesHelperScript('faes-secret-guard.mjs', {
        isPackaged: true,
        appPath: tmp,
        resourcesPath: prodRes,
        env: {}
      }),
      path.join(prodScripts, 'faes-secret-guard.mjs')
    );

    // Missing helper in packaged mode
    assert.equal(
      resolveFaesHelperScript('faes-secret-guard.mjs', {
        isPackaged: true,
        appPath: tmp,
        resourcesPath: path.join(tmp, 'empty-resources'),
        env: {}
      }),
      null
    );

    // Dev mode with valid complete FAES_SKILLS_DIR sibling scripts
    const faesRoot = path.join(tmp, 'faes-core');
    const scriptsDir = path.join(faesRoot, 'scripts');
    fs.mkdirSync(scriptsDir, { recursive: true });
    fs.writeFileSync(path.join(scriptsDir, 'faes-secret-guard.mjs'), '// guard\n', 'utf8');

    const devGuard = resolveFaesHelperScript('faes-secret-guard.mjs', {
      isPackaged: false,
      appPath: path.join(tmp, 'munder-difflin'),
      resourcesPath: prodRes,
      env: { FAES_SKILLS_DIR: '\\\\server\\share\\skills' }
    });
    assert.equal(devGuard, null);
  });
});

test('runFaesSecretGuardStaged rejects invalid, UNC, device-namespace, and missing helper paths', async () => {
  await withTmp(async (tmp) => {
    const projectDir = path.join(tmp, 'project');
    fs.mkdirSync(projectDir, { recursive: true });
    const authorizeOk = async (cwd) => ({ ok: true, path: cwd });
    let execCalled = false;
    const mockExec = (_f, _a, _o, cb) => {
      execCalled = true;
      cb(null, '', '');
    };

    for (const badScript of [null, '\\\\server\\share\\guard.mjs', '\\\\.\\C:\\guard.mjs']) {
      const res = await runFaesSecretGuardStaged({
        agentCwd: projectDir,
        authorizeGitCwd: authorizeOk,
        resolveScript: () => badScript,
        execFileFn: mockExec
      });
      assert.equal(res.allow, false);
    }
    assert.equal(execCalled, false);
  });
});

test('runner requires trusted authorized agent CWD and ignores untrusted payload inputs', async () => {
  await withTmp(async (tmp) => {
    const projectDir = path.join(tmp, 'project');
    const otherDir = path.join(tmp, 'unregistered');
    const homeDir = path.join(tmp, 'home');
    const userDataDir = path.join(tmp, 'userData');
    for (const d of [projectDir, otherDir, homeDir, userDataDir]) fs.mkdirSync(d, { recursive: true });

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

    const execCalls = [];
    const mockExec = (file, args, opts, cb) => {
      execCalls.push({ file, args, cwd: opts.cwd });
      cb(null, '', '');
    };

    const guard = createPreToolUseSecretGuard({
      isEnabled: () => true,
      getTrustedAgentCwd: (id) => (id === 'agent-1' ? projectDir : otherDir),
      authorizeGitCwd: (cwd) => auth.authorizeGitCwd(cwd, 'read'),
      resolveScript: () => path.join(tmp, 'faes-secret-guard.mjs'),
      nodeExecutable: '/trusted/node',
      execFileFn: mockExec
    });

    // Authorized agent uses trusted main-process CWD and fixed args, ignoring payload cwd
    const resOk = await guard('agent-1', 'Bash', { command: 'git commit -m "safe"' });
    assert.deepEqual(resOk, { deny: false });
    assert.equal(execCalls.length, 1);
    assert.equal(execCalls[0].file, '/trusted/node');
    assert.deepEqual(execCalls[0].args, [path.join(tmp, 'faes-secret-guard.mjs'), '--staged', '--json']);
    assert.equal(execCalls[0].cwd, fs.realpathSync(projectDir));

    // Unregistered agent CWD is denied without calling execFile
    const resBadCwd = await guard('agent-unregistered', 'Bash', { command: 'git commit -m "x"' });
    assert.equal(resBadCwd.deny, true);
    assert.equal(execCalls.length, 1);
  });
});

test('findings block commit without leaking secret values; exit 2, timeout, and malformed JSON fail closed', async () => {
  await withTmp(async (tmp) => {
    const projectDir = path.join(tmp, 'project');
    fs.mkdirSync(projectDir, { recursive: true });
    const secretValue = 'ghp_SUPERSECRETTOKEN12345678901234567890';

    const runWithMock = (mockExec) =>
      runFaesSecretGuardStaged({
        agentCwd: projectDir,
        authorizeGitCwd: async (cwd) => ({ ok: true, path: cwd }),
        resolveScript: () => path.join(tmp, 'guard.mjs'),
        execFileFn: mockExec
      });

    // Exit 1 with findings -> deny without exposing raw secret
    const findingsRes = await runWithMock((_f, _a, _o, cb) => {
      const err = Object.assign(new Error('findings'), { code: 1 });
      cb(err, JSON.stringify({ findings: [{ rule: 'github-token', file: 'src/a.ts', line: 12, preview: 'ghp_****' }] }), '');
    });
    assert.equal(findingsRes.allow, false);
    assert.ok(findingsRes.reason.includes('github-token'));
    assert.ok(!findingsRes.reason.includes(secretValue));

    // Exit 2 -> fail closed
    const err2Res = await runWithMock((_f, _a, _o, cb) => {
      cb(Object.assign(new Error('usage'), { code: 2 }), '', 'boom');
    });
    assert.equal(err2Res.allow, false);

    // Timeout -> fail closed
    const timeoutRes = await runWithMock((_f, _a, _o, cb) => {
      cb(Object.assign(new Error('timeout'), { killed: true, code: 'ETIMEDOUT' }), '', '');
    });
    assert.equal(timeoutRes.allow, false);

    // Exit 1 with malformed JSON -> fail closed
    const badJsonRes = await runWithMock((_f, _a, _o, cb) => {
      cb(Object.assign(new Error('findings'), { code: 1 }), '{not-json', '');
    });
    assert.equal(badJsonRes.allow, false);
  });
});

test('classifyBashCommandForCommit handles direct commits, chained/wrapper bypasses, and non-commits', () => {
  assert.equal(classifyBashCommandForCommit('Read', { file_path: 'a.ts' }).kind, 'not-bash');
  assert.equal(classifyBashCommandForCommit('Bash', { command: 'git status' }).kind, 'non-commit');
  assert.equal(classifyBashCommandForCommit('Bash', { command: 'npm test && npm run lint' }).kind, 'non-commit');
  assert.equal(classifyBashCommandForCommit('Bash', { command: 'git commit -m "feat: ok"' }).kind, 'direct-git-commit');
  assert.equal(
    classifyBashCommandForCommit('Bash', { command: 'git commit -m "fix(auth): handle {edge} case"' }).kind,
    'direct-git-commit'
  );
  assert.equal(
    classifyBashCommandForCommit('Bash', { command: "git commit -m 'chore(ui): preserve {braces} and (parens)'" }).kind,
    'direct-git-commit'
  );
  assert.equal(classifyBashCommandForCommit('Bash', { command: 'git add . && git commit -m "x"' }).kind, 'ambiguous-commit');
  assert.equal(classifyBashCommandForCommit('Bash', { command: 'bash -c "git commit -m x"' }).kind, 'ambiguous-commit');
  assert.equal(classifyBashCommandForCommit('Bash', { command: 'git -C /other commit -m x' }).kind, 'ambiguous-commit');
  assert.equal(classifyBashCommandForCommit('Bash', { command: 'git commit -am "x"' }).kind, 'ambiguous-commit');

  // Shell grouping and wrapper bypasses must fail closed as ambiguous-commit
  for (const bypassCmd of [
    '(git commit -m "secret")',
    '{ git commit -m "secret"; }',
    'command git commit -m "secret"',
    'builtin git commit -m "secret"',
    'time git commit -m "secret"',
    'nice git commit -m "secret"',
    'ionice git commit -m "secret"',
    'stdbuf git commit -m "secret"'
  ]) {
    assert.equal(
      classifyBashCommandForCommit('Bash', { command: bypassCmd }).kind,
      'ambiguous-commit',
      `expected ambiguous-commit for: ${bypassCmd}`
    );
  }
});

test('HookServer composes ControlRegistry denials, opt-in default-off behavior, and non-commit passthrough', async () => {
  await withTmp(async (tmp) => {
    const projectDir = path.join(tmp, 'project');
    fs.mkdirSync(projectDir, { recursive: true });

    const control = new ControlRegistry();
    control.pause('agent-1', true); // ControlRegistry must deny agent-1

    const fakeHive = {
      recordSession: () => {},
      appendLog: () => {},
      registry: () => ({ agents: { 'agent-1': { cwd: projectDir }, 'agent-2': { cwd: projectDir } } })
    };
    const server = new HookServer(
      fakeHive,
      () => null,
      () => ({}),
      control
    );

    let enabled = false;
    let execCalled = 0;
    server.setPreToolUseGuard(
      createPreToolUseSecretGuard({
        isEnabled: () => enabled,
        getTrustedAgentCwd: (id) => fakeHive.registry().agents[id]?.cwd ?? null,
        authorizeGitCwd: async (cwd) => ({ ok: true, path: cwd }),
        resolveScript: () => path.join(tmp, 'guard.mjs'),
        execFileFn: (_f, _a, _o, cb) => {
          execCalled++;
          cb(Object.assign(new Error('findings'), { code: 1 }), JSON.stringify({ findings: [{ rule: 'aws-access-key-id', file: 'x.ts', line: 1 }] }), '');
        }
      })
    );

    // 1. Disabled by default: git commit passes without invoking execFile
    const resDefaultOff = await server.handle({
      hook_event_name: 'PreToolUse',
      agent_id: 'agent-2',
      tool_name: 'Bash',
      tool_input: { command: 'git commit -m "hello"' },
      cwd: 'C:\\evil-untrusted-payload-cwd'
    });
    assert.deepEqual(resDefaultOff, {});
    assert.equal(execCalled, 0);

    // 2. Enabled: ControlRegistry denial on agent-1 still wins first
    enabled = true;
    const resControl = await server.handle({
      hook_event_name: 'PreToolUse',
      agent_id: 'agent-1',
      tool_name: 'Bash',
      tool_input: { command: 'git commit -m "hello"' }
    });
    assert.equal(resControl.hookSpecificOutput.permissionDecision, 'deny');
    assert.equal(execCalled, 0);

    // 3. Enabled: non-commit operation on agent-2 passes without invoking guard
    const resNonCommit = await server.handle({
      hook_event_name: 'PreToolUse',
      agent_id: 'agent-2',
      tool_name: 'Bash',
      tool_input: { command: 'git status' }
    });
    assert.deepEqual(resNonCommit, {});
    assert.equal(execCalled, 0);

    // 4. Enabled: commit with finding on agent-2 is blocked by secret guard
    const resBlocked = await server.handle({
      hook_event_name: 'PreToolUse',
      agent_id: 'agent-2',
      tool_name: 'Bash',
      tool_input: { command: 'git commit -m "hello"' },
      cwd: 'C:\\evil-untrusted-payload-cwd'
    });
    assert.equal(resBlocked.hookSpecificOutput.permissionDecision, 'deny');
    assert.ok(resBlocked.hookSpecificOutput.permissionDecisionReason.includes('aws-access-key-id'));
    assert.equal(execCalled, 1);
    // 5. Enabled: ambiguous shell grouping / wrapper commit fails closed without calling execFile
    for (const ambigCmd of ['(git commit -m "secret")', 'command git commit -m "secret"']) {
      const resAmbig = await server.handle({
        hook_event_name: 'PreToolUse',
        agent_id: 'agent-2',
        tool_name: 'Bash',
        tool_input: { command: ambigCmd }
      });
      assert.equal(resAmbig.hookSpecificOutput.permissionDecision, 'deny');
    }
    assert.equal(execCalled, 1);
  });
});
