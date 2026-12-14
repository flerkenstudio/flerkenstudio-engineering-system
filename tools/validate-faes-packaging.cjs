'use strict';
/**
 * Packaging preflight check for FAES v4 canonical skills and helper scripts.
 * Exits non-zero if the canonical FAES source is missing, incomplete, or
 * collides with Munder Difflin's bundled skills.
 */
const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..');
const mdSkillsDir = path.join(repoRoot, 'resources', 'skills');
const faesRoot = process.env.FAES_ROOT
  ? path.resolve(process.env.FAES_ROOT)
  : path.resolve(repoRoot, '..', 'flerkenstudio-engineering-system');
const faesSkillsDir = process.env.FAES_SKILLS_DIR
  ? path.resolve(process.env.FAES_SKILLS_DIR)
  : path.join(faesRoot, 'skills');

const CANONICAL_FAES_SKILLS = [
  'accessibility-review',
  'agent-reliability-self-debugging',
  'api-design',
  'backend-engineering',
  'code-review',
  'code-review-ocr',
  'database-design',
  'design-review',
  'design-system',
  'devops-release',
  'frontend-engineering',
  'karpathy-guidelines',
  'performance-engineering',
  'ponytail',
  'ponytail-audit',
  'ponytail-debt',
  'ponytail-gain',
  'ponytail-help',
  'ponytail-review',
  'product-requirements',
  'project-onboarding',
  'release-hardening',
  'secret-scanning',
  'security-audit',
  'security-review',
  'testing-qa',
  'unslop',
  'verified-engineering',
  'visual-qa'
];

const REQUIRED_HELPER_SCRIPTS = [
  'faes-secret-guard.mjs',
  'verify-ledger.py'
];

function fail(msg) {
  console.error(`[validate-faes-packaging] FAIL: ${msg}`);
  process.exit(1);
}

if (!fs.existsSync(mdSkillsDir) || !fs.statSync(mdSkillsDir).isDirectory()) {
  fail(`Munder Difflin resources/skills missing: ${mdSkillsDir}`);
}
if (!fs.existsSync(faesSkillsDir) || !fs.statSync(faesSkillsDir).isDirectory()) {
  fail(`Canonical FAES skills directory missing: ${faesSkillsDir}`);
}

for (const skill of CANONICAL_FAES_SKILLS) {
  const skillMd = path.join(faesSkillsDir, skill, 'SKILL.md');
  if (!fs.existsSync(skillMd)) {
    fail(`Missing canonical FAES skill: ${skillMd}`);
  }
  const mdText = fs.readFileSync(skillMd, 'utf8');
  if (!/^---\r?\n[\s\S]*?name:\s*["']?([^\r\n"']+)["']?[\s\S]*?\r?\n---/m.test(mdText)) {
    fail(`Missing YAML frontmatter in ${skillMd}`);
  }
}

for (const script of REQUIRED_HELPER_SCRIPTS) {
  const p = path.join(faesRoot, 'scripts', script);
  if (!fs.existsSync(p) || !fs.statSync(p).isFile()) {
    fail(`Missing canonical FAES helper script: ${p}`);
  }
}

const mdNames = new Set(
  fs.readdirSync(mdSkillsDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name.toLowerCase())
);
for (const skill of CANONICAL_FAES_SKILLS) {
  if (mdNames.has(skill.toLowerCase())) {
    fail(`Skill name collision between resources/skills and FAES skills: ${skill}`);
  }
}

console.log(
  `[validate-faes-packaging] OK: ${mdNames.size} Munder Difflin + ${CANONICAL_FAES_SKILLS.length} FAES skills (${mdNames.size + CANONICAL_FAES_SKILLS.length} total), ${REQUIRED_HELPER_SCRIPTS.length} helper scripts verified.`
);
