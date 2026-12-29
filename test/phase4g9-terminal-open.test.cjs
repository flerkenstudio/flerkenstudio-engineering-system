const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const loadTs = require('./load-ts.cjs');

const { PathAuthorizer, DialogGrantStore, validateIpcSender } = loadTs('src/main/pathAuth.ts');
const { createTerminalOpenHandler } = loadTs('src/main/terminalOpen.ts');

async function withTmp(fn) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'faes-phase4g9-term-'));
  try {
    return await fn(tmp);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function makeSenderCheck() {
  const ownPages = {
    rendererUrl: 'http://localhost:5173',
    rendererDir: path.resolve(__dirname, '..', 'out', 'renderer')
  };
  return (evt) => {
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
}

function makeTrustedEvt(webContentsId = 10) {
  const mainFrame = { url: 'http://localhost:5173/index.html' };
  return { sender: { id: webContentsId, mainFrame }, senderFrame: mainFrame };
}

function makeMockSpawn(behavior) {
  const calls = [];
  const spawn = (cmd, args, options) => {
    calls.push({ cmd, args, options });
    const child = new EventEmitter();
    child.stderr = new EventEmitter();
    queueMicrotask(() => {
      const outcome = behavior ? behavior(cmd, args, options, calls.length) : { code: 0 };
      if (outcome.stderr) child.stderr.emit('data', outcome.stderr);
      if (outcome.error) {
        child.emit('error', outcome.error);
        return;
      }
      child.emit('close', outcome.code ?? 0);
    });
    return child;
  };
  return { spawn, calls };
}

async function makeAuthorizer(tmp, extraRoots = []) {
  const homeDir = path.join(tmp, 'home');
  const userDataDir = path.join(tmp, 'userData');
  const projectDir = path.join(tmp, 'project');
  for (const d of [homeDir, userDataDir, projectDir, ...extraRoots]) {
    fs.mkdirSync(d, { recursive: true });
  }
  const grants = new DialogGrantStore(60_000);
  const pathAuthorizer = new PathAuthorizer(
    {
      harnessHome: () => homeDir,
      userDataDir: () => userDataDir,
      registeredRepos: () => [projectDir, ...extraRoots],
      worktreePaths: () => [],
      agentCwds: () => [],
      bundledSkillsDir: () => null,
      extraInternalDirs: () => []
    },
    grants
  );
  return { pathAuthorizer, projectDir, homeDir, userDataDir };
}

test('Windows dispatch uses wt.exe with shell:false and falls back to cmd.exe on ENOENT', async () => {
  await withTmp(async (tmp) => {
    const { pathAuthorizer, projectDir } = await makeAuthorizer(tmp);
    const realProjectDir = fs.realpathSync(projectDir);
    const evt = makeTrustedEvt();

    // Primary: wt.exe succeeds
    const primary = makeMockSpawn();
    const h1 = createTerminalOpenHandler({
      checkTrustedIpcSender: makeSenderCheck(),
      pathAuthorizer,
      spawn: primary.spawn,
      platform: 'win32'
    });
    assert.deepEqual(await h1(evt, projectDir), { ok: true });
    assert.equal(primary.calls.length, 1);
    assert.equal(primary.calls[0].cmd, 'wt.exe');
    assert.deepEqual(primary.calls[0].args, ['-d', realProjectDir]);
    assert.equal(primary.calls[0].options?.shell, false);

    // Fallback: wt.exe ENOENT -> cmd.exe /c start "" cmd.exe with cwd
    const fallback = makeMockSpawn((cmd) => {
      if (cmd === 'wt.exe') {
        const err = new Error('spawn wt.exe ENOENT');
        err.code = 'ENOENT';
        return { error: err };
      }
      return { code: 0 };
    });
    const h2 = createTerminalOpenHandler({
      checkTrustedIpcSender: makeSenderCheck(),
      pathAuthorizer,
      spawn: fallback.spawn,
      platform: 'win32'
    });
    assert.deepEqual(await h2(evt, projectDir), { ok: true });
    assert.equal(fallback.calls.length, 2);
    assert.equal(fallback.calls[1].cmd, 'cmd.exe');
    assert.deepEqual(fallback.calls[1].args, ['/c', 'start', '', 'cmd.exe']);
    assert.equal(fallback.calls[1].options?.cwd, realProjectDir);
    assert.equal(fallback.calls[1].options?.shell, false);
  });
});

test('macOS dispatch preserves open -a Terminal with shell:false', async () => {
  await withTmp(async (tmp) => {
    const { pathAuthorizer, projectDir } = await makeAuthorizer(tmp);
    const realProjectDir = fs.realpathSync(projectDir);
    const mock = makeMockSpawn();
    const handler = createTerminalOpenHandler({
      checkTrustedIpcSender: makeSenderCheck(),
      pathAuthorizer,
      spawn: mock.spawn,
      platform: 'darwin'
    });
    assert.deepEqual(await handler(makeTrustedEvt(), projectDir), { ok: true });
    assert.equal(mock.calls.length, 1);
    assert.equal(mock.calls[0].cmd, 'open');
    assert.deepEqual(mock.calls[0].args, ['-a', 'Terminal', realProjectDir]);
    assert.equal(mock.calls[0].options?.shell, false);
  });
});

test('Linux dispatch fails clearly without inventing a successful launch or spawning', async () => {
  await withTmp(async (tmp) => {
    const { pathAuthorizer, projectDir } = await makeAuthorizer(tmp);
    const mock = makeMockSpawn();
    const handler = createTerminalOpenHandler({
      checkTrustedIpcSender: makeSenderCheck(),
      pathAuthorizer,
      spawn: mock.spawn,
      platform: 'linux'
    });
    const res = await handler(makeTrustedEvt(), projectDir);
    assert.equal(res.ok, false);
    assert.match(res.error ?? '', /not supported on linux/i);
    assert.equal(mock.calls.length, 0);
  });
});

test('Windows dispatch rejects unauthorized sender, unauthorized CWD, and invalid directories', async () => {
  await withTmp(async (tmp) => {
    const { pathAuthorizer, projectDir, homeDir } = await makeAuthorizer(tmp);
    const unregDir = path.join(tmp, 'unregistered');
    fs.mkdirSync(unregDir, { recursive: true });
    const filePath = path.join(projectDir, 'file.txt');
    fs.writeFileSync(filePath, 'x', 'utf8');
    const missingDir = path.join(projectDir, 'does-not-exist');

    const mock = makeMockSpawn();
    const handler = createTerminalOpenHandler({
      checkTrustedIpcSender: makeSenderCheck(),
      pathAuthorizer,
      spawn: mock.spawn,
      platform: 'win32'
    });

    const badSender = {
      sender: { id: 10, mainFrame: { url: 'https://evil.example/index.html' } },
      senderFrame: { url: 'https://evil.example/index.html' }
    };
    assert.equal((await handler(badSender, projectDir)).ok, false);
    assert.equal((await handler(makeTrustedEvt(), unregDir)).ok, false);
    assert.equal((await handler(makeTrustedEvt(), homeDir)).ok, false);
    assert.equal((await handler(makeTrustedEvt(), filePath)).ok, false);
    assert.equal((await handler(makeTrustedEvt(), missingDir)).ok, false);
    assert.equal((await handler(makeTrustedEvt(), '')).ok, false);
    assert.equal((await handler(makeTrustedEvt(), `${projectDir}\0evil`)).ok, false);
    assert.equal(mock.calls.length, 0);
  });
});

test('Windows dispatch propagates spawn error and non-zero exit without silent fallback', async () => {
  await withTmp(async (tmp) => {
    const { pathAuthorizer, projectDir } = await makeAuthorizer(tmp);
    const evt = makeTrustedEvt();

    // Non-ENOENT error (e.g. EACCES) must fail without falling back
    const eacces = makeMockSpawn(() => {
      const err = new Error('spawn wt.exe EACCES');
      err.code = 'EACCES';
      return { error: err };
    });
    const hErr = createTerminalOpenHandler({
      checkTrustedIpcSender: makeSenderCheck(),
      pathAuthorizer,
      spawn: eacces.spawn,
      platform: 'win32'
    });
    const resErr = await hErr(evt, projectDir);
    assert.equal(resErr.ok, false);
    assert.match(resErr.error ?? '', /EACCES/);
    assert.equal(eacces.calls.length, 1);

    // Non-zero exit code propagates stderr
    const nonZero = makeMockSpawn(() => ({ code: 1, stderr: 'wt failed' }));
    const hExit = createTerminalOpenHandler({
      checkTrustedIpcSender: makeSenderCheck(),
      pathAuthorizer,
      spawn: nonZero.spawn,
      platform: 'win32'
    });
    const resExit = await hExit(evt, projectDir);
    assert.deepEqual(resExit, { ok: false, error: 'wt failed' });
    assert.equal(nonZero.calls.length, 1);
  });
});

test('Windows dispatch preserves paths with spaces and shell-special characters with shell:false', async () => {
  await withTmp(async (tmp) => {
    const specialDir = path.join(tmp, 'my repo & (test) ^ %TEMP% $dir');
    const { pathAuthorizer } = await makeAuthorizer(tmp, [specialDir]);
    const realSpecialDir = fs.realpathSync(specialDir);
    const evt = makeTrustedEvt();

    const wtMock = makeMockSpawn();
    const hWt = createTerminalOpenHandler({
      checkTrustedIpcSender: makeSenderCheck(),
      pathAuthorizer,
      spawn: wtMock.spawn,
      platform: 'win32'
    });
    assert.deepEqual(await hWt(evt, specialDir), { ok: true });
    assert.equal(wtMock.calls[0].cmd, 'wt.exe');
    assert.deepEqual(wtMock.calls[0].args, ['-d', realSpecialDir]);
    assert.equal(wtMock.calls[0].options?.shell, false);

    const cmdMock = makeMockSpawn((cmd) => {
      if (cmd === 'wt.exe') {
        const err = new Error('ENOENT');
        err.code = 'ENOENT';
        return { error: err };
      }
      return { code: 0 };
    });
    const hCmd = createTerminalOpenHandler({
      checkTrustedIpcSender: makeSenderCheck(),
      pathAuthorizer,
      spawn: cmdMock.spawn,
      platform: 'win32'
    });
    assert.deepEqual(await hCmd(evt, specialDir), { ok: true });
    assert.equal(cmdMock.calls[1].cmd, 'cmd.exe');
    assert.deepEqual(cmdMock.calls[1].args, ['/c', 'start', '', 'cmd.exe']);
    assert.equal(cmdMock.calls[1].options?.cwd, realSpecialDir);
    assert.equal(cmdMock.calls[1].options?.shell, false);
  });
});
