'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');

const {
  createVerifyLedgerHandler,
  detectPython3,
  runFaesVerifyLedger,
  sanitizePythonEnv
} = loadTs('src/main/faesHelpers.ts');
const { resolveFaesHelperScript } = loadTs('src/main/skills.ts');
const { PathAuthorizer, DialogGrantStore, validateIpcSender } = loadTs('src/main/pathAuth.ts');

function withTmp(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'faes-phase4d-ledger-'));
  return Promise.resolve(fn(dir)).finally(() => fs.rmSync(dir, { recursive: true, force: true }));
}

function trySymlink(t, target, linkPath, type) {
  try {
    fs.symlinkSync(target, linkPath, type);
    return true;
  } catch (err) {
    if (process.platform === 'win32' && err && err.code === 'EPERM') {
      t.skip('Windows symlink creation unavailable (EPERM)');
      return false;
    }
    throw err;
  }
}

test('resolveFaesHelperScript resolves verify-ledger.py in packaged and dev modes and rejects invalid/UNC/device', async () => {
  await withTmp(async (tmp) => {
    const prodRes = path.join(tmp, 'resources');
    const prodScripts = path.join(prodRes, 'faes-scripts');
    fs.mkdirSync(prodScripts, { recursive: true });
    fs.writeFileSync(path.join(prodScripts, 'verify-ledger.py'), '#!/usr/bin/env python3\n', 'utf8');

    assert.equal(
      resolveFaesHelperScript('verify-ledger.py', {
        isPackaged: true,
        appPath: tmp,
        resourcesPath: prodRes,
        env: {}
      }),
      path.join(prodScripts, 'verify-ledger.py')
    );

    // Missing helper in packaged mode
    assert.equal(
      resolveFaesHelperScript('verify-ledger.py', {
        isPackaged: true,
        appPath: tmp,
        resourcesPath: path.join(tmp, 'missing-res'),
        env: {}
      }),
      null
    );

    // Invalid / UNC FAES_SKILLS_DIR in dev
    assert.equal(
      resolveFaesHelperScript('verify-ledger.py', {
        isPackaged: false,
        appPath: tmp,
        resourcesPath: prodRes,
        env: { FAES_SKILLS_DIR: '\\\\server\\share\\skills' }
      }),
      null
    );
  });
});

test('detectPython3 and sanitizePythonEnv handle available/missing Python and strip Python env injection', async () => {
  const cleanEnv = sanitizePythonEnv({
    PATH: 'C:\\Python312',
    PYTHONPATH: '/evil/site-packages',
    PYTHONINSPECT: '1',
    PYTHONSTARTUP: '/evil/startup.py',
    PYTHONHOME: '/evil/home'
  });
  assert.equal(cleanEnv.PATH, 'C:\\Python312');
  assert.equal(cleanEnv.PYTHONPATH, undefined);
  assert.equal(cleanEnv.PYTHONINSPECT, undefined);
  assert.equal(cleanEnv.PYTHONSTARTUP, undefined);
  assert.equal(cleanEnv.PYTHONHOME, undefined);

  const foundWin = await detectPython3(
    (file, args, _opts, cb) => {
      if (file === 'py' && args[0] === '-3') cb(null, 'Python 3.12.4\n', '');
      else cb(new Error('not found'), '', '');
    },
    'win32'
  );
  assert.deepEqual(foundWin, { file: 'py', prefixArgs: ['-3'] });

  const missing = await detectPython3(
    (_file, _args, _opts, cb) => cb(new Error('ENOENT'), '', ''),
    'linux'
  );
  assert.equal(missing, null);
});

test('runFaesVerifyLedger enforces fixed args, exit codes 0/1/2, missing Python, timeout, spawn error, and sanitized output', async () => {
  await withTmp(async (tmp) => {
    const repoDir = path.join(tmp, 'project');
    const homeDir = path.join(tmp, 'home');
    const userDataDir = path.join(tmp, 'userData');
    for (const d of [repoDir, homeDir, userDataDir]) fs.mkdirSync(d, { recursive: true });
    const ledgerFile = path.join(repoDir, 'verification-ledger.tsv');
    fs.writeFileSync(ledgerFile, 'id\tproperty\n', 'utf8');
    const realRepo = fs.realpathSync(repoDir);
    const realLedger = fs.realpathSync(ledgerFile);
    const scriptPath = path.join(tmp, 'verify-ledger.py');
    fs.writeFileSync(scriptPath, '# ledger\n', 'utf8');

    const auth = new PathAuthorizer(
      {
        harnessHome: () => homeDir,
        userDataDir: () => userDataDir,
        registeredRepos: () => [repoDir],
        worktreePaths: () => [],
        agentCwds: () => []
      },
      new DialogGrantStore(60_000)
    );

    const runWithExec = (execFileFn, overrides = {}) =>
      runFaesVerifyLedger({
        isEnabled: () => true,
        repoPath: repoDir,
        authorizeRepoRoot: (r) => auth.authorizeGitCwd(r, 'read'),
        authorizeLedgerFile: (root, rel) => auth.authorizeFsTarget(root, rel, 'read'),
        resolveScript: () => scriptPath,
        detectPython: async () => ({ file: 'python3', prefixArgs: [] }),
        execFileFn,
        ...overrides
      });

    // Exit 0 -> passed, fixed args verified, non-status secrets stripped
    let capturedCall = null;
    const res0 = await runWithExec((file, args, opts, cb) => {
      capturedCall = { file, args, opts };
      cb(
        null,
        'OK     REQ-001: fingerprint matches\nSECRET_ENV=ghp_should_never_appear\nChecked 1 ledger row(s); 0 error(s).\n',
        ''
      );
    });
    assert.equal(res0.ok, true);
    assert.equal(res0.status, 'passed');
    assert.equal(capturedCall.file, 'python3');
    assert.deepEqual(capturedCall.args, [scriptPath, '--ledger', realLedger, '--root', realRepo]);
    assert.equal(capturedCall.opts.cwd, realRepo);
    assert.equal(capturedCall.opts.env.PYTHONPATH, undefined);
    assert.equal(JSON.stringify(res0).includes('ghp_should_never_appear'), false);

    // Exit 1 -> failed
    const res1 = await runWithExec((_f, _a, _o, cb) => {
      cb(
        Object.assign(new Error('stale'), { code: 1 }),
        'STALE  REQ-001: source fingerprint changed\nChecked 1 ledger row(s); 1 error(s).\n',
        ''
      );
    });
    assert.equal(res1.ok, false);
    assert.equal(res1.status, 'failed');

    // Exit 2 -> error
    const res2 = await runWithExec((_f, _a, _o, cb) => {
      cb(Object.assign(new Error('bad columns'), { code: 2 }), 'ERROR: ledger is missing columns: id\n', '');
    });
    assert.equal(res2.ok, false);
    assert.equal(res2.status, 'error');

    // Timeout -> timeout
    const resTimeout = await runWithExec((_f, _a, _o, cb) => {
      cb(Object.assign(new Error('timeout'), { killed: true, code: 'ETIMEDOUT' }), '', '');
    });
    assert.equal(resTimeout.ok, false);
    assert.equal(resTimeout.status, 'timeout');

    // Spawn error -> error
    const resSpawnErr = await runWithExec((_f, _a, _o, cb) => {
      cb(new Error('spawn failed'), '', '');
    });
    assert.equal(resSpawnErr.ok, false);
    assert.equal(resSpawnErr.status, 'error');

    // Unexpected/malformed stdout on exit 0 -> fails closed
    const resMalformed = await runWithExec((_f, _a, _o, cb) => {
      cb(null, 'totally unexpected output', '');
    });
    assert.equal(resMalformed.ok, false);
    assert.equal(resMalformed.status, 'error');

    // Missing Python -> python-unavailable
    const resNoPy = await runWithExec(
      () => assert.fail('execFile must not run without python'),
      { detectPython: async () => null }
    );
    assert.equal(resNoPy.ok, false);
    assert.equal(resNoPy.status, 'python-unavailable');

    // Missing helper -> missing-helper
    const resNoHelper = await runWithExec(
      () => assert.fail('execFile must not run without helper'),
      { resolveScript: () => null }
    );
    assert.equal(resNoHelper.ok, false);
    assert.equal(resNoHelper.status, 'missing-helper');
  });
});

test('runFaesVerifyLedger enforces PathAuthorizer boundaries for projects, worktrees, internal userData, UNC, and device paths', async () => {
  await withTmp(async (tmp) => {
    const projectDir = path.join(tmp, 'project');
    const worktreeDir = path.join(tmp, 'worktree');
    const unauthorizedDir = path.join(tmp, 'unregistered');
    const homeDir = path.join(tmp, 'home');
    const userDataDir = path.join(tmp, 'userData');
    for (const d of [projectDir, worktreeDir, unauthorizedDir, homeDir, userDataDir]) {
      fs.mkdirSync(d, { recursive: true });
    }
    fs.mkdirSync(path.join(worktreeDir, 'evidence'), { recursive: true });
    fs.writeFileSync(path.join(worktreeDir, 'evidence', 'verification-ledger.tsv'), 'id\n', 'utf8');
    fs.writeFileSync(path.join(unauthorizedDir, 'verification-ledger.tsv'), 'id\n', 'utf8');
    fs.writeFileSync(path.join(userDataDir, 'verification-ledger.tsv'), 'id\n', 'utf8');

    const auth = new PathAuthorizer(
      {
        harnessHome: () => homeDir,
        userDataDir: () => userDataDir,
        registeredRepos: () => [projectDir],
        worktreePaths: () => [worktreeDir],
        agentCwds: () => []
      },
      new DialogGrantStore(60_000)
    );

    const scriptPath = path.join(tmp, 'verify-ledger.py');
    fs.writeFileSync(scriptPath, '# ledger\n', 'utf8');

    let execCount = 0;
    const mockExec = (_f, _a, _o, cb) => {
      execCount++;
      cb(null, 'Checked 1 ledger row(s); 0 error(s).\n', '');
    };

    // Approved worktree with evidence/verification-ledger.tsv -> allowed
    const wtRes = await runFaesVerifyLedger({
      isEnabled: () => true,
      repoPath: worktreeDir,
      authorizeRepoRoot: (r) => auth.authorizeGitCwd(r, 'read'),
      authorizeLedgerFile: (root, rel) => auth.authorizeFsTarget(root, rel, 'read'),
      resolveScript: () => scriptPath,
      detectPython: async () => ({ file: 'python3', prefixArgs: [] }),
      execFileFn: mockExec
    });
    assert.equal(wtRes.ok, true);
    assert.equal(execCount, 1);

    // Unauthorized root, internal userData, UNC, device, and traversal -> denied without calling execFile
    for (const badRoot of [
      unauthorizedDir,
      userDataDir,
      '\\\\server\\share\\repo',
      '\\\\.\\C:\\repo',
      path.join(projectDir, '..', 'unregistered')
    ]) {
      const r = await runFaesVerifyLedger({
        isEnabled: () => true,
        repoPath: badRoot,
        authorizeRepoRoot: (raw) => auth.authorizeGitCwd(raw, 'read'),
        authorizeLedgerFile: (root, rel) => auth.authorizeFsTarget(root, rel, 'read'),
        resolveScript: () => scriptPath,
        detectPython: async () => ({ file: 'python3', prefixArgs: [] }),
        execFileFn: mockExec
      });
      assert.equal(r.ok, false);
      assert.equal(r.status, 'unauthorized');
    }
    assert.equal(execCount, 1);
  });
});

test('runFaesVerifyLedger rejects symlinked ledger pointing outside authorized root', async (t) => {
  await withTmp(async (tmp) => {
    const projectDir = path.join(tmp, 'project');
    const outsideDir = path.join(tmp, 'outside');
    const homeDir = path.join(tmp, 'home');
    const userDataDir = path.join(tmp, 'userData');
    for (const d of [projectDir, outsideDir, homeDir, userDataDir]) fs.mkdirSync(d, { recursive: true });
    const outsideLedger = path.join(outsideDir, 'outside.tsv');
    fs.writeFileSync(outsideLedger, 'id\n', 'utf8');

    const symlinkLedger = path.join(projectDir, 'verification-ledger.tsv');
    if (!trySymlink(t, outsideLedger, symlinkLedger, 'file')) return;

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

    let execCalled = false;
    const res = await runFaesVerifyLedger({
      isEnabled: () => true,
      repoPath: projectDir,
      authorizeRepoRoot: (r) => auth.authorizeGitCwd(r, 'read'),
      authorizeLedgerFile: (root, rel) => auth.authorizeFsTarget(root, rel, 'read'),
      resolveScript: () => path.join(tmp, 'verify-ledger.py'),
      detectPython: async () => ({ file: 'python3', prefixArgs: [] }),
      execFileFn: () => {
        execCalled = true;
      }
    });
    assert.equal(res.ok, false);
    assert.equal(execCalled, false);
  });
});

test('createVerifyLedgerHandler enforces IPC sender, disabled-by-default config, and blocks renderer overrides', async () => {
  await withTmp(async (tmp) => {
    const projectDir = path.join(tmp, 'project');
    const homeDir = path.join(tmp, 'home');
    const userDataDir = path.join(tmp, 'userData');
    for (const d of [projectDir, homeDir, userDataDir]) fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(projectDir, 'verification-ledger.tsv'), 'id\n', 'utf8');

    const scriptPath = path.join(tmp, 'verify-ledger.py');
    fs.writeFileSync(scriptPath, '# ledger\n', 'utf8');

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

    const ownPages = {
      rendererUrl: 'http://localhost:5173',
      rendererDir: path.resolve(__dirname, '..', 'out', 'renderer')
    };
    const checkTrustedIpcSender = (evt) => {
      const res = validateIpcSender({
        hasWindow: evt.__hasWindow !== false,
        isDestroyed: false,
        isMainFrame: evt.senderFrame === evt.sender?.mainFrame,
        frameUrl: evt.senderFrame?.url ?? '',
        ownPages
      });
      if (!res.ok) return res;
      return { ok: true, webContentsId: evt.sender.id };
    };

    let enabled = false;
    const execCalls = [];
    const handler = createVerifyLedgerHandler({
      checkTrustedIpcSender,
      isEnabled: () => enabled,
      authorizeRepoRoot: (rawRoot, wcId) => auth.authorizeGitCwd(rawRoot, 'read', wcId),
      authorizeLedgerFile: (authRoot, rel, wcId) => auth.authorizeFsTarget(authRoot, rel, 'read', wcId),
      resolveScript: () => scriptPath,
      detectPython: async () => ({ file: 'python3', prefixArgs: [] }),
      execFileFn: (file, args, _opts, cb) => {
        execCalls.push({ file, args });
        cb(null, 'Checked 1 ledger row(s); 0 error(s).\n', '');
      }
    });

    const mainFrame = { url: 'http://localhost:5173/index.html' };
    const trustedEvt = { sender: { id: 10, mainFrame }, senderFrame: mainFrame };
    const untrustedEvt = {
      sender: { id: 10, mainFrame: { url: 'https://evil.example/' } },
      senderFrame: { url: 'https://evil.example/' }
    };

    // Disabled by default -> returns status: 'disabled', never executes python
    const resDisabled = await handler(trustedEvt, projectDir);
    assert.equal(resDisabled.ok, false);
    assert.equal(resDisabled.status, 'disabled');
    assert.equal(execCalls.length, 0);

    // Enabled: untrusted sender rejected
    enabled = true;
    const resUntrusted = await handler(untrustedEvt, projectDir);
    assert.equal(resUntrusted.ok, false);
    assert.equal(resUntrusted.status, 'unauthorized');
    assert.equal(execCalls.length, 0);

    // Enabled: trusted sender cannot pass extra override arguments (ignored by fixed handler contract)
    const resTrusted = await handler(trustedEvt, projectDir, {
      scriptPath: '/evil/script.py',
      pythonPath: '/evil/python',
      ledgerPath: '/evil/ledger.tsv',
      flags: ['--arbitrary']
    });
    assert.equal(resTrusted.ok, true);
    assert.equal(resTrusted.status, 'passed');
    assert.equal(execCalls.length, 1);
    assert.equal(execCalls[0].file, 'python3');
    assert.deepEqual(execCalls[0].args, [
      scriptPath,
      '--ledger',
      fs.realpathSync(path.join(projectDir, 'verification-ledger.tsv')),
      '--root',
      fs.realpathSync(projectDir)
    ]);

    // Static check: src/main/index.ts wires faes:verifyLedger with checkTrustedIpcSender & pathAuthorizer
    const indexSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', 'index.ts'), 'utf8');
    assert.match(indexSrc, /ipcMain\.handle\(\s*'faes:verifyLedger'/);
    assert.ok(indexSrc.includes("resolveFaesHelperScript('verify-ledger.py'"));
    const preloadSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'preload', 'index.ts'), 'utf8');
    assert.ok(preloadSrc.includes("ipcRenderer.invoke('faes:verifyLedger', repoPath)"));
  });
});
