'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');

const {
  CANONICAL_FAES_SKILLS,
  listLocalSkills,
  resolveFaesSkillsDir,
  resolveFaesHelperScript,
  validateFaesSkillsDirectory
} = loadTs('src/main/skills.ts');
const { copyBundledSkillTrees } = loadTs('src/main/hive.ts');
const { PathAuthorizer, DialogGrantStore } = loadTs('src/main/pathAuth.ts');

const REPO_ROOT = path.resolve(__dirname, '..');
const MD_SKILLS_DIR = path.join(REPO_ROOT, 'resources', 'skills');
const FAES_SKILLS_DIR = path.resolve(REPO_ROOT, '..', 'flerkenstudio-engineering-system', 'skills');

function withTmp(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'faes-phase4d-skills-'));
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

test('discovers all 29 canonical FAES skills and all 17 Munder Difflin skills with zero duplicates', () => {
  assert.equal(CANONICAL_FAES_SKILLS.length, 29);
  assert.equal(fs.existsSync(FAES_SKILLS_DIR), true, 'sibling FAES skills directory must exist');

  const resolvedFaes = resolveFaesSkillsDir({
    isPackaged: false,
    appPath: REPO_ROOT,
    resourcesPath: path.join(REPO_ROOT, 'resources'),
    userDataDir: path.join(os.tmpdir(), 'faes-test-userdata'),
    env: {}
  });
  assert.equal(resolvedFaes, fs.realpathSync(FAES_SKILLS_DIR));

  const mdDirs = fs
    .readdirSync(MD_SKILLS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);
  assert.equal(mdDirs.length, 17);

  const skills = listLocalSkills({
    cwds: [],
    bundledDirs: [MD_SKILLS_DIR, resolvedFaes]
  });
  const bundled = skills.filter((s) => s.scope === 'bundled');
  const bundledNames = new Set(bundled.map((s) => s.name.toLowerCase()));

  for (const name of CANONICAL_FAES_SKILLS) {
    assert.ok(bundledNames.has(name.toLowerCase()), `missing canonical FAES skill: ${name}`);
  }
  for (const mdName of mdDirs) {
    assert.ok(bundledNames.has(mdName.toLowerCase()), `missing Munder Difflin skill: ${mdName}`);
  }

  // Zero duplicate names across bundled skills (29 FAES + 17 Munder Difflin = 46)
  assert.equal(bundled.length, 46);
  assert.equal(bundledNames.size, 46);
});

test('listLocalSkills preserves project > user > bundled precedence over FAES bundled skills', async () => {
  await withTmp(async (tmp) => {
    const projectDir = path.join(tmp, 'proj');
    const overrideDir = path.join(projectDir, '.claude', 'skills', 'api-design');
    fs.mkdirSync(overrideDir, { recursive: true });
    fs.writeFileSync(
      path.join(overrideDir, 'SKILL.md'),
      '---\nname: api-design\ndescription: Project override for api-design\n---\n# Override\n',
      'utf8'
    );

    const skills = listLocalSkills({
      cwds: [projectDir],
      bundledDirs: [MD_SKILLS_DIR, FAES_SKILLS_DIR]
    });
    const matches = skills.filter((s) => s.name === 'api-design');
    assert.equal(matches.length, 1);
    assert.equal(matches[0].scope, 'project');
    assert.equal(matches[0].description, 'Project override for api-design');
  });
});

test('authorizeSkillReveal permits Munder Difflin and FAES bundled skills while rejecting project, sibling, traversal, and UNC', async () => {
  await withTmp(async (tmp) => {
    const homeDir = path.join(tmp, 'home');
    const userDataDir = path.join(tmp, 'userData');
    const projectDir = path.join(tmp, 'project');
    const siblingDir = path.join(path.dirname(FAES_SKILLS_DIR), 'adapters');
    fs.mkdirSync(homeDir, { recursive: true });
    fs.mkdirSync(userDataDir, { recursive: true });
    fs.mkdirSync(projectDir, { recursive: true });

    const auth = new PathAuthorizer(
      {
        harnessHome: () => homeDir,
        userDataDir: () => userDataDir,
        registeredRepos: () => [projectDir],
        worktreePaths: () => [],
        agentCwds: () => [],
        bundledSkillsDirs: () => [MD_SKILLS_DIR, FAES_SKILLS_DIR]
      },
      new DialogGrantStore(60_000)
    );

    const mdSkill = path.join(MD_SKILLS_DIR, 'md-audit', 'SKILL.md');
    const faesSkill = path.join(FAES_SKILLS_DIR, 'api-design', 'SKILL.md');
    assert.equal((await auth.authorizeSkillReveal(mdSkill, 1)).ok, true);
    assert.equal((await auth.authorizeSkillReveal(faesSkill, 1)).ok, true);

    // Reject project, sibling, traversal, userData, and UNC
    assert.equal((await auth.authorizeSkillReveal(projectDir, 1)).ok, false);
    assert.equal((await auth.authorizeSkillReveal(siblingDir, 1)).ok, false);
    assert.equal((await auth.authorizeSkillReveal(path.join(FAES_SKILLS_DIR, '..', 'AGENTS.md'), 1)).ok, false);
    assert.equal((await auth.authorizeSkillReveal(userDataDir, 1)).ok, false);
    assert.equal((await auth.authorizeSkillReveal('\\\\server\\share\\skills\\api-design\\SKILL.md', 1)).ok, false);
  });
});

test('authorizeSkillReveal rejects symlink escape inside FAES bundled skills', async (t) => {
  await withTmp(async (tmp) => {
    const bundledCopy = path.join(tmp, 'skills');
    const outsideDir = path.join(tmp, 'outside');
    fs.mkdirSync(bundledCopy, { recursive: true });
    fs.mkdirSync(outsideDir, { recursive: true });
    fs.writeFileSync(path.join(outsideDir, 'secret.txt'), 'nope', 'utf8');

    const linkPath = path.join(bundledCopy, 'evil-link');
    if (!trySymlink(t, outsideDir, linkPath, 'junction')) return;

    const auth = new PathAuthorizer(
      {
        harnessHome: () => path.join(tmp, 'home'),
        userDataDir: () => path.join(tmp, 'userData'),
        registeredRepos: () => [],
        worktreePaths: () => [],
        agentCwds: () => [],
        bundledSkillsDirs: () => [bundledCopy]
      },
      new DialogGrantStore(60_000)
    );

    const res = await auth.authorizeSkillReveal(path.join(linkPath, 'secret.txt'), 1);
    assert.equal(res.ok, false);
  });
});

test('copyBundledSkillTrees copies references, scripts, agents, and security-audit resources while skipping top-level README.md and preserving unrelated skills', async () => {
  await withTmp(async (tmp) => {
    const dest = path.join(tmp, '.claude', 'skills');
    const customSkill = path.join(dest, 'user-custom-skill');
    fs.mkdirSync(customSkill, { recursive: true });
    fs.writeFileSync(path.join(customSkill, 'SKILL.md'), '---\nname: user-custom-skill\ndescription: keep me\n---\n', 'utf8');

    copyBundledSkillTrees([MD_SKILLS_DIR, FAES_SKILLS_DIR], dest);

    // Top-level README.md from FAES skills/ must not be copied
    assert.equal(fs.existsSync(path.join(dest, 'README.md')), false);
    // Unrelated existing skill preserved
    assert.equal(fs.existsSync(path.join(customSkill, 'SKILL.md')), true);
    // Munder Difflin skill copied
    assert.equal(fs.existsSync(path.join(dest, 'md-audit', 'SKILL.md')), true);
    // FAES supporting subdirectories copied completely
    assert.equal(
      fs.existsSync(path.join(dest, 'agent-reliability-self-debugging', 'references', 'failure-capture-template.md')),
      true
    );
    assert.equal(fs.existsSync(path.join(dest, 'unslop', 'scripts', 'snapshot.mjs')), true);
    assert.equal(fs.existsSync(path.join(dest, 'unslop', 'agents', 'openai.yaml')), true);
    assert.equal(fs.existsSync(path.join(dest, 'security-audit', 'validate-findings.cjs')), true);
    assert.equal(fs.existsSync(path.join(dest, 'verified-engineering', 'references', 'verification-properties.md')), true);
  });
});

test('missing or incomplete FAES directory is safely rejected without silent partial substitution', async () => {
  await withTmp(async (tmp) => {
    const incomplete = path.join(tmp, 'partial-skills');
    fs.mkdirSync(path.join(incomplete, 'api-design'), { recursive: true });
    fs.writeFileSync(
      path.join(incomplete, 'api-design', 'SKILL.md'),
      '---\nname: api-design\ndescription: partial\n---\n',
      'utf8'
    );

    assert.equal(validateFaesSkillsDirectory(incomplete).ok, false);
    assert.equal(validateFaesSkillsDirectory('\\\\server\\share\\skills').ok, false);
    assert.equal(validateFaesSkillsDirectory('\\\\.\\C:\\skills').ok, false);
    assert.equal(validateFaesSkillsDirectory(FAES_SKILLS_DIR, { userDataDir: path.dirname(FAES_SKILLS_DIR) }).ok, false);

    // Missing sibling FAES repo in standalone dev returns null cleanly
    assert.equal(
      resolveFaesSkillsDir({
        isPackaged: false,
        appPath: path.join(tmp, 'standalone-app'),
        resourcesPath: path.join(tmp, 'resources'),
        userDataDir: path.join(tmp, 'userData'),
        env: {}
      }),
      null
    );

    // Incomplete FAES_SKILLS_DIR override is rejected
    assert.equal(
      resolveFaesSkillsDir({
        isPackaged: false,
        appPath: REPO_ROOT,
        resourcesPath: path.join(REPO_ROOT, 'resources'),
        userDataDir: path.join(tmp, 'userData'),
        env: { FAES_SKILLS_DIR: incomplete }
      }),
      null
    );
  });
});

test('packaged resource resolution handles FAES skills and external helper scripts in dev and prod', async () => {
  await withTmp(async (tmp) => {
    // Dev resolution locates canonical FAES helper scripts directly
    const devGuard = resolveFaesHelperScript('faes-secret-guard.mjs', {
      isPackaged: false,
      appPath: REPO_ROOT,
      resourcesPath: path.join(REPO_ROOT, 'resources'),
      env: {}
    });
    const devLedger = resolveFaesHelperScript('verify-ledger.py', {
      isPackaged: false,
      appPath: REPO_ROOT,
      resourcesPath: path.join(REPO_ROOT, 'resources'),
      env: {}
    });
    assert.ok(devGuard && fs.existsSync(devGuard));
    assert.ok(devLedger && fs.existsSync(devLedger));

    // Packaged resolution: resolveFaesSkillsDir returns null (merged into <resourcesPath>/skills),
    // and helper scripts resolve from <resourcesPath>/faes-scripts/
    const prodResources = path.join(tmp, 'app-resources');
    const prodScripts = path.join(prodResources, 'faes-scripts');
    fs.mkdirSync(prodScripts, { recursive: true });
    fs.writeFileSync(path.join(prodScripts, 'faes-secret-guard.mjs'), '// guard\n', 'utf8');
    fs.writeFileSync(path.join(prodScripts, 'verify-ledger.py'), '# ledger\n', 'utf8');

    assert.equal(
      resolveFaesSkillsDir({
        isPackaged: true,
        appPath: tmp,
        resourcesPath: prodResources,
        env: {}
      }),
      null
    );
    assert.equal(
      resolveFaesHelperScript('faes-secret-guard.mjs', {
        isPackaged: true,
        appPath: tmp,
        resourcesPath: prodResources,
        env: {}
      }),
      path.join(prodScripts, 'faes-secret-guard.mjs')
    );

    const builderYml = fs.readFileSync(path.join(REPO_ROOT, 'electron-builder.yml'), 'utf8');
    assert.ok(builderYml.includes('../flerkenstudio-engineering-system/skills'));
    assert.ok(builderYml.includes('!README.md'));
    assert.ok(builderYml.includes('faes-scripts/faes-secret-guard.mjs'));
    assert.ok(builderYml.includes('faes-scripts/verify-ledger.py'));
  });
});
