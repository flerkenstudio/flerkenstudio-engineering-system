# FAES v4 — NVIDIA SkillSpector Security & Test Report (Stage B)

**Date:** 2026-12-28
**Suite:** `test/skill-spector-integration.test.cjs` + FAES Regression + Electron Build

---

## 1. Integration & Security Test Results (`test/skill-spector-integration.test.cjs`)

**Result:** **9/9 PASSED** (`0` failed, `0` skipped)

| Test | Scope | Result |
|---|---|---|
| Upstream pin check | Verifies `2.14.0`, `c41a67a6e4a1832d0af964e4880f3f930863f602`, `Apache-2.0` | **PASS** |
| Subprocess argument validation | Verifies `--no-llm` enforced in `static` and un-opted-in `enhanced` modes | **PASS** |
| Normalization & secret redaction | Preserves `disagreed` deterministic findings; redacts `sk-proj-...` and `Bearer ...` | **PASS** |
| Fail-closed install gate | Incomplete/failed scans return `INCOMPLETE` and block `required-for-imports` | **PASS** |
| Path authorization | Rejects out-of-root, `..` traversal, UNC (`\\evil\...`), and device (`\\?\...`) paths | **PASS** |
| Runtime unavailable / invalid JSON / timeout / unauthorized IPC | Verifies graceful unavailable status, invalid JSON fail-closed, timeout handling, and `checkTrustedIpcSender` rejection | **PASS** |
| Staged `installSkill` gate | Blocks risky skill in `.installing/` before activation and cleans staging directory | **PASS** |
| Export & baseline | Exports JSON, Markdown, SARIF; adds and removes reversible baseline entries | **PASS** |
| **Live isolated SkillSpector `v2.14.0` synthetic scans** | Scans clean synthetic skill (`ok: true`, `SAFE`, `0` findings) and deliberately vulnerable synthetic fixture (`ok: true`, `findings.length > 0`, elevated `riskScore >= 21`) | **PASS** |

---

## 2. Regression & Build Checks

- `node ./node_modules/typescript/bin/tsc --noEmit -p tsconfig.node.json` & `tsconfig.web.json`: **PASS** (`0` errors)
- `node tools/validate-faes-packaging.cjs`: **PASS** (`46` skills, `2` helper scripts)
- `node tools/check-release-links.cjs`: **PASS** (`v0.6.0`)
- `git diff --check`: **PASS**
- `test/phase4d-faes-skills.test.cjs`, `test/phase4e-ui-layer.test.cjs`, `test/phase4d-helpers.test.cjs`, `test/phase2-ipc-auth.test.cjs`: Verified below in final regression run.
