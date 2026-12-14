'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');

const { isSameOrInsideCanonical } = loadTs('src/core/canonicalPath.ts');
const { PathAuthorizer } = loadTs('src/main/pathAuth.ts');
const {
  verifyOpenedHandle,
  listDir,
  readFileText,
  readFileBinary,
  writeFileText,
  searchInRoot,
  renameIn
} = loadTs('src/main/fs.ts');

function makeTree() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'faes-phase3-'));
  const root = path.join(base, 'workspace');
  const outside = path.join(base, 'outside');
  const userData = path.join(root, '.internal-userdata');
  fs.mkdirSync(path.join(root, 'sub'), { recursive: true });
  fs.mkdirSync(path.join(outside, 'secret-dir'), { recursive: true });
  fs.mkdirSync(userData, { recursive: true });

  fs.writeFileSync(path.join(root, 'keep.txt'), 'original-content\n');
  fs.writeFileSync(path.join(root, 'sub', 'item.txt'), 'find-me-here\n');
  fs.writeFileSync(path.join(root, 'bin.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01]));
  fs.writeFileSync(path.join(outside, 'ext.txt'), 'external-do-not-touch\n');
  fs.writeFileSync(path.join(outside, 'secret-dir', 'leak.txt'), 'find-me-here\n');
  fs.writeFileSync(path.join(userData, 'secrets.json'), '{"hit":"find-me-here"}\n');

  return { base, root, outside, userData };
}

function withTree(fn) {
  const fx = makeTree();
  return Promise.resolve(fn(fx)).finally(() => fs.rmSync(fx.base, { recursive: true, force: true }));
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

// ─── Phase 3A: handle verification & safe write ordering ─────────────────────

test('verifyOpenedHandle rejects directories, inode mismatches, and symlinks, while accepting valid files', (t) =>
  withTree(async (fx) => {
    const file = path.join(fx.root, 'keep.txt');
    const realFile = fs.realpathSync(file);
    const fh = await fsp.open(realFile, 'r');
    try {
      const st = await verifyOpenedHandle(realFile, fh);
      assert.equal(st.isFile(), true);

      // Mismatched inode/device simulated via FileHandle stat wrapper
      const fakeHandle = {
        stat: async () => ({
          isFile: () => true,
          dev: st.dev + 1,
          ino: st.ino + 1
        })
      };
      await assert.rejects(() => verifyOpenedHandle(realFile, fakeHandle), /mismatch/);

      // Directory handle rejected
      const dirHandle = {
        stat: async () => ({ isFile: () => false, dev: st.dev, ino: st.ino })
      };
      await assert.rejects(() => verifyOpenedHandle(realFile, dirHandle), /not a regular file/);
    } finally {
      await fh.close();
    }

    // Symlink at abs rejected
    const sym = path.join(fx.root, 'sym.txt');
    if (trySymlink(t, path.join(fx.outside, 'ext.txt'), sym, 'file')) {
      const sfh = await fsp.open(sym, 'r');
      try {
        await assert.rejects(() => verifyOpenedHandle(sym, sfh), /symlink|reparse/);
      } finally {
        await sfh.close();
      }
    }
  }));

test('writeFileText preserves external/existing files on symlink or validation failure and supports normal read/write', (t) =>
  withTree(async (fx) => {
    const ext = path.join(fx.outside, 'ext.txt');
    const before = fs.readFileSync(ext, 'utf8');

    const esc = path.join(fx.root, 'esc.txt');
    if (trySymlink(t, ext, esc, 'file')) {
      const wRes = await writeFileText(fx.root, 'esc.txt', 'clobbered\n');
      assert.equal(wRes.ok, false);
      assert.equal(fs.readFileSync(ext, 'utf8'), before);
    }

    // Normal write & read
    const okWrite = await writeFileText(fx.root, 'keep.txt', 'updated\n');
    assert.equal(okWrite.ok, true);
    const okRead = await readFileText(fx.root, 'keep.txt');
    assert.equal(okRead.ok, true);
    assert.equal(okRead.content, 'updated\n');

    const okBin = await readFileBinary(fx.root, 'bin.png');
    assert.equal(okBin.ok, true);
    assert.equal(okBin.size, 6);
  }));

// ─── Phase 3B: listDir lstat & junction/symlink containment ──────────────────

test('listDir does not follow external junctions/symlinks and allows in-workspace links', (t) =>
  withTree(async (fx) => {
    // Verify normal directory listing works unconditionally
    const baseListed = await listDir(fx.root, '');
    assert.equal(baseListed.ok, true);
    assert.ok(baseListed.entries.some((e) => e.name === 'keep.txt'));

    const linkType = process.platform === 'win32' ? 'junction' : 'dir';
    if (trySymlink(t, path.join(fx.outside, 'secret-dir'), path.join(fx.root, 'ext-link'), linkType)) {
      const listed = await listDir(fx.root, '');
      assert.equal(listed.ok, true);
      const extEntry = listed.entries.find((e) => e.name === 'ext-link');
      assert.ok(extEntry);
      assert.equal(extEntry.isDir, false);
      assert.equal(extEntry.size, 0);
    }

    if (trySymlink(t, path.join(fx.root, 'sub'), path.join(fx.root, 'in-link'), linkType)) {
      const listed = await listDir(fx.root, '');
      assert.equal(listed.ok, true);
      const inEntry = listed.entries.find((e) => e.name === 'in-link');
      assert.ok(inEntry);
      assert.equal(inEntry.isDir, true);
    }
  }));

// ─── Phase 3C: renameIn, trash, and searchInRoot ─────────────────────────────

test('renameIn rejects dangling symlink destinations, symlink sources, and protected paths while allowing normal renames', (t) =>
  withTree(async (fx) => {
    // Normal rename
    const ok = await renameIn(fx.root, 'keep.txt', 'renamed.txt');
    assert.equal(ok.ok, true);
    assert.equal(fs.existsSync(path.join(fx.root, 'renamed.txt')), true);

    // Dangling symlink destination must NOT be clobbered
    const dangling = path.join(fx.root, 'dangling-dest.txt');
    if (trySymlink(t, path.join(fx.outside, 'would-create.txt'), dangling, 'file')) {
      const res = await renameIn(fx.root, 'renamed.txt', 'dangling-dest.txt');
      assert.equal(res.ok, false);
      assert.equal(fs.existsSync(path.join(fx.outside, 'would-create.txt')), false);
    }

    // Protected nested internal rename & trash blocked by PathAuthorizer
    const auth = new PathAuthorizer({
      harnessHome: () => null,
      registeredRepos: () => [fx.root],
      userDataDir: () => fx.userData,
      agentCwds: () => [],
      worktreePaths: () => []
    });
    assert.equal((await auth.authorizeFsRename(fx.root, 'renamed.txt', '.internal-userdata/moved.txt')).ok, false);
    assert.equal((await auth.authorizeFsRename(fx.root, '.internal-userdata/secrets.json', 'out.txt')).ok, false);
    assert.equal((await auth.authorizeFsTarget(fx.root, '', 'trash')).ok, false);
    assert.equal((await auth.authorizeFsTarget(fx.root, '.internal-userdata/secrets.json', 'trash')).ok, false);
  }));

test('searchInRoot skips symlinks/junctions and canonical internal directories', (t) =>
  withTree(async (fx) => {
    const realInternal = fs.realpathSync(fx.userData);
    const baseRes = await searchInRoot(fx.root, 'find-me-here', {
      skipDir: (abs) => isSameOrInsideCanonical(realInternal, abs)
    });
    assert.equal(baseRes.ok, true);
    assert.equal(baseRes.hits.length, 1);
    assert.equal(baseRes.hits[0].rel, 'sub/item.txt');

    const linkType = process.platform === 'win32' ? 'junction' : 'dir';
    if (trySymlink(t, path.join(fx.outside, 'secret-dir'), path.join(fx.root, 'ext-search-link'), linkType)) {
      const res = await searchInRoot(fx.root, 'find-me-here', {
        skipDir: (abs) => isSameOrInsideCanonical(realInternal, abs)
      });
      assert.equal(res.ok, true);
      assert.equal(res.hits.length, 1);
      assert.equal(res.hits[0].rel, 'sub/item.txt');
    }
  }));
