const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');

const tutorial = loadTs('src/shared/onboardingTutorial.ts');

test('defines all 6 onboarding steps and 8 contextual tips', () => {
  assert.equal(tutorial.TUTORIAL_STEP_COUNT, 6);
  assert.equal(tutorial.TUTORIAL_STEPS.length, 6);
  assert.deepEqual(
    tutorial.TUTORIAL_STEPS.map((s) => s.id),
    [
      'welcome',
      'provider',
      'create-agent',
      'instruct-tasks',
      'monitor',
      'skills-settings-security'
    ]
  );

  for (const step of tutorial.TUTORIAL_STEPS) {
    assert.ok(step.defaultTitle && step.defaultTitle.length > 0);
    assert.ok(step.defaultSummary && step.defaultSummary.length > 0);
    assert.ok(Array.isArray(step.bullets) && step.bullets.length >= 2);
  }

  assert.deepEqual(Object.keys(tutorial.CONTEXTUAL_TIPS).sort(), [
    'add-agent',
    'cli-provider',
    'git',
    'message-agent',
    'settings',
    'skills',
    'task-queue',
    'terminal'
  ]);
});

test('normalizeOnboardingTutorialState handles missing and corrupt values safely', () => {
  const fromNull = tutorial.normalizeOnboardingTutorialState(null);
  assert.equal(fromNull.status, 'pending');
  assert.equal(fromNull.dontShowAgain, false);
  assert.equal(fromNull.lastStep, 0);
  assert.deepEqual(fromNull.dismissedTips, []);

  const fromGarbage = tutorial.normalizeOnboardingTutorialState({
    status: 'invalid-status',
    dontShowAgain: 'yes',
    lastStep: 999,
    dismissedTips: ['terminal', 'not-a-tip', 'terminal', 42, 'git'],
    updatedAt: -5
  });
  assert.equal(fromGarbage.status, 'pending');
  assert.equal(fromGarbage.dontShowAgain, false);
  assert.equal(fromGarbage.lastStep, 5);
  assert.deepEqual(fromGarbage.dismissedTips, ['terminal', 'git']);
  assert.equal(fromGarbage.updatedAt, undefined);

  const fromNaN = tutorial.normalizeOnboardingTutorialState({ lastStep: Number.NaN });
  assert.equal(fromNaN.lastStep, 0);
});

test('shouldAutoShowTutorial, Next/Back, Skip from every step, Finish, and Replay', () => {
  // First launch
  assert.equal(tutorial.shouldAutoShowTutorial(undefined), true);

  // Next and Back navigation
  let state = tutorial.DEFAULT_ONBOARDING_TUTORIAL_STATE;
  state = tutorial.applyTutorialAction(state, { type: 'next' }, 100);
  assert.equal(state.lastStep, 1);
  state = tutorial.applyTutorialAction(state, { type: 'next' }, 101);
  assert.equal(state.lastStep, 2);
  state = tutorial.applyTutorialAction(state, { type: 'back' }, 102);
  assert.equal(state.lastStep, 1);
  state = tutorial.applyTutorialAction(state, { type: 'back' }, 103);
  state = tutorial.applyTutorialAction(state, { type: 'back' }, 104);
  assert.equal(state.lastStep, 0);

  // Skip from every step (0..5)
  for (let step = 0; step < 6; step++) {
    const atStep = tutorial.applyTutorialAction(undefined, { type: 'goTo', step }, 200);
    assert.equal(atStep.lastStep, step);
    const skipped = tutorial.applyTutorialAction(atStep, { type: 'skip' }, 201);
    assert.equal(skipped.status, 'skipped');
    assert.equal(skipped.dontShowAgain, true);
    assert.equal(tutorial.shouldAutoShowTutorial(skipped), false);
  }

  // Finish
  const finished = tutorial.applyTutorialAction(state, { type: 'finish' }, 300);
  assert.equal(finished.status, 'completed');
  assert.equal(finished.dontShowAgain, true);
  assert.equal(finished.lastStep, 5);
  assert.equal(tutorial.shouldAutoShowTutorial(finished), false);

  // Replay resets step to 0 without losing dismissedTips
  const withTip = tutorial.applyTutorialAction(finished, { type: 'dismissTip', tipId: 'git' }, 301);
  const replayed = tutorial.applyTutorialAction(withTip, { type: 'replay' }, 302);
  assert.equal(replayed.lastStep, 0);
  assert.deepEqual(replayed.dismissedTips, ['git']);
});

test('contextual tips dismiss once and reset cleanly', () => {
  let state = tutorial.DEFAULT_ONBOARDING_TUTORIAL_STATE;
  assert.equal(tutorial.isContextualTipDismissed(state, 'add-agent'), false);

  state = tutorial.applyTutorialAction(state, { type: 'dismissTip', tipId: 'add-agent' }, 400);
  state = tutorial.applyTutorialAction(state, { type: 'dismissTip', tipId: 'add-agent' }, 401);
  assert.equal(tutorial.isContextualTipDismissed(state, 'add-agent'), true);
  assert.equal(state.dismissedTips.length, 1);

  state = tutorial.applyTutorialAction(state, { type: 'resetTips' }, 402);
  assert.equal(tutorial.isContextualTipDismissed(state, 'add-agent'), false);
});

test('persists onboardingTutorial safely in isolated userData config without touching production data', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'flerken-tutorial-test-'));
  const prevUserData = process.env.CTH_USER_DATA;
  process.env.CTH_USER_DATA = tmpDir;
  try {
    const { setOfficePaths } = loadTs('src/core/paths.ts');
    setOfficePaths({ userData: () => tmpDir });
    const cfgMod = loadTs('src/main/config.ts');

    // Fresh config has no tutorial completion -> auto-show is true
    const initial = cfgMod.readConfig();
    assert.equal(tutorial.shouldAutoShowTutorial(initial.onboardingTutorial), true);

    // Save completed state + dismissed tip
    const completed = tutorial.applyTutorialAction(initial.onboardingTutorial, { type: 'finish' }, 500);
    const withTip = tutorial.applyTutorialAction(completed, { type: 'dismissTip', tipId: 'terminal' }, 501);
    cfgMod.writeConfig({ onboardingTutorial: withTip });

    // Re-read simulates app restart
    const reloaded = cfgMod.readConfig();
    assert.equal(reloaded.onboardingTutorial.status, 'completed');
    assert.equal(reloaded.onboardingTutorial.dontShowAgain, true);
    assert.deepEqual(reloaded.onboardingTutorial.dismissedTips, ['terminal']);
    assert.equal(tutorial.shouldAutoShowTutorial(reloaded.onboardingTutorial), false);

    // Corrupt file on disk is normalized safely without throwing
    const cfgPath = path.join(tmpDir, 'config.json');
    const rawJson = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    rawJson.onboardingTutorial = { status: 'corrupt', lastStep: -42, dismissedTips: ['bad'] };
    fs.writeFileSync(cfgPath, JSON.stringify(rawJson, null, 2), 'utf8');

    const recovered = cfgMod.readConfig();
    assert.equal(recovered.onboardingTutorial.status, 'pending');
    assert.equal(recovered.onboardingTutorial.lastStep, 0);
    assert.deepEqual(recovered.onboardingTutorial.dismissedTips, []);
  } finally {
    if (prevUserData === undefined) delete process.env.CTH_USER_DATA;
    else process.env.CTH_USER_DATA = prevUserData;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('preserves appId and package name constraints', () => {
  const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../package.json'), 'utf8'));
  assert.equal(pkg.name, 'munder-difflin');
  const builderYml = fs.readFileSync(path.resolve(__dirname, '../electron-builder.yml'), 'utf8');
  assert.match(builderYml, /^appId:\s*in\.munderdiffl\.app\s*$/m);
});
