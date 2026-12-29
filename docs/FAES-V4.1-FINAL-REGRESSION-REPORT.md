# FAES v4.1 — Final Regression Report

## 1. Build, Typecheck & Links
- `npm run typecheck`: **PASS** (exit code 0)
- `npm run build`: **PASS** (exit code 0; `out/main/index.js`, `out/preload/index.js`, `out/renderer/`)
- `npm run check:links`: **PASS** (`✓ release links consistent at v0.6.0`)

## 2. Packaging & Skills Validation (Authorized Host)
- `node tools/validate-faes-packaging.cjs`: **PASS** (`17 Munder Difflin + 29 FAES skills (46 total), 2 helper scripts verified`)
- `node --test test/phase4d-faes-skills.test.cjs`: **PASS** (7/7 passed, 0 failed, 0 skipped)

## 3. GUI, Swarm Office & Security Tests
- `test/faes-v41-gui-shell.test.cjs`: **PASS** (4/4)
- `test/office-gl-recovery.test.cjs`: **PASS** (11/11)
- `test/window-show-guard.test.cjs`: **PASS** (7/7)
- `test/app-key-guard.test.cjs`: **PASS** (13/13)
- `test/phase1-path-auth.test.cjs`: **PASS** (13/13, 2 Windows symlink tests skipped)
- `test/phase2-ipc-auth.test.cjs`: **PASS** (11/11)
- `test/phase4d-ledger.test.cjs`: **PASS** (6/6)
- `test/phase4e-guard-sync.test.cjs`: **PASS** (4/4)
- `test/phase4e-ledger-ui.test.cjs`: **PASS** (3/3)

## 4. Pre-existing Failures (Unrelated to GUI Redesign)
- `test/task-ledger.test.cjs`: 8/9 pass; 1 pre-existing failure (`hive.writeTasks can still empty the ledger`: `['M31-2']` vs `['other']`).
- `npm run test:focused` baseline: Pre-existing Windows/sandbox failures in `worktree-deps.test.cjs` (symlink `EPERM`), `agent-provider.test.cjs`, and `slack-stop-persist.test.cjs`.
