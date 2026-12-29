# FAES v4 — Final Upgrade, Verification & Windows Build Report

**Date:** 2026-12-16  
**Branch:** `faes-v4-release-checkpoint`  
**Official FAES Remote:** `https://github.com/flerkenstudio/flerkenstudio-engineering-system.git` (`faes`)  
**Upstream Munder Difflin Remote:** `https://github.com/HarnessMD/munder-difflin.git` (`origin`, untouched)  
**Previous Checkpoints Preserved:** `6b554eee874bfa0326cc9a635415f045627fd351`, `a49e69345054c7896162433468a0986ca3ce6d06`

---

## 1. Summary of Completed Upgrade

1. **Restored CLI Provider-Selection Workflow (`AddAgentModal` Step 1 + `cli:probeProvider`):**
   - `AddAgentModal.tsx` opens on the `engine` ("Provider & CLI Setup") section first and selects an installed preset when no explicit hire provider is set (`src/shared/providerSelection.ts`).
   - Added `cli:probeProvider` IPC (`src/main/index.ts`, `src/preload/index.ts`, `src/main/cliProbe.ts`, `src/shared/cliProbe.ts`) gated by `checkTrustedIpcSender(evt)`.
   - Probes installed binary path, `--version` executability, and sign-in status (`src/main/cliReadiness.ts`), displaying provider-specific install commands and docs URLs when missing, with user-controlled confirmation before guided installation.
   - Supported `AgentProvider` presets (`src/shared/agentProvider.ts`): `claude`, `codex`, `grok`, `kimi`, `gemini`, `antigravity`, `qwen`, `opencode`, `crush`, `pi`, `copilot`, `cursor`, `custom`.

2. **Windows Compatibility Improvements:**
   - `.cmd` / `.bat` shim execution in `cliProbe.ts` and `cliReadiness.ts` uses `cmd.exe /d /s /c <binPath>` with `shell: false`.
   - `src/main/shellEnv.ts` extends `WINDOWS_FALLBACK_LOCATIONS` for `USERPROFILE` and `LOCALAPPDATA` (`agy`, `kimi`, `grok`, `cursor-agent`).
   - `src/main/terminalOpen.ts` uses `wt.exe` with `cmd.exe` fallback on `win32` (never Unix `open`).
   - `src/main/windowVisibility.ts` adds `attachWindowShowGuard` to `createWindow`.

3. **Interactive First-Time User Onboarding Tutorial:**
   - `src/shared/onboardingTutorial.ts`, `src/renderer/src/components/OnboardingTutorial.tsx`, `src/renderer/src/components/ContextualTip.tsx`, `src/renderer/src/App.tsx`, `src/renderer/src/components/SettingsModal.tsx`.
   - 6-step guided tour: Welcome (`welcome`), Select CLI Provider (`provider`), Create & Configure Agent (`create-agent`), Send Instructions & Assign Tasks (`instruct-tasks`), Monitor Agents (`monitor`), Skills, Settings & Security (`skills-settings-security`).
   - Controls: `Next`, `Back`, `Skip tutorial`, `Close` (and `Escape`), `Finish / Start Building`, `Don't show again` checkbox, and `Replay tutorial` + `Reset tips` in Settings -> General.
   - Non-blocking (`aria-modal="false"`), keyboard-navigable (`ArrowRight`/`ArrowLeft`/`Escape`), persisted via `onboardingTutorial` in `config.json` with defensive normalization (`normalizeOnboardingTutorialState`).

---

## 2. Verification Matrix

| Check | Status | Details |
|---|---|---|
| `node tools/validate-faes-packaging.cjs` | **Automated Tested (PASS)** | 17 Munder Difflin + 29 FAES skills (46 total), 2 helper scripts (`faes-secret-guard.mjs`, `verify-ledger.py`) |
| `npm run typecheck:node` | **Automated Tested (PASS)** | Exit code 0 |
| `npm run typecheck:web` | **Automated Tested (PASS)** | Exit code 0 |
| Focused Suite (7 files) | **Automated Tested (PASS)** | **55/55 passed** (`provider-workflow`, `onboarding-tutorial`, `window-show-guard`, `windows-command-fallback`, `win-cmd-shim`, `phase2-ipc-auth` incl. `app:openExternal`, `renderer-sandbox`) |
| `npm run check:links` | **Automated Tested (PASS)** | `✓ release links consistent at v0.6.0` |
| `git diff --check` | **Automated Tested (PASS)** | Exit code 0 |
| Secret Scan (`faes-secret-guard.mjs`) | **Automated Tested (PASS for upgrade files)** | 0 findings in `src/` and `docs/`; 18 pre-existing synthetic fixtures in unrelated `test/` files |
| Full Suite (`npm run test:focused`) | **Automated Tested (PARTIAL FAIL)** | Pre-existing failures in unrelated tests (e.g. `test/agent-provider.test.cjs` copilot `-i` vs `-p`, `test/worktree-deps.test.cjs` Windows symlink `EPERM`, `test/slack-stop-persist.test.cjs`) |
| `npm run dist:win` | **Built (PASS)** | Unsigned NSIS installer + portable executable built; 46 skills + 2 helper scripts verified in `dist/win-unpacked/resources/` |
| Interactive Desktop GUI & Live CLI Launches | **NOT TESTED** | Headless/sandboxed `FlerkenStudio.exe` smoke launch exited early (`StartedAndAlive5s=False`); interactive GUI, live CLI provider launches, and clean-VM upgrade require manual desktop verification |

---

## 3. Windows x64 Build Artifacts (Unsigned)

- **NSIS Installer:** `dist/FlerkenStudio-0.6.0-win-x64-setup.exe`
  - Size: `134,603,076` bytes
  - SHA-256: `C3C6186917733CEDD9FCFF668518E2BD6C7B8A9D47DBCF5E40A02B18CD59184A`
- **Portable Executable:** `dist/FlerkenStudio-0.6.0-win-x64-portable.exe`
  - Size: `134,392,565` bytes
  - SHA-256: `D91167050890292FD12964CE3DAC03EF967BE8B2CF852AA72391B7EB313BA3AC`
- **Code Signing:** Unsigned (`NotSigned`)

---

## 4. Release Readiness Classification

- **Source Implementation:** Ready
- **Automated Validation:** Ready for FAES v4 upgrade scope (55/55 focused tests, typechecks, packaging, and link checks pass); full upstream test suite has pre-existing Windows/unrelated failures
- **Windows Internal Testing:** Ready with risks (unsigned binaries; interactive GUI and live CLI launches not yet manually verified)
- **Public Distribution:** Not ready (unsigned Windows binaries, interactive GUI not tested, upgrade VM test deferred)
- **macOS / Linux Readiness:** Not tested in this Windows-only execution
