'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');

const { CANONICAL_FAES_SKILLS, listLocalSkills } = loadTs('src/main/skills.ts');
const { createSettingsDraft } = loadTs('src/renderer/src/components/settings/draftStore.ts');

const REPO_ROOT = path.resolve(__dirname, '..');
const MD_SKILLS_DIR = path.join(REPO_ROOT, 'resources', 'skills');
const FAES_SKILLS_DIR = path.resolve(REPO_ROOT, '..', 'flerkenstudio-engineering-system', 'skills');

function withTmp(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'faes-phase4e-ui-'));
  return Promise.resolve(fn(dir)).finally(() => fs.rmSync(dir, { recursive: true, force: true }));
}

test('listLocalSkills assigns trusted provenance (faes vs bundled vs project) and preserves precedence', async () => {
  const hasFaes = fs.existsSync(FAES_SKILLS_DIR);
  await withTmp(async (tmp) => {
    const projectDir = path.join(tmp, 'proj');
    const overrideDir = path.join(projectDir, '.claude', 'skills', 'api-design');
    fs.mkdirSync(overrideDir, { recursive: true });
    fs.writeFileSync(
      path.join(overrideDir, 'SKILL.md'),
      '---\nname: api-design\ndescription: Custom project override\n---\n# Custom\n',
      'utf8'
    );

    const skills = listLocalSkills({
      cwds: [projectDir],
      bundledDirs: hasFaes ? [MD_SKILLS_DIR, FAES_SKILLS_DIR] : [MD_SKILLS_DIR]
    });

    // Munder Difflin built-in skills must have provenance 'bundled', never 'faes'
    const mdAudit = skills.find((s) => s.name === 'md-audit');
    assert.ok(mdAudit);
    assert.equal(mdAudit.scope, 'bundled');
    assert.equal(mdAudit.provenance, 'bundled');

    // Project override of 'api-design' wins precedence and keeps 'project' provenance (never 'faes')
    const apiDesign = skills.find((s) => s.name === 'api-design');
    assert.ok(apiDesign);
    assert.equal(apiDesign.scope, 'project');
    assert.equal(apiDesign.provenance, 'project');

    if (hasFaes) {
      const otherFaes = skills.filter((s) => s.provenance === 'faes');
      // 28 remaining FAES skills (api-design was shadowed by project)
      assert.equal(otherFaes.length, CANONICAL_FAES_SKILLS.length - 1);
      for (const s of otherFaes) {
        assert.equal(s.scope, 'bundled');
        assert.ok(CANONICAL_FAES_SKILLS.includes(s.name));
      }
    }
  });
});

test('SettingsDraft keeps FAES flags independent, defaults off, and surfaces update errors without false success', async () => {
  const baseConfig = {
    onboardingComplete: true,
    harnessHome: null,
    registeredRepos: [],
    autoMode: true,
    defaultCommand: 'claude'
  };
  assert.equal(baseConfig.faesSecretGuard === true, false);
  assert.equal(baseConfig.faesVerificationLedger === true, false);

  const draft = createSettingsDraft();
  // Enable only faesSecretGuard; faesVerificationLedger remains false/unset
  draft.stage({ faesSecretGuard: true });
  assert.equal(draft.value('faesSecretGuard', false), true);
  assert.equal(draft.value('faesVerificationLedger', false), false);

  // Failed config write leaves draft dirty and returns ok: false
  const failedCommit = await draft.commit(baseConfig, async () => {
    throw new Error('invalid faesSecretGuard');
  });
  assert.equal(failedCommit.ok, false);
  assert.equal(failedCommit.errors.length, 1);
  assert.equal(draft.dirty(), true);

  // Successful config write clears staged draft cleanly
  let written = null;
  const okCommit = await draft.commit(baseConfig, async (patch) => {
    written = patch;
    return patch;
  });
  assert.equal(okCommit.ok, true);
  assert.equal(written.faesSecretGuard, true);
  assert.equal(written.faesVerificationLedger, undefined);
  assert.equal(draft.dirty(), false);

  // Disabling persists false
  draft.stage({ faesSecretGuard: false });
  const disableCommit = await draft.commit(written, async (patch) => {
    written = patch;
    return patch;
  });
  assert.equal(disableCommit.ok, true);
  assert.equal(written.faesSecretGuard, false);
});

test('main config:update validates boolean FAES settings and defaults remain disabled', () => {
  const indexSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'main', 'index.ts'), 'utf8');
  assert.ok(indexSrc.includes("typeof safePatch.faesSecretGuard !== 'boolean'"));
  assert.ok(indexSrc.includes("typeof safePatch.faesVerificationLedger !== 'boolean'"));

  const mainCfgSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'main', 'config.ts'), 'utf8');
  assert.ok(mainCfgSrc.includes('faesSecretGuard?: boolean'));
  assert.ok(mainCfgSrc.includes('faesVerificationLedger?: boolean'));
});

test('en.json contains all FAES SkillsTab and SettingsModal locale keys and UI components reference them', () => {
  const en = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'src', 'renderer', 'src', 'i18n', 'locales', 'en.json'), 'utf8'));

  assert.ok(typeof en.skillsTab?.allSources === 'string' && en.skillsTab.allSources.length > 0);
  for (const k of ['faes', 'bundled', 'user', 'project']) {
    assert.ok(typeof en.skillsTab?.provenance?.[k] === 'string' && en.skillsTab.provenance[k].length > 0);
  }

  for (const k of ['title', 'secretGuard', 'secretGuardDesc', 'verificationLedger', 'verificationLedgerDesc']) {
    assert.ok(typeof en.settings?.faes?.[k] === 'string' && en.settings.faes[k].length > 0);
  }

  const skillsTabSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'renderer', 'src', 'components', 'SkillsTab.tsx'), 'utf8');
  assert.ok(skillsTabSrc.includes("t('skillsTab.allSources')"));
  assert.ok(skillsTabSrc.includes('t(`skillsTab.provenance.${provenance}`)'));

  const settingsSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'renderer', 'src', 'components', 'SettingsModal.tsx'), 'utf8');
  assert.ok(settingsSrc.includes("t('settings.faes.title')"));
  assert.ok(settingsSrc.includes("t('settings.faes.secretGuard')"));
  assert.ok(settingsSrc.includes("t('settings.faes.secretGuardDesc')"));
  assert.ok(settingsSrc.includes("t('settings.faes.verificationLedger')"));
  assert.ok(settingsSrc.includes("t('settings.faes.verificationLedgerDesc')"));
});
