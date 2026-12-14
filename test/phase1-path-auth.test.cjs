'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const loadTs = require('./load-ts.cjs');

const {
  isDeviceNamespacePath,
  isUncPath,
  normalizeForCompare,
  isSameOrInsideCanonical,
  canonicalizeExisting,
  canonicalizePending
} = loadTs('src/core/canonicalPath.ts');

const {
  DialogGrantStore,
  PathAuthorizer,
  validateIpcSender
} = loadTs('src/main/pathAuth.ts');

const { badName, safeResolve } = loadTs('src/main/fs.ts');
const { isSameOrInside } = loadTs('src/shared/worktreeList.ts');

function makeFixtureTree() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'faes-phase1-auth-'));
  const harnessHome = path.join(base, 'harness');
  const projectA = path.join(base, 'repo-a');
  const projectEvil = path.join(base, 'repo-a-evil');
  const worktree1 = path.join(harnessHome, 'worktrees', 'agent-1');
  const hiveDir = path.join(harnessHome, 'hive');
  const palaceDir = path.join(harnessHome, 'palace');
  const userData = path.join(base, 'userData');
  const rosterBackups = path.join(harnessHome, 'roster-backups');
  const pickedDir = path.join(base, 'picked');
  const outsideDir = path.join(base, 'outside');

  for (const d of [
    path.join(harnessHome, 'projects', 'p1'),
    worktree1,
    hiveDir,
    palaceDir,
    userData,
    rosterBackups,
    pickedDir,
    projectA,
    projectEvil,
    outsideDir
  ]) {
    fs.mkdirSync(d, { recursive: true });
  }
  fs.writeFileSync(path.join(harnessHome, 'roster.json'), '{}');
  fs.writeFileSync(path.join(userData, 'integration-secrets.json'), '{}');
  fs.writeFileSync(path.join(projectA, 'file.txt'), 'ok');

  return {
    base,
    harnessHome,
    projectA,
    projectEvil,
    hiveProject: path.join(harnessHome, 'projects', 'p1'),
    worktree1,
    hiveDir,
    palaceDir,
    userData,
    rosterJson: path.join(harnessHome, 'roster.json'),
    rosterBackups,
    pickedDir,
    outsideDir
  };
}

function withFixture(fn) {
  const fx = makeFixtureTree();
  return Promise.resolve(fn(fx)).finally(() => fs.rmSync(fx.base, { recursive: true, force: true }));
}

/**
 * Create a symlink portably. On Windows without Developer Mode / elevation,
 * `fs.symlinkSync` throws EPERM; skip ONLY that case and rethrow all other errors.
 */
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

// ─── canonicalPath.ts ────────────────────────────────────────────────────────

test('device namespace and UNC path detection', () => {
  assert.equal(isDeviceNamespacePath('\\\\?\\C:\\Windows'), true);
  assert.equal(isDeviceNamespacePath('\\\\.\\PhysicalDrive0'), true);
  assert.equal(isDeviceNamespacePath('//?/C:/Windows'), true);
  assert.equal(isDeviceNamespacePath('\\\\server\\share\\repo'), false);

  assert.equal(isUncPath('\\\\server\\share\\repo'), true);
  assert.equal(isUncPath('//server/share/repo'), true);
  assert.equal(isUncPath('\\\\?\\C:\\Windows'), false);
  assert.equal(isUncPath('C:\\repo'), false);
  assert.equal(isUncPath('/home/user/repo'), false);
});

test('normalizeForCompare and isSameOrInsideCanonical handle Windows & POSIX boundaries', () => {
  assert.equal(normalizeForCompare('C:/Repo/Sub/', 'win32'), 'c:\\repo\\sub');
  assert.equal(normalizeForCompare('C:///Repo//Sub///', 'win32'), 'c:\\repo\\sub');
  assert.equal(normalizeForCompare('C:\\', 'win32'), 'c:\\');
  assert.equal(normalizeForCompare('C:/', 'win32'), 'c:\\');
  assert.equal(normalizeForCompare('//server/share//dir/', 'win32'), '\\\\server\\share\\dir');
  assert.equal(normalizeForCompare('/Repo//Sub///', 'linux'), '/Repo/Sub');
  assert.equal(normalizeForCompare('/', 'linux'), '/');

  assert.equal(isSameOrInsideCanonical('C:\\Repo', 'C:\\Repo', 'win32'), true);
  assert.equal(isSameOrInsideCanonical('C:\\Repo', 'c:/repo/sub/file.ts', 'win32'), true);
  assert.equal(isSameOrInsideCanonical('C:\\Repo', 'c:\\repo-evil\\file.ts', 'win32'), false);
  assert.equal(isSameOrInsideCanonical('C:\\', 'c:\\repo\\file.ts', 'win32'), true);
  assert.equal(isSameOrInsideCanonical('/repo', '/repo', 'linux'), true);
  assert.equal(isSameOrInsideCanonical('/repo', '/repo/sub', 'linux'), true);
  assert.equal(isSameOrInsideCanonical('/repo', '/Repo/sub', 'linux'), false);
  assert.equal(isSameOrInsideCanonical('/repo', '/repo-evil/sub', 'linux'), false);
  assert.equal(isSameOrInsideCanonical('/', '/repo/sub', 'linux'), true);
  assert.equal(isSameOrInsideCanonical('', '/repo', 'linux'), false);
});

test('canonicalizeExisting & canonicalizePending reject device paths, UNC by default, relative, and dangling links', (t) =>
  withFixture(async (fx) => {
    assert.equal(await canonicalizeExisting(''), null);
    assert.equal(await canonicalizeExisting('relative/path'), null);
    assert.equal(await canonicalizeExisting('\\\\?\\C:\\Windows'), null);
    assert.equal(await canonicalizeExisting('\\\\server\\share\\folder'), null);
    assert.equal(await canonicalizePending('\\\\server\\share\\folder\\new.txt'), null);
    assert.equal(await canonicalizePending('C:\\nonexistent\0file'), null);

    const pending = await canonicalizePending(path.join(fx.projectA, 'new-dir', 'new-file.txt'));
    assert.ok(pending && pending.endsWith(path.join('new-dir', 'new-file.txt')));

    const dangling = path.join(fx.projectA, 'dangling-link');
    if (trySymlink(t, path.join(fx.outsideDir, 'missing.txt'), dangling)) {
      assert.equal(await canonicalizePending(dangling), null);
    }
  }));

test('symlinks pointing inside approved root are allowed; symlinks pointing outside or to internal are denied', (t) =>
  withFixture(async (fx) => {
    const auth = new PathAuthorizer({
      harnessHome: () => fx.harnessHome,
      registeredRepos: () => [fx.projectA],
      userDataDir: () => fx.userData,
      agentCwds: () => [],
      worktreePaths: () => []
    });

    const subInside = path.join(fx.projectA, 'real-sub');
    fs.mkdirSync(subInside, { recursive: true });
    fs.writeFileSync(path.join(subInside, 'ok.txt'), 'inside');
    fs.writeFileSync(path.join(fx.outsideDir, 'secret.txt'), 'outside');

    // Junction on Windows works without elevated symlink privilege; POSIX uses dir symlink.
    const linkType = process.platform === 'win32' ? 'junction' : 'dir';
    const inRootLink = path.join(fx.projectA, 'link-inside');
    if (trySymlink(t, subInside, inRootLink, linkType)) {
      const okDir = await auth.authorizeFsRoot(inRootLink, 'read');
      assert.equal(okDir.ok, true);
      assert.equal(await safeResolve(fx.projectA, 'link-inside/ok.txt'), path.join(fs.realpathSync(subInside), 'ok.txt'));
    }

    const outRootLink = path.join(fx.projectA, 'link-outside');
    if (trySymlink(t, fx.outsideDir, outRootLink, linkType)) {
      assert.equal((await auth.authorizeFsRoot(outRootLink, 'read')).ok, false);
      assert.equal((await auth.authorizeAbsPath(outRootLink, 'stat')).ok, false);
      assert.equal(await safeResolve(fx.projectA, 'link-outside/secret.txt'), null);
    }

    const internalLink = path.join(fx.projectA, 'link-internal');
    if (trySymlink(t, fx.userData, internalLink, linkType)) {
      assert.equal((await auth.authorizeFsRoot(internalLink, 'read')).ok, false);
      assert.equal((await auth.authorizeAbsPath(internalLink, 'stat')).ok, false);
    }

    // File symlink test (portable: skips only on Windows EPERM)
    const fileLinkIn = path.join(fx.projectA, 'file-link-in.txt');
    if (trySymlink(t, path.join(subInside, 'ok.txt'), fileLinkIn, 'file')) {
      const okFile = await auth.authorizeAbsPath(fileLinkIn, 'stat');
      assert.equal(okFile.ok, true);
      assert.equal(await safeResolve(fx.projectA, 'file-link-in.txt'), path.join(fs.realpathSync(subInside), 'ok.txt'));
    }

    const fileLinkOut = path.join(fx.projectA, 'file-link-out.txt');
    if (trySymlink(t, path.join(fx.outsideDir, 'secret.txt'), fileLinkOut, 'file')) {
      assert.equal((await auth.authorizeAbsPath(fileLinkOut, 'stat')).ok, false);
      assert.equal(await safeResolve(fx.projectA, 'file-link-out.txt'), null);
    }
  }));

// ─── fs.ts badName & safeResolve ─────────────────────────────────────────────

test('badName rejects Windows-unsafe segments, backslashes, ADS colons, and reserved names', () => {
  assert.ok(badName('a\\b'));
  assert.ok(badName('file.txt:stream'));
  assert.ok(badName('trailingdot.'));
  assert.ok(badName('CON'));
  assert.ok(badName('nul.txt'));
  assert.ok(badName('COM1'));
  assert.ok(badName('../escape'));
  assert.equal(badName('src/main/valid-file.ts'), null);
});

test('safeResolve refuses UNC and device roots by default', async () => {
  assert.equal(await safeResolve('\\\\server\\share\\repo', 'file.txt'), null);
  assert.equal(await safeResolve('\\\\?\\C:\\repo', 'file.txt'), null);
});

// ─── worktreeList.ts isSameOrInside ──────────────────────────────────────────

test('isSameOrInside respects Windows case/slashes and avoids prefix collisions', () => {
  assert.equal(isSameOrInside('C:\\Worktrees', 'c:/worktrees/agent-1', '\\'), true);
  assert.equal(isSameOrInside('C:\\Worktrees', 'C:\\Worktrees-Other\\agent-1', '\\'), false);
  assert.equal(isSameOrInside('/worktrees', '/worktrees/agent-1', '/'), true);
  assert.equal(isSameOrInside('/worktrees', '/Worktrees/agent-1', '/'), false);
});

// ─── pathAuth.ts least-privilege scopes & provenance ─────────────────────────

test('PathAuthorizer enforces 5 least-privilege scopes and denies blanket harnessHome', () =>
  withFixture(async (fx) => {
    const auth = new PathAuthorizer({
      harnessHome: () => fx.harnessHome,
      registeredRepos: () => [fx.projectA],
      userDataDir: () => fx.userData,
      agentCwds: () => [fx.projectA, fx.worktree1],
      worktreePaths: () => [fx.worktree1]
    });

    // Blanket harnessHome root itself must be denied
    assert.equal((await auth.authorizeFsRoot(fx.harnessHome, 'read')).ok, false);
    assert.equal((await auth.authorizeFsRoot(fx.harnessHome, 'write')).ok, false);

    // Container directories (projects/ and worktrees/) must NOT grant write/trash/git/reveal
    const projectsContainer = path.join(fx.harnessHome, 'projects');
    const worktreesContainer = path.join(fx.harnessHome, 'worktrees');
    for (const container of [projectsContainer, worktreesContainer]) {
      assert.equal((await auth.authorizeFsRoot(container, 'read')).ok, true);
      assert.equal((await auth.authorizeAbsPath(container, 'stat')).ok, true);
      assert.equal((await auth.authorizeFsRoot(container, 'write')).ok, false);
      assert.equal((await auth.authorizeFsRoot(container, 'trash')).ok, false);
      assert.equal((await auth.authorizeGitCwd(container, 'read')).ok, false);
      assert.equal((await auth.authorizeGitCwd(container, 'checkout')).ok, false);
      assert.equal((await auth.authorizeAbsPath(container, 'reveal')).ok, false);
      assert.equal((await auth.authorizeProjectRegistration(container)).ok, false);
    }

    // Unregistered sibling / prefix-collision repo must be denied
    assert.equal((await auth.authorizeFsRoot(fx.projectEvil, 'read')).ok, false);
    assert.equal((await auth.authorizeGitCwd(fx.projectEvil, 'read')).ok, false);

    // Projects scope: full fs + git + abs
    assert.equal((await auth.authorizeFsRoot(fx.projectA, 'read')).ok, true);
    assert.equal((await auth.authorizeFsRoot(fx.projectA, 'write')).ok, true);
    assert.equal((await auth.authorizeFsRoot(fx.projectA, 'trash')).ok, true);
    assert.equal((await auth.authorizeGitCwd(fx.projectA, 'read')).ok, true);
    assert.equal((await auth.authorizeGitCwd(fx.projectA, 'checkout')).ok, true);
    assert.equal((await auth.authorizeFsRoot(fx.hiveProject, 'write')).ok, true);

    // Worktrees scope: full fs + git + abs
    assert.equal((await auth.authorizeFsRoot(fx.worktree1, 'write')).ok, true);
    assert.equal((await auth.authorizeGitCwd(fx.worktree1, 'checkout')).ok, true);

    // Hive & Palace: read/stat/reveal ONLY; write/trash/git DENIED
    for (const dir of [fx.hiveDir, fx.palaceDir]) {
      assert.equal((await auth.authorizeFsRoot(dir, 'read')).ok, true);
      assert.equal((await auth.authorizeAbsPath(dir, 'stat')).ok, true);
      assert.equal((await auth.authorizeAbsPath(dir, 'reveal')).ok, true);
      assert.equal((await auth.authorizeFsRoot(dir, 'write')).ok, false);
      assert.equal((await auth.authorizeFsRoot(dir, 'trash')).ok, false);
      assert.equal((await auth.authorizeGitCwd(dir, 'read')).ok, false);
      assert.equal((await auth.authorizeGitCwd(dir, 'checkout')).ok, false);
    }

    // Internal config/secrets: DENIED for everything
    for (const internal of [fx.userData, fx.rosterJson, fx.rosterBackups]) {
      assert.equal((await auth.authorizeFsRoot(internal, 'read')).ok, false);
      assert.equal((await auth.authorizeFsRoot(internal, 'write')).ok, false);
      assert.equal((await auth.authorizeFsRoot(internal, 'trash')).ok, false);
      assert.equal((await auth.authorizeGitCwd(internal, 'read')).ok, false);
      assert.equal((await auth.authorizeAbsPath(internal, 'stat')).ok, false);
      assert.equal((await auth.authorizeAbsPath(internal, 'reveal')).ok, false);
    }

    // Parent of approved project and relative paths must be denied
    assert.equal((await auth.authorizeFsRoot(path.dirname(fx.projectA), 'read')).ok, false);
    assert.equal((await auth.authorizeFsRoot('relative/dir', 'read')).ok, false);
  }));

test('Internal-path precedence holds even when userData is nested inside an approved project or harnessHome is a symlink', (t) =>
  withFixture(async (fx) => {
    const nestedInternal = path.join(fx.projectA, '.internal-userdata');
    fs.mkdirSync(nestedInternal, { recursive: true });
    fs.writeFileSync(path.join(nestedInternal, 'secrets.json'), '{}');

    // Remove roster.json so it does not exist on disk yet
    fs.rmSync(fx.rosterJson, { force: true });

    const directAuth = new PathAuthorizer({
      harnessHome: () => fx.harnessHome,
      registeredRepos: () => [fx.projectA],
      userDataDir: () => nestedInternal,
      agentCwds: () => [],
      worktreePaths: () => []
    });

    assert.equal((await directAuth.authorizeFsRoot(nestedInternal, 'read')).ok, false);
    assert.equal((await directAuth.authorizeFsRoot(nestedInternal, 'write')).ok, false);
    assert.equal((await directAuth.authorizeAbsPath(nestedInternal, 'stat')).ok, false);
    assert.equal((await directAuth.authorizeAbsPath(path.join(fx.harnessHome, 'roster-backups'), 'stat')).ok, false);

    const linkType = process.platform === 'win32' ? 'junction' : 'dir';
    const linkedHome = path.join(fx.base, 'linked-harness');
    if (trySymlink(t, fx.harnessHome, linkedHome, linkType)) {
      const linkedAuth = new PathAuthorizer({
        harnessHome: () => linkedHome,
        registeredRepos: () => [fx.projectA],
        userDataDir: () => nestedInternal,
        agentCwds: () => [],
        worktreePaths: () => []
      });
      assert.equal((await linkedAuth.authorizeAbsPath(path.join(fx.harnessHome, 'roster-backups'), 'stat')).ok, false);
    }
  }));

test('Scope precedence: nested harnessHome inside a registered project keeps hive/palace read-only and containers restricted', () =>
  withFixture(async (fx) => {
    const nestedHome = path.join(fx.projectA, '.nested-harness');
    const nestedHive = path.join(nestedHome, 'hive');
    const nestedPalace = path.join(nestedHome, 'palace');
    const nestedProjects = path.join(nestedHome, 'projects');
    const nestedWorktrees = path.join(nestedHome, 'worktrees');
    const nestedWt1 = path.join(nestedWorktrees, 'wt-1');
    for (const d of [nestedHive, nestedPalace, nestedProjects, nestedWt1]) {
      fs.mkdirSync(d, { recursive: true });
    }

    const grants = new DialogGrantStore();
    const auth = new PathAuthorizer(
      {
        harnessHome: () => nestedHome,
        registeredRepos: () => [fx.projectA],
        userDataDir: () => fx.userData,
        agentCwds: () => [],
        worktreePaths: () => [nestedWt1]
      },
      grants
    );

    // Broader projectA must NOT grant write/trash/git to nested hive or palace
    for (const restricted of [nestedHive, nestedPalace]) {
      assert.equal((await auth.authorizeFsRoot(restricted, 'read')).ok, true);
      assert.equal((await auth.authorizeFsRoot(restricted, 'write')).ok, false);
      assert.equal((await auth.authorizeFsRoot(restricted, 'trash')).ok, false);
      assert.equal((await auth.authorizeGitCwd(restricted, 'read')).ok, false);
      assert.equal((await auth.authorizeGitCwd(restricted, 'checkout')).ok, false);
    }

    // Nested worktrees/ container must still deny trash so worktree removal cannot be bypassed
    assert.equal((await auth.authorizeFsRoot(nestedWorktrees, 'trash')).ok, false);
    assert.equal((await auth.authorizeFsRoot(nestedWorktrees, 'write')).ok, false);
    // Individual approved worktree inside it still works
    assert.equal((await auth.authorizeFsRoot(nestedWt1, 'write')).ok, true);

    // Equal-depth tie: dialog grant on projectA resolves conservatively to 'dialog'
    await grants.grant(fx.projectA, 5);
    assert.equal((await auth.authorizeFsRoot(fx.projectA, 'write', 5)).ok, false);
    assert.equal((await auth.authorizeAbsPath(fx.projectA, 'stat', 5)).ok, true);
  }));

test('Nested internal path protection: root + relative path to nested userData or hive is enforced for read, write, trash, rename, and stat', () =>
  withFixture(async (fx) => {
    const nestedInternal = path.join(fx.projectA, '.internal-userdata');
    const nestedSecret = path.join(nestedInternal, 'secrets.json');
    const wtInternal = path.join(fx.worktree1, '.wt-userdata');
    const wtSecret = path.join(wtInternal, 'key.json');
    const nestedHive = path.join(fx.projectA, '.nested-hive', 'hive');
    const nestedHiveFile = path.join(nestedHive, 'registry.json');
    const subDir = path.join(fx.projectA, 'sub');

    for (const d of [nestedInternal, wtInternal, nestedHive, subDir]) {
      fs.mkdirSync(d, { recursive: true });
    }
    fs.writeFileSync(nestedSecret, '{"token":"secret"}');
    fs.writeFileSync(wtSecret, '{"key":"secret"}');
    fs.writeFileSync(nestedHiveFile, '{}');
    fs.writeFileSync(path.join(fx.worktree1, 'work.txt'), 'ok');

    const auth = new PathAuthorizer({
      harnessHome: () => path.join(fx.projectA, '.nested-hive'),
      registeredRepos: () => [fx.projectA],
      userDataDir: () => nestedInternal,
      agentCwds: () => [],
      worktreePaths: () => [fx.worktree1]
    });

    // Legitimate project and worktree access is preserved
    assert.equal((await auth.authorizeFsRoot(fx.projectA, 'read')).ok, true);
    assert.equal((await auth.authorizeFsTarget(fx.projectA, 'file.txt', 'read')).ok, true);
    assert.equal((await auth.authorizeFsTarget(fx.projectA, 'file.txt', 'write')).ok, true);
    assert.equal((await auth.authorizeFsTarget(fx.projectA, 'file.txt', 'trash')).ok, true);
    assert.equal((await auth.authorizeFsTarget(fx.worktree1, 'work.txt', 'write')).ok, true);

    // Root + relative path to nested internal directory/files MUST be denied for read, write, trash
    for (const rel of [
      '.internal-userdata',
      '.internal-userdata/secrets.json',
      '.internal-userdata/new-secret.json',
      'sub/../.internal-userdata/secrets.json'
    ]) {
      assert.equal((await auth.authorizeFsTarget(fx.projectA, rel, 'read')).ok, false);
      assert.equal((await auth.authorizeFsTarget(fx.projectA, rel, 'write')).ok, false);
      assert.equal((await auth.authorizeFsTarget(fx.projectA, rel, 'trash')).ok, false);
    }

    // Rename into or out of nested internal directory MUST be denied
    assert.equal((await auth.authorizeFsRename(fx.projectA, 'file.txt', '.internal-userdata/moved.txt')).ok, false);
    assert.equal((await auth.authorizeFsRename(fx.projectA, '.internal-userdata/secrets.json', 'leaked.txt')).ok, false);

    // Absolute stat & reveal on nested internal file MUST be denied
    assert.equal((await auth.authorizeAbsPath(nestedSecret, 'stat')).ok, false);
    assert.equal((await auth.authorizeAbsPath(nestedSecret, 'reveal')).ok, false);

    // Nested hive inside projectA: read allowed, write & trash denied
    assert.equal((await auth.authorizeFsTarget(fx.projectA, '.nested-hive/hive/registry.json', 'read')).ok, true);
    assert.equal((await auth.authorizeFsTarget(fx.projectA, '.nested-hive/hive/registry.json', 'write')).ok, false);
    assert.equal((await auth.authorizeFsTarget(fx.projectA, '.nested-hive/hive/registry.json', 'trash')).ok, false);

    // Worktree root cannot trash itself
    assert.equal((await auth.authorizeFsTarget(fx.worktree1, '', 'trash')).ok, false);

    // Worktree-nested userData: legitimate worktree files remain accessible while
    // nested internal directory is denied for read, write, trash, and rename.
    const wtAuth = new PathAuthorizer({
      harnessHome: () => fx.harnessHome,
      registeredRepos: () => [fx.projectA],
      userDataDir: () => wtInternal,
      agentCwds: () => [],
      worktreePaths: () => [fx.worktree1]
    });
    assert.equal((await wtAuth.authorizeFsTarget(fx.worktree1, 'work.txt', 'read')).ok, true);
    assert.equal((await wtAuth.authorizeFsTarget(fx.worktree1, 'work.txt', 'write')).ok, true);
    for (const rel of ['.wt-userdata', '.wt-userdata/key.json', '.wt-userdata/new.json']) {
      assert.equal((await wtAuth.authorizeFsTarget(fx.worktree1, rel, 'read')).ok, false);
      assert.equal((await wtAuth.authorizeFsTarget(fx.worktree1, rel, 'write')).ok, false);
      assert.equal((await wtAuth.authorizeFsTarget(fx.worktree1, rel, 'trash')).ok, false);
    }
    assert.equal((await wtAuth.authorizeFsRename(fx.worktree1, 'work.txt', '.wt-userdata/moved.txt')).ok, false);
    assert.equal((await wtAuth.authorizeFsRename(fx.worktree1, '.wt-userdata/key.json', 'leaked.txt')).ok, false);
  }));

test('UNC dialog-grant policy: descendants of user-selected UNC folder allowed for agent CWD & statAbs, denied for fs/git/other windows', async () => {
  const uncCanonicalizer = async (p, opts = {}) => {
    if (isDeviceNamespacePath(p)) return null;
    if (!opts.allowUnc && isUncPath(p)) return null;
    return p.replace(/\//g, '\\');
  };

  const grants = new DialogGrantStore('win32', uncCanonicalizer);
  const auth = new PathAuthorizer(
    {
      harnessHome: () => null,
      registeredRepos: () => ['\\\\fileserver\\team\\registered-repo'],
      userDataDir: () => 'C:\\Users\\test\\AppData\\Roaming\\md',
      agentCwds: () => [],
      worktreePaths: () => [],
      platform: 'win32',
      canonicalize: uncCanonicalizer
    },
    grants
  );

  const pickedUnc = '\\\\fileserver\\share\\picked-proj';
  const pickedDescendant = '\\\\fileserver\\share\\picked-proj\\packages\\api';
  const siblingUnc = '\\\\fileserver\\share\\other-proj';

  // Before grant: unregistered UNC denied
  assert.equal((await auth.authorizeAgentCwd(pickedUnc, 1)).ok, false);
  assert.equal((await auth.authorizeAgentCwd(pickedDescendant, 1)).ok, false);

  await grants.grant(pickedUnc, 1);

  // Granted UNC root and its descendants are allowed for agent CWD & statAbs (same webContentsId)
  assert.equal((await auth.authorizeAgentCwd(pickedUnc, 1)).ok, true);
  assert.equal((await auth.authorizeAgentCwd(pickedDescendant, 1)).ok, true);
  assert.equal((await auth.authorizeAbsPath(pickedDescendant, 'stat', 1)).ok, true);

  // Sibling UNC, different webContentsId, device paths, and fs/git ops remain denied
  assert.equal((await auth.authorizeAgentCwd(siblingUnc, 1)).ok, false);
  assert.equal((await auth.authorizeAgentCwd(pickedDescendant, 2)).ok, false);
  assert.equal((await auth.authorizeAgentCwd('\\\\?\\C:\\Windows', 1)).ok, false);
  assert.equal((await auth.authorizeFsRoot(pickedDescendant, 'read', 1)).ok, false);
  assert.equal((await auth.authorizeGitCwd(pickedDescendant, 'read', 1)).ok, false);

  // Registered UNC project allows fs/git ops
  assert.equal((await auth.authorizeFsRoot('\\\\fileserver\\team\\registered-repo', 'read')).ok, true);
  assert.equal((await auth.authorizeGitCwd('\\\\fileserver\\team\\registered-repo', 'read')).ok, true);
});

test('DialogGrantStore requires valid webContentsId, expires grants after TTL, and revokes by webContentsId', async () => {
  const fx = makeFixtureTree();
  let now = 1_000_000;
  try {
    const grants = new DialogGrantStore(process.platform, undefined, () => now);
    // Invalid webContentsIds cannot grant
    assert.equal(await grants.grant(fx.pickedDir, 0), null);
    assert.equal(await grants.grant(fx.pickedDir, -5), null);
    assert.equal(await grants.grant(fx.pickedDir, Number.NaN), null);

    await grants.grant(fx.pickedDir, 10, 500);
    await grants.grant(fx.outsideDir, 20, 60_000);

    const realPicked = fs.realpathSync(fx.pickedDir);
    const realOutside = fs.realpathSync(fx.outsideDir);

    // Omitted or invalid webContentsId never exposes or authorizes grants
    assert.equal(grants.has(realPicked, undefined), false);
    assert.equal(grants.has(realPicked, 0), false);
    assert.deepEqual(grants.listCanonical(undefined), []);
    assert.deepEqual(grants.listCanonical(-1), []);

    assert.equal(grants.has(realPicked, 10), true);
    assert.equal(grants.has(realPicked, 20), false);
    assert.equal(grants.has(realOutside, 20), true);

    // Advance clock past TTL of grant 10 (500ms) -> expired
    now += 500;
    assert.equal(grants.has(realPicked, 10), false);
    assert.deepEqual(grants.listCanonical(10), []);
    assert.equal(grants.has(realOutside, 20), true);

    // Revocation for window 20
    grants.revokeForWebContents(20);
    assert.equal(grants.has(realOutside, 20), false);
  } finally {
    fs.rmSync(fx.base, { recursive: true, force: true });
  }
});

test('Trusted root provenance: dialog grants require mandatory valid webContentsId on all auth methods', () =>
  withFixture(async (fx) => {
    const grants = new DialogGrantStore();
    const auth = new PathAuthorizer(
      {
        harnessHome: () => fx.harnessHome,
        registeredRepos: () => [fx.projectA],
        userDataDir: () => fx.userData,
        agentCwds: () => [],
        worktreePaths: () => []
      },
      grants
    );

    // Arbitrary unregistered dir cannot be registered or spawned into without dialog grant
    assert.equal((await auth.authorizeProjectRegistration(fx.pickedDir, 1)).ok, false);
    assert.equal((await auth.authorizeAgentCwd(fx.pickedDir, 1)).ok, false);
    assert.equal((await auth.authorizeAbsPath(fx.pickedDir, 'stat', 1)).ok, false);

    // Grant from native dialog for webContentsId = 1
    await grants.grant(fx.pickedDir, 1);

    // Omitted or invalid webContentsId MUST deny access
    for (const badId of [undefined, 0, -1, Number.NaN]) {
      assert.equal((await auth.authorizeAbsPath(fx.pickedDir, 'stat', badId)).ok, false);
      assert.equal((await auth.authorizeProjectRegistration(fx.pickedDir, badId)).ok, false);
      assert.equal((await auth.authorizeAgentCwd(fx.pickedDir, badId)).ok, false);
    }

    // Wrong webContentsId = 2 MUST deny access
    assert.equal((await auth.authorizeAbsPath(fx.pickedDir, 'stat', 2)).ok, false);
    assert.equal((await auth.authorizeProjectRegistration(fx.pickedDir, 2)).ok, false);
    assert.equal((await auth.authorizeAgentCwd(fx.pickedDir, 2)).ok, false);

    // Correct webContentsId = 1: statAbs, project registration, agent cwd allowed
    assert.equal((await auth.authorizeAbsPath(fx.pickedDir, 'stat', 1)).ok, true);
    assert.equal((await auth.authorizeProjectRegistration(fx.pickedDir, 1)).ok, true);
    assert.equal((await auth.authorizeAgentCwd(fx.pickedDir, 1)).ok, true);

    // Still denied for fs read/write/trash/git/reveal until registered
    assert.equal((await auth.authorizeFsRoot(fx.pickedDir, 'read', 1)).ok, false);
    assert.equal((await auth.authorizeAbsPath(fx.pickedDir, 'reveal', 1)).ok, false);

    // Internal dir cannot be registered even with valid webContentsId
    assert.equal((await auth.authorizeProjectRegistration(fx.userData, 1)).ok, false);
  }));

test('validateIpcSender enforces window, mainFrame, and dev/packaged origins', () => {
  const pkgRendererDir = path.resolve(__dirname, '..', 'out', 'renderer');
  const pkgIndexUrl = pathToFileURL(path.join(pkgRendererDir, 'index.html')).href;
  const outsideFileUrl = pathToFileURL(path.resolve(path.parse(pkgRendererDir).root, 'etc', 'passwd')).href;
  const devOwn = { rendererUrl: 'http://localhost:5173', rendererDir: pkgRendererDir, ignoreCase: false };
  const pkgOwn = { rendererUrl: null, rendererDir: pkgRendererDir };

  assert.equal(
    validateIpcSender({ hasWindow: true, isDestroyed: false, isMainFrame: true, frameUrl: 'http://localhost:5173/', ownPages: devOwn }).ok,
    true
  );
  assert.equal(
    validateIpcSender({ hasWindow: true, isDestroyed: false, isMainFrame: false, frameUrl: 'http://localhost:5173/', ownPages: devOwn }).ok,
    false
  );
  assert.equal(
    validateIpcSender({ hasWindow: true, isDestroyed: false, isMainFrame: true, frameUrl: 'https://evil.example/', ownPages: devOwn }).ok,
    false
  );
  assert.equal(
    validateIpcSender({ hasWindow: true, isDestroyed: false, isMainFrame: true, frameUrl: pkgIndexUrl, ownPages: pkgOwn }).ok,
    true
  );
  assert.equal(
    validateIpcSender({ hasWindow: true, isDestroyed: false, isMainFrame: true, frameUrl: outsideFileUrl, ownPages: pkgOwn }).ok,
    false
  );
  assert.equal(
    validateIpcSender({ hasWindow: false, isDestroyed: false, isMainFrame: true, frameUrl: pkgIndexUrl, ownPages: pkgOwn }).ok,
    false
  );
});
