# FAES v4 — Phase 4G.6: Complete Source Code & Feature Implementation Audit

**Audit Date:** 2026-12-14  
**FAES Repository:** `D:\FAES-V4\flerkenstudio-engineering-system`  
**Munder Difflin Repository:** `D:\FAES-V4\munder-difflin`  
**Branch / HEAD:** `faes-v4-release-checkpoint` (`5b07fba204e19ea67cd6c2c8252681d70d21fd74`)  
**Upstream Baseline:** `2108cc7d71778a271b466b8ba57615445a145263`  
**Mode:** Strictly read-only source, configuration, test, and packaged-distribution audit.

---

## 1. Executive Summary

FAES v4's core security foundation, 46-skill integration, opt-in secret guard, opt-in verification ledger, Swarm Office guard-event synchronization, Settings/SkillsTab/GitTab UI, and packaging parity are **implemented and connected** in the main, preload, and renderer processes.

However, two genuine gaps prevent a `FULLY IMPLEMENTED` verdict:
1. **`terminal:openAtFolder` is macOS-only at spawn time (`src\main\terminalOpen.ts` L46):** Sender validation and `PathAuthorizer` checks are cross-platform, but the handler spawns `'open', ['-a', 'Terminal', auth.path]`, which does not exist on Windows.
2. **Interactive desktop GUI verification remains `BLOCKED` (Phase 4G.5):** Headless/automated unit & integration tests (`59/59` FAES tests + `typecheck`) pass, while live Windows desktop rendering and live provider-backed agent runs were not interactively executed in this non-interactive environment.

**Overall Implementation Verdict:** **`IMPLEMENTED WITH GAPS`**

| Feature | Classification | Source verified | Runtime connected | Tests | Remaining gaps |
|---|---|---|---|---|---|
| Main Application Window | **A. IMPLEMENTED AND INTEGRATED** | Yes (`index.ts`, `navigationGuard.ts`) | Yes | `typecheck` | Interactive GUI render `BLOCKED` in 4G.5 |
| SkillsTab & 46 Skills | **A. IMPLEMENTED AND INTEGRATED** | Yes (`skills.ts`, `SkillsTab.tsx`, `hive.ts`) | Yes | `phase4d-faes-skills.test.cjs`, `phase4e-ui-layer.test.cjs` | Live UI click-through `BLOCKED` in 4G.5 |
| Settings & Configuration | **A. IMPLEMENTED AND INTEGRATED** | Yes (`config.ts`, `SettingsModal.tsx`, `index.ts`) | Yes | `phase4e-ui-layer.test.cjs` | Live UI restart persistence `BLOCKED` in 4G.5 |
| GitTab & Verification Ledger | **A. IMPLEMENTED AND INTEGRATED** | Yes (`GitTab.tsx`, `verifyLedgerState.ts`, `faesHelpers.ts`, `index.ts`) | Yes | `phase4d-ledger.test.cjs`, `phase4e-ledger-ui.test.cjs` | Live UI click-through `BLOCKED` in 4G.5 |
| Secret Guard (`PreToolUse`) | **A. IMPLEMENTED AND INTEGRATED** | Yes (`faesHelpers.ts`, `hookServer.ts`, `index.ts`) | Yes | `phase4d-helpers.test.cjs`, `phase4e-guard-sync.test.cjs` | Non-hooked shells/providers bypass `HookServer` |
| IPC & Filesystem Security | **A. IMPLEMENTED AND INTEGRATED** | Yes (`canonicalPath.ts`, `pathAuth.ts`, `fs.ts`, `git.ts`, `index.ts`) | Yes | `phase1-path-auth.test.cjs`, `phase2-ipc-auth.test.cjs`, `phase3-fs-hardening.test.cjs` | `app:openExternal` lacks `checkTrustedIpcSender`; Windows `O_NOFOLLOW`/reparse-point limits |
| Terminal Security (`terminal:openAtFolder` + PTY) | **B. IMPLEMENTED BUT PARTIALLY INTEGRATED** | Yes (`pty:spawn` in `index.ts`, `terminalOpen.ts`) | Partial (`pty:spawn` full; `terminal:openAtFolder` macOS-only) | `phase2-ipc-auth.test.cjs` (mocked `spawn`) | `terminalOpen.ts` L46 hardcodes macOS `open -a Terminal` |
| Swarm Office Guard Sync | **A. IMPLEMENTED AND INTEGRATED** | Yes (`useHive.ts`, `store.ts`, `faesGuard.ts`) | Yes | `phase4e-guard-sync.test.cjs` | Live provider-backed office run `BLOCKED` |
| Hybrid Agent Execution | **A. IMPLEMENTED AND INTEGRATED** | Yes (`spawnAgent.ts`, `hive.ts`, `hookServer.ts`, `index.ts`) | Yes | `phase4d-helpers.test.cjs`, `phase4e-guard-sync.test.cjs` | Non-`HookServer` execution paths are outside `PreToolUse` |
| Packaged Application Parity | **A. IMPLEMENTED AND INTEGRATED** | Yes (`electron-builder.yml`, `validate-faes-packaging.cjs`) | Yes (`dist\win-unpacked`) | `validate-faes-packaging.cjs`, SHA-256 parity | Unsigned Windows executables (`NotSigned`) |

---

## 2. Repository and Commit Baseline

- **Branch:** `faes-v4-release-checkpoint`
- **`HEAD`:** `5b07fba204e19ea67cd6c2c8252681d70d21fd74` (`feat(faes): integrate FAES v4 security and Swarm Office`, `43 files changed, 6047 insertions(+), 275 deletions(-)`)
- **Upstream Baseline:** `2108cc7d71778a271b466b8ba57615445a145263` (`main` -> `origin/main`)
- **Working Tree:** Clean relative to committed source (`?? docs/FAES-V4-PHASE-4G4-SECURITY-AUDIT.md`, `?? docs/FAES-V4-PHASE-4G5-GUI-VERIFICATION.md` only).

---

## 3. Architecture Overview

```
Renderer UI (SkillsTab, SettingsModal, GitTab, Swarm Office / useHive + store.ts)
   │  contextBridge (`window.cth`)
   ▼
Preload (`src/preload/index.ts`)
   │  ipcRenderer.invoke / ipcRenderer.on('faes:guardBlocked')
   ▼
Main Process (`src/main/index.ts`)
   ├─ checkTrustedIpcSender(evt) + PathAuthorizer (`src/main/pathAuth.ts`, `src/core/canonicalPath.ts`)
   ├─ FS/Git/Terminal/Config/Skills IPCs (`fs.ts`, `git.ts`, `terminalOpen.ts`, `config.ts`, `skills.ts`)
   ├─ FAES Helpers (`src/main/faesHelpers.ts`) -> `faes-secret-guard.mjs`, `verify-ledger.py`
   └─ Existing Munder Difflin Runtime:
        ├─ `HiveManager` (`src/main/hive.ts`) — agent registry, inbox/outbox, `.claude/skills/` provisioning
        ├─ `HookServer` (`src/core/hookServer.ts`) — `PreToolUse` -> `ControlRegistry` -> `preToolUseGuard`
        ├─ `spawnAgent` (`src/core/spawnAgent.ts`) & `ptyManager` — PTY lifecycle
        └─ `MemoryManager` — Palace/SQLite memory
```

---

## 4. Main Application Window (Audit 1)

- **Classification:** **A. IMPLEMENTED AND INTEGRATED**
- **Source & Lines:**
  - `src\main\index.ts` L4266–4293 (`new BrowserWindow` with `preload: join(__dirname, '../preload/index.js')`, `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`)
  - `src\main\index.ts` L4159–4165 (`app.on('web-contents-created')` -> `guardNavigation`)
  - `src\main\navigationGuard.ts` L36–100 (`isOwnPage`, `decideNavigation`, `guardNavigation`)
- **Execution Path:** `BrowserWindow` loads packaged `out/renderer/index.html` (or dev URL), guarded by `navigationGuard.ts` on `will-navigate`, `will-redirect`, `setWindowOpenHandler`, and `will-attach-webview`. `installWindowHealth` (L4308) handles renderer crash/reload recovery.
- **Evidence & Gaps:** `npm run typecheck` passes (`0`); interactive desktop window rendering/resizing remains `BLOCKED` (Phase 4G.5).

---

## 5. SkillsTab and 46 Skills (Audit 2)

- **Classification:** **A. IMPLEMENTED AND INTEGRATED**
- **Source & Lines:**
  - `src\main\skills.ts` L30–60 (`CANONICAL_FAES_SKILLS`: 29 names), L117–148 (`scanSkillDir`: assigns `provenance = 'faes'` only when `scope === 'bundled' && provider === 'claude' && CANONICAL_FAES_SET.has(entry)`), L257–282 (`resolveFaesHelperScript`), L289–326 (`listLocalSkills`: `project: 3 > user: 2 > bundled: 1` precedence).
  - `src\renderer\src\components\SkillsTab.tsx` L19 (`SourceFilter`), L42 (`sourceFilter`), L80–88 (`shownLocal` filter using `s.provenance ?? s.scope`).
  - `src\main\hive.ts` L619–644 (`copyBundledSkillTrees`), L1639–1643 (copies bundled skills into agent `.claude/skills/`).
- **Evidence:** `dist\win-unpacked\resources\skills` contains `46` skill directories (`29` FAES + `17` Munder Difflin), all `46` with `SKILL.md` (`0` missing). `phase4d-faes-skills.test.cjs` and `phase4e-ui-layer.test.cjs` pass.

---

## 6. Settings and Configuration (Audit 3)

- **Classification:** **A. IMPLEMENTED AND INTEGRATED**
- **Source & Lines:**
  - `src\main\config.ts` L208 (`faesSecretGuard?: boolean`), L211 (`faesVerificationLedger?: boolean`) — both default to `undefined` (`false`).
  - `src\renderer\src\components\SettingsModal.tsx` L126–140 (`faesSecretGuardSaved`, `faesVerificationLedgerSaved`, `draft.stage`), L330–357 (`saveAll` -> `window.cth.updateConfig`), L960–974 (UI toggles).
  - `src\main\index.ts` L5343–5400 (`config:update` with `checkTrustedIpcSender(evt)` and path/repo validation).
- **Evidence:** `phase4e-ui-layer.test.cjs` verifies default-off state, independent toggling, `config:update` boolean validation, and error surfacing without false success.

---

## 7. GitTab and Verification Ledger (Audit 4)

- **Classification:** **A. IMPLEMENTED AND INTEGRATED**
- **Source & Lines:**
  - `src\renderer\src\components\GitTab.tsx` L98 (`setLedgerEnabled(cfg?.faesVerificationLedger === true)`), L105–116 (`handleVerifyLedger` -> `runVerifyLedgerAction` -> `window.cth.verifyFaesLedger(repoPath)`), L166.
  - `src\renderer\src\components\git\verifyLedgerState.ts` (prevents concurrent runs, normalizes results/errors).
  - `src\main\index.ts` L5925–5942 (`faes:verifyLedger` -> `createVerifyLedgerHandler` with `checkTrustedIpcSender`, `isEnabled`, `pathAuthorizer.authorizeGitCwd`, `pathAuthorizer.authorizeFsTarget`, `resolveFaesHelperScript('verify-ledger.py', ...)`).
  - `src\main\faesHelpers.ts` (executes Python with `shell: false`, sanitized env, fixed args, timeout/output caps, exit codes `0/1/2`).
- **Evidence:** `verify-ledger.py` SHA-256 matches canonical FAES source (`F899A825...`). `phase4d-ledger.test.cjs` (6 tests) and `phase4e-ledger-ui.test.cjs` (3 tests) pass.

---

## 8. Secret Guard (Audit 5)

- **Classification:** **A. IMPLEMENTED AND INTEGRATED**
- **Source & Lines:**
  - `src\main\index.ts` L889–906 (`hookServer.setPreToolUseGuard(createPreToolUseSecretGuard(...))`).
  - `src\core\hookServer.ts` L755–799 (`PreToolUse`: `ControlRegistry` runs first, then `this.preToolUseGuard(agentId, p.tool_name, p.tool_input)`; on denial emits `this.getWebContents()?.send('faes:guardBlocked', guard.guardEvent)`).
  - `src\main\faesHelpers.ts` (command classification, fixed `--staged --json`, `execFile` with `shell: false`, bounded timeout/output, fail-closed on errors/ambiguous commit commands, redacted reason).
- **Evidence & Scope Limit:** `faes-secret-guard.mjs` SHA-256 matches canonical FAES source (`FAE8137F...`). `phase4d-helpers.test.cjs` and `phase4e-guard-sync.test.cjs` pass. Agents/shells not routed through `HookServer` `PreToolUse` do not pass through this gate.

---

## 9. IPC and Filesystem Authorization (Audit 6)

- **Classification:** **A. IMPLEMENTED AND INTEGRATED**
- **Source & Lines:**
  - `src\core\canonicalPath.ts`, `src\main\pathAuth.ts`, `src\main\fs.ts`, `src\main\git.ts`
  - `src\main\index.ts` (`checkTrustedIpcSender` on `fs:*`, `git:*` L6140–6255, `skills:reveal` L6354–6362, `terminal:openAtFolder` L5126–5128, `faes:verifyLedger` L5925–5942, `pty:spawn` L4599–4614, `config:update` L5343).
- **Specific Finding — `app:openExternal` (`src\main\index.ts` L6603–6609):** Still does **not** call `checkTrustedIpcSender(evt)`. However, it enforces `typeof url === 'string' && /^(x-apple\.systempreferences:|ms-settings:|https:\/\/)/.test(url)`, and `BrowserWindow` + `navigationGuard.ts` block untrusted origins/frames from acquiring `window.cth`. Risk remains **Low**.
- **Documented Residual Risks:** Windows lacks POSIX `O_NOFOLLOW` open-time guarantees (`verifyOpenedHandle` performs post-open checks), and exotic non-symlink/non-junction Windows reparse-point tags remain outside `lstat` detection.

---

## 10. Terminal Security (Audit 7)

- **Classification:** **B. IMPLEMENTED BUT PARTIALLY INTEGRATED**
- **Source & Lines:**
  - `pty:spawn` (`src\main\index.ts` L4599–4614): enforces `checkTrustedIpcSender(evt)` and `pathAuthorizer.authorizeAgentCwd(opts.cwd, sender.webContentsId)`, then calls `spawnAgentCore` (`node-pty` verified working in packaged `win-unpacked`).
  - `terminal:openAtFolder` (`src\main\terminalOpen.ts` L23–56): enforces `checkTrustedIpcSender(evt)`, `authorizeAgentCwd`, and `lstatFn(auth.path)` non-symlink directory check, **but L46 hardcodes `spawnFn('open', ['-a', 'Terminal', auth.path])`**, which is macOS-specific and fails on Windows.
- **Evidence:** `phase2-ipc-auth.test.cjs` tests `createTerminalOpenHandler` with mocked `spawnFn`; native Windows terminal opening via `terminal:openAtFolder` is not implemented.

---

## 11. Swarm Office (Audit 8)

- **Classification:** **A. IMPLEMENTED AND INTEGRATED**
- **Source & Lines:**
  - `src\core\hookServer.ts` L776 (`send('faes:guardBlocked', guard.guardEvent)`).
  - `src\renderer\src\hooks\useHive.ts` L819 (clears `faesGuardEvents: undefined` on exit), L830 (clears on fresh start), L836–838 (`window.cth.onFaesGuardBlocked` -> `recordFaesGuardBlocked`).
  - `src\renderer\src\store\store.ts` L23, L78, L486/573/596/677 (excludes `faesGuardEvents` from persisted agent snapshots), L922–937 (`appendBoundedGuardEvent` deduplication & cap).
  - `src\shared\faesGuard.ts` (redacted payload schema, deduplication, bounded history).
- **Evidence:** `phase4e-guard-sync.test.cjs` passes (`4` tests). No duplicate event bus or messaging system was added.

---

## 12. Hybrid Agent Execution (Audit 9)

- **Classification:** **A. IMPLEMENTED AND INTEGRATED**
- **Ownership Boundaries (No Duplicate Managers):**
  - **Agent Lifecycle & PTY:** `spawnAgent.ts` + `ptyManager` (Munder Difflin native).
  - **Task/Inbox Messaging & Skill Provisioning:** `HiveManager` (`src\main\hive.ts`) — provisions `.claude/skills/` (all 46 skills) per spawn.
  - **Memory:** `MemoryManager` (Munder Difflin native).
  - **Tool Gating & Guard:** `HookServer` (`src\core\hookServer.ts`) -> `ControlRegistry` -> `createPreToolUseSecretGuard` (`src\main\faesHelpers.ts`).
  - **Path/IPC Security:** `PathAuthorizer` (`src\main\pathAuth.ts`) + `checkTrustedIpcSender`.
- **Bypass Boundary:** Only `HookServer`-integrated `PreToolUse` tool calls are inspected by `faesSecretGuard`. Direct user commands typed into an interactive terminal or external/non-hooked agent CLIs do not trigger `HookServer` `PreToolUse`.

---

## 13. Packaged Application Parity (Audit 10)

- **Verified Parity (`dist\win-unpacked\resources` vs source):**
  - `faes-secret-guard.mjs`: SHA-256 `FAE8137F6F050E40D1CA0CB5D8A5BFAB098AF31051EC0B184FFF892167E56053` (exact match).
  - `verify-ledger.py`: SHA-256 `F899A8253672AE4836BAB09024BAD573F3F5430C24A28CAD6D6B012E39B26B82` (exact match).
  - `skills/`: `46` directories (`29` FAES + `17` Munder Difflin), `0` missing `SKILL.md`.
  - `app.asar`: `11,381` entries, `out/main/index.js`, `out/preload/index.js`, `out/renderer/*` built from `HEAD` `5b07fba204e19ea67cd6c2c8252681d70d21fd74`.

---

## 14. Test Coverage Evidence (Executed Read-Only)

- `npm run typecheck` (`typecheck:node` + `typecheck:web`): **PASS** (`exit 0`).
- `node --test` across all 9 FAES suites (`phase1-path-auth.test.cjs`, `phase2-ipc-auth.test.cjs`, `phase3-fs-hardening.test.cjs`, `phase4d-faes-skills.test.cjs`, `phase4d-helpers.test.cjs`, `phase4d-ledger.test.cjs`, `phase4e-guard-sync.test.cjs`, `phase4e-ledger-ui.test.cjs`, `phase4e-ui-layer.test.cjs`): **`59` passed, `0` failed, `0` skipped** (`exit 0`).
- **Missing/Untested Paths:** Windows native execution of `terminal:openAtFolder` (mocked `spawnFn` in `phase2-ipc-auth.test.cjs`); interactive desktop UI flows (Phase 4G.5 `BLOCKED`).

---

## 15. Missing Implementations, Security Findings & Recommended Fixes

1. **Gap (`terminal:openAtFolder` on Windows):** `src\main\terminalOpen.ts` L46 spawns `'open', ['-a', 'Terminal', auth.path]`. **Fix (requires approval):** Add platform dispatch for Windows (e.g., `cmd.exe` / `wt.exe` / PowerShell with safe arg array, `shell: false`) or gate the UI action on non-macOS platforms.
2. **Low Security Finding (`app:openExternal`):** `src\main\index.ts` L6603 lacks `checkTrustedIpcSender(evt)`. **Fix (optional, requires approval):** Add `checkTrustedIpcSender(evt)` at handler entry.
3. **Release Signing:** Packaged Windows binaries are `NotSigned` (addressed in Phase 4G.9).

---

## 16. Overall Verdict

**`IMPLEMENTED WITH GAPS`** — Core FAES v4 security, skills, secret guard, verification ledger, Swarm Office sync, and packaged parity are genuinely implemented and connected (`59/59` FAES tests + `typecheck` passing), with `terminal:openAtFolder` hardcoded to macOS `open -a Terminal` and interactive desktop GUI testing pending.
