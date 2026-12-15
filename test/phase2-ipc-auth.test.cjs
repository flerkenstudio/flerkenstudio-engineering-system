'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');

const { isSameOrInsideCanonical, isDeviceNamespacePath, isUncPath } = loadTs('src/core/canonicalPath.ts');
const { PathAuthorizer, DialogGrantStore, validateIpcSender } = loadTs('src/main/pathAuth.ts');
const { createTerminalOpenHandler } = loadTs('src/main/terminalOpen.ts');
const { createOpenExternalHandler } = loadTs('src/main/openExternal.ts');
const { EventEmitter } = require('node:events');
const {
  listDir,
  readFileText,
  readFileBinary,
  writeFileText,
  searchInRoot,
  makeDirIn,
  createFileIn,
  renameIn
} = loadTs('src/main/fs.ts');
const { getDiff, getFileAtRev } = loadTs('src/main/git.ts');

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

function withTmp(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'faes-phase2-auth-'));
  return Promise.resolve(fn(dir)).finally(() => fs.rmSync(dir, { recursive: true, force: true }));
}

test('fs.ts helpers deny UNC roots by default across all operations', async () => {
  const unc = '\\\\server\\share\\repo';
  assert.equal((await listDir(unc, '')).ok, false);
  assert.equal((await readFileText(unc, 'a.txt')).ok, false);
  assert.equal((await readFileBinary(unc, 'a.txt')).ok, false);
  assert.equal((await writeFileText(unc, 'a.txt', 'x')).ok, false);
  assert.equal((await searchInRoot(unc, 'query')).ok, false);
  assert.equal((await makeDirIn(unc, 'sub')).ok, false);
  assert.equal((await createFileIn(unc, 'b.txt')).ok, false);
  assert.equal((await renameIn(unc, 'a.txt', 'b.txt')).ok, false);
});

test('searchInRoot skipDir excludes nested internal directories before reading files', () =>
  withTmp(async (dir) => {
    const project = path.join(dir, 'project');
    const nestedInternal = path.join(project, '.internal-userdata');
    fs.mkdirSync(nestedInternal, { recursive: true });
    fs.writeFileSync(path.join(project, 'app.ts'), 'const needle = "public-hit";\n');
    fs.writeFileSync(path.join(nestedInternal, 'secrets.json'), '{"needle":"secret-leak"}\n');

    const realInternal = fs.realpathSync(nestedInternal);
    const res = await searchInRoot(project, 'needle', {
      skipDir: (abs) => isSameOrInsideCanonical(realInternal, abs)
    });

    assert.equal(res.ok, true);
    assert.equal(res.hits.length, 1);
    assert.equal(res.hits[0].rel, 'app.ts');
    assert.equal(res.filesScanned, 1);
  }));

test('skills:reveal policy restricts reveal strictly to canonical skillsResourceDir and rejects projects, siblings, and traversal', () =>
  withTmp(async (dir) => {
    const harnessHome = path.join(dir, 'harness');
    const hiveDir = path.join(harnessHome, 'hive');
    const palaceDir = path.join(harnessHome, 'palace');
    const userData = path.join(dir, 'userData');
    const bundledSkills = path.join(dir, 'bundled-skills');
    const siblingSkills = path.join(dir, 'bundled-skills-evil');
    const project = path.join(dir, 'project');
    const picked = path.join(dir, 'picked');

    for (const d of [hiveDir, palaceDir, userData, bundledSkills, siblingSkills, project, picked]) {
      fs.mkdirSync(d, { recursive: true });
    }
    const skillFile = path.join(bundledSkills, 'SKILL.md');
    const siblingFile = path.join(siblingSkills, 'SKILL.md');
    const projSkill = path.join(project, 'SKILL.md');
    const hiveFile = path.join(hiveDir, 'registry.json');
    const secretFile = path.join(userData, 'secrets.json');
    for (const f of [skillFile, siblingFile, projSkill, hiveFile, secretFile]) {
      fs.writeFileSync(f, 'x');
    }

    const grants = new DialogGrantStore();
    await grants.grant(picked, 1);
    const auth = new PathAuthorizer(
      {
        harnessHome: () => harnessHome,
        registeredRepos: () => [project],
        userDataDir: () => userData,
        agentCwds: () => [],
        worktreePaths: () => [],
        bundledSkillsDir: () => bundledSkills
      },
      grants
    );

    // Allowed: canonical skillsResourceDir descendant
    const skillAuth = await auth.authorizeSkillReveal(skillFile, 1);
    assert.equal(skillAuth.ok, true);
    assert.equal(skillAuth.scope, 'skills');

    // Denied: unrelated registered project path, sibling dir, traversal, hive, internal, dialog
    assert.equal((await auth.authorizeSkillReveal(projSkill, 1)).ok, false);
    assert.equal((await auth.authorizeSkillReveal(siblingFile, 1)).ok, false);
    assert.equal((await auth.authorizeSkillReveal(path.join(bundledSkills, '..', 'project', 'SKILL.md'), 1)).ok, false);
    assert.equal((await auth.authorizeSkillReveal(hiveFile, 1)).ok, false);
    assert.equal((await auth.authorizeSkillReveal(secretFile, 1)).ok, false);
    assert.equal((await auth.authorizeSkillReveal(picked, 1)).ok, false);
  }));

test('skills:reveal rejects symlink inside bundledSkills pointing outside', (t) =>
  withTmp(async (dir) => {
    const bundledSkills = path.join(dir, 'bundled-skills');
    const outside = path.join(dir, 'outside');
    fs.mkdirSync(bundledSkills, { recursive: true });
    fs.mkdirSync(outside, { recursive: true });
    const outsideFile = path.join(outside, 'secret.txt');
    fs.writeFileSync(outsideFile, 'secret');

    const linkPath = path.join(bundledSkills, 'escape-link.txt');
    if (!trySymlink(t, outsideFile, linkPath, 'file')) return;

    const auth = new PathAuthorizer({
      harnessHome: () => null,
      registeredRepos: () => [],
      userDataDir: () => path.join(dir, 'userData'),
      agentCwds: () => [],
      worktreePaths: () => [],
      bundledSkillsDir: () => bundledSkills
    });

    assert.equal((await auth.authorizeSkillReveal(linkPath, 1)).ok, false);
  }));

test('git getDiff and getFileAtRev deny unregistered UNC and device paths by default, while PathAuthorizer permits registered UNC', async () => {
  assert.equal((await getDiff('\\\\server\\share\\repo', 'file.txt')).ok, false);
  assert.equal((await getDiff('\\\\?\\C:\\repo', 'file.txt')).ok, false);
  assert.equal((await getDiff('\\\\?\\C:\\repo', 'file.txt', { allowUncRoot: true })).ok, false);
  assert.equal((await getFileAtRev('\\\\server\\share\\repo', 'HEAD', 'file.txt')).ok, false);
  assert.equal((await getFileAtRev('\\\\?\\C:\\repo', 'HEAD', 'file.txt')).ok, false);
  assert.equal((await getFileAtRev('\\\\?\\C:\\repo', 'HEAD', 'file.txt', { allowUncRoot: true })).ok, false);

  const uncCanonicalizer = async (p, opts = {}) => {
    if (isDeviceNamespacePath(p)) return null;
    if (!opts.allowUnc && isUncPath(p)) return null;
    return p.replace(/\//g, '\\');
  };
  const auth = new PathAuthorizer({
    harnessHome: () => null,
    registeredRepos: () => ['\\\\fileserver\\team\\registered-repo'],
    userDataDir: () => 'C:\\Users\\test\\AppData\\Roaming\\md',
    agentCwds: () => [],
    worktreePaths: () => [],
    platform: 'win32',
    canonicalize: uncCanonicalizer
  });

  const okGit = await auth.authorizeGitCwd('\\\\fileserver\\team\\registered-repo', 'read', 1);
  assert.equal(okGit.ok, true);
  assert.equal(okGit.scope, 'projects');
  assert.equal((await auth.authorizeGitCwd('\\\\fileserver\\team\\unregistered-repo', 'read', 1)).ok, false);
  assert.equal((await auth.authorizeGitCwd('\\\\?\\C:\\repo', 'read', 1)).ok, false);
});

function extractHandlerBody(src, channel) {
  const start = src.indexOf(`ipcMain.handle('${channel}'`);
  assert.ok(start !== -1, `missing handler for ${channel}`);
  const tail = src.slice(start);
  const endMatch = /\r?\n\}\);/.exec(tail);
  assert.ok(endMatch, `missing end of handler for ${channel}`);
  return tail.slice(0, endMatch.index + endMatch[0].length);
}

test('config:changeHome enforces sender, internal rejection, dialog grant ownership, and non-mutating copy failure', () => {
  const indexSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', 'index.ts'), 'utf8');
  const body = extractHandlerBody(indexSrc, 'config:changeHome');

  assert.ok(body.includes('checkTrustedIpcSender(evt)'));
  assert.ok(body.includes('isSameOrInsideCanonical(userDataReal, newHome)'));
  assert.ok(body.includes('pathAuthorizer.dialogGrants.has(existingNewHome, sender.webContentsId)'));

  const cpIdx = body.indexOf('cpSync(');
  const writeIdx = body.indexOf('writeConfig({ harnessHome: newHome })');
  assert.ok(cpIdx !== -1 && writeIdx !== -1 && cpIdx < writeIdx, 'writeConfig must run only after cpSync succeeds');
});

test('active-agent checkout guard matches canonical Windows/POSIX and nested worktree paths', () => {
  assert.equal(isSameOrInsideCanonical('C:\\Repo', 'c:/repo/packages/api', 'win32'), true);
  assert.equal(isSameOrInsideCanonical('C:\\Repo\\packages\\api', 'c:/repo', 'win32'), false);
  assert.equal(
    isSameOrInsideCanonical('C:\\Repo', 'c:\\repo\\wt', 'win32') ||
      isSameOrInsideCanonical('C:\\Repo\\wt', 'c:\\repo', 'win32'),
    true
  );
  assert.equal(isSameOrInsideCanonical('C:\\Repo', 'c:\\repo-other', 'win32'), false);
});

test('src/main/index.ts wires checkTrustedIpcSender and pathAuthorizer on all Phase 2 IPC handlers', () => {
  const indexSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', 'index.ts'), 'utf8');
  const requiredChannels = [
    'fs:revealPath',
    'fs:trash',
    'fs:listDir',
    'fs:readFile',
    'fs:readBinary',
    'fs:writeFile',
    'fs:statAbs',
    'fs:search',
    'fs:mkdir',
    'fs:createFile',
    'fs:rename',
    'git:isRepo',
    'git:mainRepo',
    'git:branch',
    'git:status',
    'git:log',
    'git:branches',
    'git:aheadBehind',
    'git:diff',
    'git:logGraph',
    'git:commitFiles',
    'git:showFile',
    'git:compareRefs',
    'git:worktrees',
    'git:checkout',
    'dialog:chooseFolder',
    'config:update',
    'config:changeHome',
    'pty:spawn',
    'skills:reveal',
    'folder:probeHive'
  ];

  for (const ch of requiredChannels) {
    const body = extractHandlerBody(indexSrc, ch);
    assert.ok(body.includes('checkTrustedIpcSender(evt)'), `${ch} must validate IPC sender`);
  }

  const termStart = indexSrc.indexOf("ipcMain.handle(\n  'terminal:openAtFolder'");
  const termSlice = termStart !== -1 ? indexSrc.slice(termStart, termStart + 180) : indexSrc.slice(indexSrc.indexOf("'terminal:openAtFolder'"), indexSrc.indexOf("'terminal:openAtFolder'") + 180);
  assert.ok(
    termSlice.includes('createTerminalOpenHandler({ checkTrustedIpcSender, pathAuthorizer: () => pathAuthorizer })'),
    'terminal:openAtFolder must wire createTerminalOpenHandler with checkTrustedIpcSender and pathAuthorizer'
  );

  assert.ok(extractHandlerBody(indexSrc, 'skills:reveal').includes('authorizeSkillReveal'));
  assert.ok(extractHandlerBody(indexSrc, 'git:diff').includes('allowUncRoot: isUncPath(auth.path)'));
  assert.ok(extractHandlerBody(indexSrc, 'git:showFile').includes('allowUncRoot: isUncPath(auth.path)'));
});

test('terminal:openAtFolder behavioral handler enforces sender, authorizeAgentCwd, directory checks, and spawn args', async () => {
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

  await withTmp(async (tmp) => {
    const projectDir = path.join(tmp, 'project');
    const nestedInternal = path.join(projectDir, 'userData');
    const regularFile = path.join(projectDir, 'README.md');
    const worktreeDir = path.join(tmp, 'worktree');
    const homeDir = path.join(tmp, 'home');
    const hiveDir = path.join(homeDir, 'hive');
    const palaceDir = path.join(homeDir, 'palace');
    const otherDir = path.join(tmp, 'unregistered');
    const dialogDir = path.join(tmp, 'dialog-picked');

    for (const d of [projectDir, nestedInternal, worktreeDir, homeDir, hiveDir, palaceDir, otherDir, dialogDir]) {
      fs.mkdirSync(d, { recursive: true });
    }
    fs.writeFileSync(regularFile, 'hello', 'utf8');

    const grants = new DialogGrantStore(60_000);
    await grants.grant(dialogDir, 10);

    const pathAuthorizer = new PathAuthorizer(
      {
        harnessHome: () => homeDir,
        userDataDir: () => nestedInternal,
        registeredRepos: () => [projectDir],
        worktreePaths: () => [worktreeDir],
        agentCwds: () => [],
        bundledSkillsDir: () => null,
        extraInternalDirs: () => []
      },
      grants
    );

    const spawnCalls = [];
    const mockSpawn = (cmd, args) => {
      spawnCalls.push({ cmd, args });
      const child = new EventEmitter();
      child.stderr = new EventEmitter();
      queueMicrotask(() => child.emit('close', 0));
      return child;
    };

    const handlers = new Map();
    const mockIpcMain = {
      handle: (channel, fn) => handlers.set(channel, fn)
    };
    mockIpcMain.handle(
      'terminal:openAtFolder',
      createTerminalOpenHandler({
        checkTrustedIpcSender,
        pathAuthorizer,
        spawn: mockSpawn,
        platform: 'darwin'
      })
    );
    const handler = handlers.get('terminal:openAtFolder');

    const mainFrame = { url: 'http://localhost:5173/index.html' };
    const trustedEvt10 = { sender: { id: 10, mainFrame }, senderFrame: mainFrame };
    const trustedEvt99 = { sender: { id: 99, mainFrame }, senderFrame: mainFrame };
    const untrustedOriginEvt = {
      sender: { id: 10, mainFrame: { url: 'https://evil.example/index.html' } },
      senderFrame: { url: 'https://evil.example/index.html' }
    };
    const subframeEvt = {
      sender: { id: 10, mainFrame },
      senderFrame: { url: 'http://localhost:5173/subframe.html' }
    };
    const noWindowEvt = {
      __hasWindow: false,
      sender: { id: 10, mainFrame },
      senderFrame: mainFrame
    };

    // 1. Trusted sender + authorized project directory -> spawns with canonical path
    const realProjectDir = fs.realpathSync(projectDir);
    const resProj = await handler(trustedEvt10, path.join(projectDir, '.'));
    assert.deepEqual(resProj, { ok: true });
    assert.equal(spawnCalls.length, 1);
    assert.deepEqual(spawnCalls[0], { cmd: 'open', args: ['-a', 'Terminal', realProjectDir] });

    // 2. Untrusted senders -> rejected without spawning
    for (const badEvt of [untrustedOriginEvt, subframeEvt, noWindowEvt]) {
      const r = await handler(badEvt, projectDir);
      assert.equal(r.ok, false);
      assert.ok(typeof r.error === 'string' && r.error.length > 0);
    }
    assert.equal(spawnCalls.length, 1);

    // 3. Unauthorized project & read-only hive/palace paths -> rejected without spawning
    for (const badDir of [otherDir, hiveDir, palaceDir, '\\\\.\\C:\\Windows', '\\\\unknown-host\\share\\dir']) {
      const r = await handler(trustedEvt10, badDir);
      assert.equal(r.ok, false);
    }
    assert.equal(spawnCalls.length, 1);

    // 4. Internal userData path nested inside project -> rejected without spawning
    const resInternal = await handler(trustedEvt10, nestedInternal);
    assert.equal(resInternal.ok, false);
    assert.equal(spawnCalls.length, 1);

    // 5. Invalid, empty, NUL-containing, and non-directory (file) paths -> rejected without spawning
    for (const invalidInput of ['', '   ', `${projectDir}\0evil`, null, 123, regularFile]) {
      const r = await handler(trustedEvt10, invalidInput);
      assert.equal(r.ok, false);
    }
    assert.equal(spawnCalls.length, 1);

    // 6. Dialog grant belonging to another window -> rejected without spawning
    const resCrossWindow = await handler(trustedEvt99, dialogDir);
    assert.equal(resCrossWindow.ok, false);
    assert.equal(spawnCalls.length, 1);

    // 7. Valid window-scoped dialog grant -> accepted and spawns with canonical path
    const realDialogDir = fs.realpathSync(dialogDir);
    const resDialog = await handler(trustedEvt10, dialogDir);
    assert.deepEqual(resDialog, { ok: true });
    assert.equal(spawnCalls.length, 2);
    assert.deepEqual(spawnCalls[1], { cmd: 'open', args: ['-a', 'Terminal', realDialogDir] });
  });
});

test('app:openExternal enforces trusted IPC sender, scheme allowlist, and credential rejection', async () => {
  const indexSrc = fs.readFileSync(path.resolve(__dirname, '..', 'src', 'main', 'index.ts'), 'utf8');
  const openExtIdx = indexSrc.indexOf("'app:openExternal'");
  assert.ok(openExtIdx !== -1);
  const openExtSlice = indexSrc.slice(openExtIdx, openExtIdx + 200);
  assert.ok(
    openExtSlice.includes('createOpenExternalHandler') && openExtSlice.includes('checkTrustedIpcSender'),
    'app:openExternal must wire createOpenExternalHandler with checkTrustedIpcSender'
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

  const opened = [];
  const handler = createOpenExternalHandler({
    checkTrustedIpcSender,
    openExternal: async (url) => { opened.push(url); }
  });

  const mainFrame = { url: 'http://localhost:5173/index.html' };
  const trustedEvt = { sender: { id: 10, mainFrame }, senderFrame: mainFrame };
  const untrustedOriginEvt = {
    sender: { id: 10, mainFrame: { url: 'https://evil.example/index.html' } },
    senderFrame: { url: 'https://evil.example/index.html' }
  };
  const subframeEvt = {
    sender: { id: 10, mainFrame },
    senderFrame: { url: 'http://localhost:5173/subframe.html' }
  };
  const noWindowEvt = {
    __hasWindow: false,
    sender: { id: 10, mainFrame },
    senderFrame: mainFrame
  };

  // Allowed URLs from trusted sender
  for (const okUrl of [
    'https://example.com/docs?q=1',
    'ms-settings:privacy-microphone',
    'x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles'
  ]) {
    const res = await handler(trustedEvt, okUrl);
    assert.deepEqual(res, { ok: true });
  }
  assert.equal(opened.length, 3);

  // Untrusted senders rejected before opening
  for (const badEvt of [untrustedOriginEvt, subframeEvt, noWindowEvt]) {
    const res = await handler(badEvt, 'https://example.com');
    assert.equal(res.ok, false);
  }
  assert.equal(opened.length, 3);

  // Rejected schemes, embedded credentials, malformed, empty, and non-string inputs
  for (const badUrl of [
    'http://example.com',
    'javascript:alert(1)',
    'file:///C:/Windows/System32/cmd.exe',
    'https://user@example.com',
    'https://:pass@example.com',
    'https://user:pass@example.com/path',
    'https://[invalid-host',
    'https://',
    '',
    '   ',
    'https://example.com\0evil',
    null,
    123,
    {}
  ]) {
    const res = await handler(trustedEvt, badUrl);
    assert.equal(res.ok, false, `Expected rejection for ${String(badUrl)}`);
  }
  assert.equal(opened.length, 3);
});
