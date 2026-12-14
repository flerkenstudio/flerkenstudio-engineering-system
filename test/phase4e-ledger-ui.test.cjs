'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');

const {
  normalizeVerifyLedgerResult,
  runVerifyLedgerAction
} = loadTs('src/renderer/src/components/git/verifyLedgerState.ts');

const REPO_ROOT = path.resolve(__dirname, '..');

test('runVerifyLedgerAction passes only authorized cwd, prevents duplicate running calls, and handles IPC failure', async () => {
  // 1. Running state prevents duplicate requests
  let called = 0;
  const dup = await runVerifyLedgerAction({
    cwd: 'C:\\repo',
    isRunning: true,
    invokeVerify: async () => {
      called++;
      return { ok: true, status: 'passed' };
    }
  });
  assert.equal(dup, null);
  assert.equal(called, 0);

  // 2. Empty/invalid cwd fails as unauthorized without invoking IPC
  const emptyCwd = await runVerifyLedgerAction({
    cwd: '   ',
    isRunning: false,
    invokeVerify: async () => {
      called++;
      return { ok: true, status: 'passed' };
    }
  });
  assert.equal(emptyCwd.status, 'unauthorized');
  assert.equal(emptyCwd.messageKey, 'gitTab.ledger.noRepoContext');
  assert.equal(called, 0);

  // 3. Valid cwd passes only repoPath to invokeVerify and normalizes passed state
  let receivedArg = null;
  let argCount = 0;
  const passed = await runVerifyLedgerAction({
    cwd: 'C:\\authorized\\repo',
    isRunning: false,
    invokeVerify: async (...args) => {
      receivedArg = args[0];
      argCount = args.length;
      return {
        ok: true,
        status: 'passed',
        summary: 'Checked 2 ledger row(s); 0 error(s).',
        lines: ['OK REQ-001: fingerprint matches']
      };
    }
  });
  assert.equal(argCount, 1);
  assert.equal(receivedArg, 'C:\\authorized\\repo');
  assert.equal(passed.status, 'passed');
  assert.equal(passed.summary, 'Checked 2 ledger row(s); 0 error(s).');
  assert.deepEqual(passed.lines, ['OK REQ-001: fingerprint matches']);

  // 4. IPC rejection never produces false success
  const ipcErr = await runVerifyLedgerAction({
    cwd: 'C:\\authorized\\repo',
    isRunning: false,
    invokeVerify: async () => {
      throw new Error('ipc disconnected');
    }
  });
  assert.equal(ipcErr.status, 'error');
  assert.equal(ipcErr.messageKey, 'gitTab.ledger.ipcFailed');
});

test('normalizeVerifyLedgerResult handles all result states and rejects unexpected responses safely', () => {
  // Passed, failed, error, missing-ledger, python-unavailable, unauthorized, disabled, timeout
  for (const status of [
    'failed',
    'error',
    'missing-ledger',
    'python-unavailable',
    'unauthorized',
    'disabled',
    'timeout'
  ]) {
    const res = normalizeVerifyLedgerResult({ ok: false, status, error: `msg-${status}` });
    assert.equal(res.status, status);
    assert.equal(res.detail, `msg-${status}`);
  }

  // Unexpected/malformed responses fail closed
  for (const bad of [
    null,
    undefined,
    'passed',
    {},
    { ok: true, status: 'unknown-status' },
    { ok: false, status: 'passed' }
  ]) {
    const res = normalizeVerifyLedgerResult(bad);
    assert.equal(res.status, 'error');
    assert.equal(res.messageKey, 'gitTab.ledger.unexpectedResponse');
  }

  // Bounds diagnostic lines to prevent huge output rendering
  const manyLines = Array.from({ length: 25 }, (_, i) => `OK row-${i}`);
  const bounded = normalizeVerifyLedgerResult({ ok: true, status: 'passed', lines: manyLines });
  assert.equal(bounded.lines.length, 10);
});

test('GitTab gates Verify Ledger on faesVerificationLedger === true, never auto-runs on refresh, and uses en.json keys', () => {
  const gitTabSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'renderer', 'src', 'components', 'GitTab.tsx'), 'utf8');

  // Opt-in gating & visibility
  assert.ok(gitTabSrc.includes('cfg?.faesVerificationLedger === true'));
  assert.ok(gitTabSrc.includes('{ledgerEnabled && ('));
  assert.ok(gitTabSrc.includes('{ledgerEnabled && ledgerResult && ('));

  // Explicit user click only (not in refresh or polling interval)
  assert.ok(gitTabSrc.includes('window.cth.verifyFaesLedger(repoPath)'));
  assert.ok(gitTabSrc.includes('setInterval(refresh, 4000)'));
  const refreshBody = gitTabSrc.slice(gitTabSrc.indexOf('const refresh = async'), gitTabSrc.indexOf('useEffect(() => {'));
  assert.equal(refreshBody.includes('verifyFaesLedger'), false);
  assert.equal(refreshBody.includes('handleVerifyLedger'), false);

  // Preserves existing GitTab functionality
  assert.ok(gitTabSrc.includes('window.cth.gitIsRepo(cwd)'));
  assert.ok(gitTabSrc.includes('window.cth.gitStatus(cwd)'));
  assert.ok(gitTabSrc.includes('<CommitGraph'));

  // en.json has all required gitTab.ledger keys
  const en = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'src', 'renderer', 'src', 'i18n', 'locales', 'en.json'), 'utf8'));
  for (const k of ['verifyButton', 'verifyTitle', 'running', 'noRepoContext', 'ipcFailed', 'unexpectedResponse']) {
    assert.ok(typeof en.gitTab?.ledger?.[k] === 'string' && en.gitTab.ledger[k].length > 0, `missing gitTab.ledger.${k}`);
  }
  for (const s of ['passed', 'failed', 'error', 'missing-ledger', 'python-unavailable', 'unauthorized', 'disabled', 'timeout']) {
    assert.ok(typeof en.gitTab?.ledger?.status?.[s] === 'string' && en.gitTab.ledger.status[s].length > 0, `missing gitTab.ledger.status.${s}`);
  }
});
