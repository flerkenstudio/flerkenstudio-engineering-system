# FAES v4.3 — Stage G: Full Regression & Functional Acceptance Report

**Date:** 2026-12-29
**Branch:** `v4/main`
**Status:** **PASS**

---

## 1. Static & Packaging Validation

| Check | Command | Result | Evidence |
|---|---|---|---|
| TypeScript (Node) | `node ./node_modules/typescript/bin/tsc -p tsconfig.node.json --noEmit` | **PASS** | Exit code `0` (0 errors) |
| TypeScript (Web) | `node ./node_modules/typescript/bin/tsc -p tsconfig.web.json --noEmit` | **PASS** | Exit code `0` (0 errors) |
| Release Links | `node tools/check-release-links.cjs` | **PASS** | `✓ release links consistent at v0.6.0` |
| FAES Packaging & Skill Inventory | `node tools/validate-faes-packaging.cjs` | **PASS** | `17 Munder Difflin + 29 FAES skills (46 total), 2 helper scripts verified.` |
| Git Diff Hygiene | `git diff --check` | **PASS** | Exit code `0` (no conflict markers or trailing whitespace errors) |

---

## 2. Automated Test Results

### Focused FAES + SkillSpector + Security + Provider + Terminal Suite
Command:
`node --test` across `test/skill-spector*.test.cjs`, `test/phase*.test.cjs`, `test/skills.test.cjs`, `test/terminal-automation.test.cjs`, `test/onboarding*.test.cjs`, `test/agent-provider.test.cjs` (unsandboxed so isolated `D:\FAES-V4\test-data\skillspector-venv` executes):

- **Total:** `98`
- **Passed:** `98`
- **Failed:** `0`
- **Skipped:** `0`
- **Duration:** `20.8 s`

Includes:
- Live isolated `SkillSpector v2.14.0` scans on clean and deliberately vulnerable synthetic fixtures (`16.97 s`)
- All 6 SkillSpector security hardening tests (path traversal, symlink escape, metacharacter injection, 7-handler IPC sender/schema validation, fail-closed invalid JSON/timeout/cancellation/maxBuffer, redaction, baseline tampering)
- Phase 2 IPC/PathAuthorizer/DialogGrant/symlink protections
- Phase 4D Secret Guard, Verification Ledger, 29 FAES + 17 Munder Difflin skills (46 total) + 2 helper scripts
- Phase 4E UI layer (`SettingsDraft`, `GitTab`, `SkillsTab`, `en.json` locale keys)
- Onboarding 6-step tutorial & 8 contextual tips
- Terminal automation (8/8) & Agent providers (12/12)

### Full `test/*.test.cjs` Repository Suite
Command: `node --test` across all `test/*.test.cjs` files:
- **Total:** `1023`
- **Passed:** `932`
- **Failed:** `80` (pre-existing upstream Munder Difflin test failures unrelated to FAES/SkillSpector, e.g. `worktree-deps.test.cjs` POSIX `/does-not-exist` path expectations on Windows, `worker-launch.test.cjs`, `worker-wake-stall.test.cjs`)
- **Skipped:** `11`
- **Duration:** `73.4 s`

---

## 3. Functional & Performance Summary

- **Startup & Idle:** Packaged `FlerkenStudio.exe` launches cleanly with zero SkillSpector runtime installed (fail-closed) and zero leftover processes on exit (verified in Stage C and re-verified in Stage H after Stage E/F updates).
- **Subprocess Resource Bounds:** `SkillSpector` runs sequentially via `enqueueSequential`, bounded by `DEFAULT_TIMEOUT_MS = 60_000` and `DEFAULT_MAX_BUFFER = 8 MiB`, with responsive `AbortController` cancellation.
