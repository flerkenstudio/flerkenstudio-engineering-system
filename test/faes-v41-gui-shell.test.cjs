const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

test('navConfig defines all 12 required Command Center destinations', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/renderer/src/components/shell/navConfig.ts'), 'utf8');
  const expected = [
    'dashboard',
    'swarm-office',
    'agents',
    'projects',
    'skills',
    'workflows',
    'terminal',
    'git',
    'security',
    'ledger',
    'logs',
    'settings'
  ];
  for (const id of expected) {
    assert.match(src, new RegExp(`id:\\s*'${id}'`), `Missing nav route: ${id}`);
  }
});

test('tokens.css defines FlerkenStudio Command Center dark palette tokens', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src/renderer/src/design/tokens.css'), 'utf8');
  const requiredHex = [
    '#0B0D18',
    '#111426',
    '#171B2B',
    '#20253A',
    '#9B5CFF',
    '#438CFF',
    '#35D99A',
    '#F4B860',
    '#FF647C',
    '#F4F5FF',
    '#A5ABC1'
  ];
  for (const hex of requiredHex) {
    assert.ok(css.includes(hex), `Missing design token color ${hex} in tokens.css`);
  }
});

test('OfficeFloor preserves PixiJS architecture and adds 5 engineering zones', () => {
  const office = fs.readFileSync(path.join(ROOT, 'src/renderer/src/scene/office/OfficeFloor.tsx'), 'utf8');
  for (const sym of ['TiledMapRenderer', 'Camera', 'MessageEnvelope', 'installContextLossRecovery', 'floorPaused']) {
    assert.ok(office.includes(sym), `Missing preserved OfficeFloor symbol: ${sym}`);
  }
  for (const zone of ['DEVELOPMENT', 'TESTING', 'SECURITY', 'RESEARCH', 'REVIEW']) {
    assert.ok(office.includes(`'${zone}'`), `Missing Swarm Office zone: ${zone}`);
  }
});

test('Internal compatibility contracts remain untouched', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.name, 'munder-difflin');
  const builder = fs.readFileSync(path.join(ROOT, 'electron-builder.yml'), 'utf8');
  assert.ok(builder.includes('in.munderdiffl.app'));
  const skillsTs = fs.readFileSync(path.join(ROOT, 'src/main/skills.ts'), 'utf8');
  assert.ok(skillsTs.includes('CANONICAL_FAES_SKILLS'));
});
