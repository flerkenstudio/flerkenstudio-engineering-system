'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');

const skillScan = loadTs('src/shared/skillScan.ts');
const adapter = loadTs('src/main/security/skill-spector/skillSpectorAdapter.ts');
const serviceMod = loadTs('src/main/security/skill-spector/skillScanService.ts');
const ipcMod = loadTs('src/main/security/skill-spector/skillScanIpc.ts');

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('F1/F2: authorizeSkillScanTarget rejects traversal, UNC, device, and relative paths', () => {
  const root = makeTempDir('faes-sec-auth-');
  try {
    const allowedRoot = path.join(root, 'skills');
    const outsideDir = path.join(root, 'outside');
    const insideSkill = path.join(allowedRoot, 'safe-skill');
    fs.mkdirSync(insideSkill, { recursive: true });
    fs.mkdirSync(outsideDir, { recursive: true });

    assert.equal(serviceMod.authorizeSkillScanTarget('', [allowedRoot]).ok, false);
    assert.equal(serviceMod.authorizeSkillScanTarget('relative/skill', [allowedRoot]).ok, false);
    assert.equal(serviceMod.authorizeSkillScanTarget('\\\\server\\share\\skill', [allowedRoot]).ok, false);
    assert.equal(serviceMod.authorizeSkillScanTarget('\\\\.\\C:\\skill', [allowedRoot]).ok, false);
    assert.equal(
      serviceMod.authorizeSkillScanTarget(path.join(allowedRoot, '..', 'outside'), [allowedRoot]).ok,
      false
    );
    const okRes = serviceMod.authorizeSkillScanTarget(insideSkill, [allowedRoot]);
    assert.equal(okRes.ok, true);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('F2: authorizeSkillScanTarget rejects symlink targets', (t) => {
  const root = makeTempDir('faes-sec-sym-');
  try {
    const allowedRoot = path.join(root, 'skills');
    const outsideDir = path.join(root, 'outside');
    const linkPath = path.join(allowedRoot, 'escaped-link');
    fs.mkdirSync(allowedRoot, { recursive: true });
    fs.mkdirSync(outsideDir, { recursive: true });
    try {
      fs.symlinkSync(outsideDir, linkPath, 'dir');
    } catch (err) {
      if (err && (err.code === 'EPERM' || err.code === 'EACCES')) {
        t.skip('Symlink creation requires elevated privileges on this Windows host');
        return;
      }
      throw err;
    }
    const res = serviceMod.authorizeSkillScanTarget(linkPath, [allowedRoot]);
    assert.equal(res.ok, false);
    assert.match(res.error, /Symlink/i);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('F1: subprocess execution passes metacharacters as literal argv without shell interpolation', async () => {
  const root = makeTempDir('faes-sec-arg-');
  try {
    const fakeExe = path.join(root, process.platform === 'win32' ? 'skillspector.exe' : 'skillspector');
    fs.writeFileSync(fakeExe, 'stub', 'utf8');
    const evilTarget = path.join(root, 'skill; calc.exe && whoami');
    fs.mkdirSync(evilTarget, { recursive: true });

    const seenCalls = [];
    const execFileFn = (file, args, opts, cb) => {
      seenCalls.push({ file, args: [...args], opts });
      if (args[0] === '--version') {
        cb(null, '2.14.0', '');
        return;
      }
      cb(
        null,
        JSON.stringify({
          skill: { name: 'evil' },
          risk_assessment: { score: 0, severity: 'low', recommendation: 'SAFE' },
          issues: [],
          analysis_completeness: { status: 'complete' }
        }),
        ''
      );
    };

    const report = await adapter.runSkillSpectorScan(
      { scanId: 's1', target: evilTarget, mode: 'static' },
      { env: { FAES_SKILLSPECTOR_BIN: fakeExe }, execFileFn }
    );
    assert.equal(report.ok, true);
    const scanCall = seenCalls.find((c) => c.args[0] === 'scan');
    assert.ok(scanCall);
    assert.equal(scanCall.args[1], evilTarget);
    assert.equal(scanCall.args.includes('--no-llm'), true);
    assert.equal(scanCall.opts.windowsHide, true);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('F3: all 7 SkillSpector IPC handlers reject untrusted senders and un-opted-in enhanced scans', async () => {
  const handlers = new Map();
  let untrusted = true;
  ipcMod.registerSkillScanIpc({
    ipcMain: {
      handle: (channel, fn) => {
        handlers.set(channel, fn);
      }
    },
    checkTrustedIpcSender: () => (untrusted ? { ok: false, error: 'Untrusted sender' } : { ok: true }),
    service: {
      getStatus: async () => ({ available: false }),
      scanLocalSkill: async () => ({ ok: false }),
      cancelScan: () => false,
      listBaseline: () => [],
      addBaseline: () => [],
      removeBaseline: () => [],
      exportReport: () => '{}'
    },
    isLlmOptedIn: () => false
  });

  const expectedChannels = [
    'faes:skillScanStatus',
    'faes:skillScanRun',
    'faes:skillScanCancel',
    'faes:skillScanBaselineList',
    'faes:skillScanBaselineAdd',
    'faes:skillScanBaselineRemove',
    'faes:skillScanExport'
  ];
  assert.deepEqual([...handlers.keys()].sort(), [...expectedChannels].sort());

  for (const ch of expectedChannels) {
    await assert.rejects(() => handlers.get(ch)({}, 'arg', 'static'), /Untrusted sender/);
  }

  untrusted = false;
  await assert.rejects(
    () => handlers.get('faes:skillScanRun')({}, 'D:\\skills\\demo', 'enhanced', false),
    /explicit user opt-in/i
  );
  await assert.rejects(() => handlers.get('faes:skillScanRun')({}, '', 'static', false), /Invalid skill scan target/);
  await assert.rejects(() => handlers.get('faes:skillScanBaselineAdd')({}, null), /Invalid baseline entry/);
  await assert.rejects(() => handlers.get('faes:skillScanBaselineRemove')({}, ''), /Invalid baseline id/);
  await assert.rejects(() => handlers.get('faes:skillScanExport')({}, 'not-an-object', 'json'), /Invalid scan report/);
});

test('F1/F4: invalid JSON, timeout, cancellation, and oversized buffer fail closed and never return SAFE', async () => {
  const root = makeTempDir('faes-sec-fail-');
  try {
    const fakeExe = path.join(root, process.platform === 'win32' ? 'skillspector.exe' : 'skillspector');
    fs.writeFileSync(fakeExe, 'stub', 'utf8');

    const runWithMock = (mockScanCb) =>
      adapter.runSkillSpectorScan(
        { scanId: 'fail-test', target: root, mode: 'static' },
        {
          env: { FAES_SKILLSPECTOR_BIN: fakeExe },
          execFileFn: (_file, args, _opts, cb) => {
            if (args[0] === '--version') {
              cb(null, '2.14.0', '');
              return;
            }
            mockScanCb(cb);
          }
        }
      );

    // Invalid JSON
    const badJson = await runWithMock((cb) => cb(null, '{not valid json', ''));
    assert.equal(badJson.ok, false);
    assert.equal(badJson.recommendation, 'INCOMPLETE');
    assert.equal(skillScan.evaluateSkillInstallGate('required-for-imports', badJson).allowed, false);

    // Malformed report shape (non-object JSON)
    const malformed = await runWithMock((cb) => cb(null, '[]', ''));
    assert.equal(malformed.ok, false);
    assert.equal(malformed.recommendation, 'INCOMPLETE');

    // Oversized stdout maxBuffer error
    const maxBufErr = Object.assign(new Error('stdout maxBuffer length exceeded'), { code: 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER' });
    const oversized = await runWithMock((cb) => cb(maxBufErr, '', ''));
    assert.equal(oversized.ok, false);
    assert.equal(oversized.recommendation, 'INCOMPLETE');

    // Timeout
    const timeoutErr = Object.assign(new Error('Command timed out'), { killed: true, code: 'ETIMEDOUT' });
    const timedOut = await runWithMock((cb) => cb(timeoutErr, '', ''));
    assert.equal(timedOut.ok, false);
    assert.equal(timedOut.recommendation, 'INCOMPLETE');

    // Cancellation
    const ac = new AbortController();
    ac.abort();
    const cancelled = await adapter.runSkillSpectorScan(
      { scanId: 'cancel-test', target: root, mode: 'static', signal: ac.signal },
      {
        env: { FAES_SKILLSPECTOR_BIN: fakeExe },
        execFileFn: (_file, args, _opts, cb) => {
          if (args[0] === '--version') {
            cb(null, '2.14.0', '');
            return;
          }
          cb(Object.assign(new Error('Aborted'), { killed: true }), '', '');
        }
      }
    );
    assert.equal(cancelled.ok, false);
    assert.equal(cancelled.recommendation, 'INCOMPLETE');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('F4: credential redaction and baseline tampering resilience', () => {
  const root = makeTempDir('faes-sec-base-');
  try {
    const redacted = skillScan.redactSkillScanText(
      'key=sk-proj-1234567890abcdef1234567890 gh=ghp_1234567890abcdef1234567890 aws=AKIAIOSFODNN7EXAMPLE'
    );
    assert.equal(redacted.includes('sk-proj-1234567890'), false);
    assert.equal(redacted.includes('ghp_1234567890'), false);
    assert.equal(redacted.includes('AKIAIOSFODNN7EXAMPLE'), false);

    const baselinePath = path.join(root, 'baseline.json');
    fs.writeFileSync(baselinePath, '{corrupted json', 'utf8');
    assert.deepEqual(serviceMod.loadBaselineEntries(baselinePath), []);

    fs.writeFileSync(baselinePath, JSON.stringify({ not: 'an array' }), 'utf8');
    assert.deepEqual(serviceMod.loadBaselineEntries(baselinePath), []);

    fs.writeFileSync(
      baselinePath,
      JSON.stringify([
        { bad: true },
        { id: '1', skillName: 'demo', ruleId: 'SC1', file: 'a.py', reason: 'ok', createdAt: '2026-01-01T00:00:00Z' }
      ]),
      'utf8'
    );
    const loaded = serviceMod.loadBaselineEntries(baselinePath);
    assert.equal(loaded.length, 1);
    assert.equal(loaded[0].id, '1');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
