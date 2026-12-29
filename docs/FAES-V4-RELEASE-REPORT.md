# FlerkenStudio (FAES v4.0.0) — Release Report

**Product:** FlerkenStudio (`0.6.0`, FAES `4.0.0`)  
**Integration repository:** `D:\FAES-V4\munder-difflin` (`faes-v4-release-checkpoint`, upstream baseline `2108cc7d71778a271b466b8ba57615445a145263`)  
**Canonical FAES repository:** `https://github.com/flerkenstudio/flerkenstudio-engineering-system`  
**Preserved Identity:** `package.json` `"name": "munder-difflin"`, `appId: in.munderdiffl.app`, `%APPDATA%\munder-difflin` `userData`  
**Current Readiness:** **CONDITIONALLY READY** (for controlled internal Windows x64 testing; **NOT READY** for public external distribution until Authenticode signing, interactive GUI verification, and Upgrade Test B are completed)

---

## 1. Architecture & Selective Reuse
FlerkenStudio integrates canonical FAES v4 capabilities into the Munder Difflin Electron runtime while preserving upstream architecture and avoiding duplicate subsystems:
- **Reused directly:** `HiveManager`, `MemoryManager` / `kg-core.cjs`, `HookServer`, `ControlRegistry`, `spawnAgentCore`, `PtyManager`, `IntegrationBroker`, `listLocalSkills()`, `copyBundledSkillTrees()`, `OfficeFloor.tsx`, `SkillsTab.tsx`, `SettingsModal.tsx`, `GitTab.tsx`.
- **No duplicate systems:** Zero duplicate skill loaders, task engines, messaging buses, memory stores, terminal managers, or hook servers were introduced.

## 2. Integrated Capabilities
- **46 Bundled Skills (0 collisions):** `29` canonical FAES v4 skills + `17` Munder Difflin built-in skills (`project > user > bundled` precedence; `'faes'` provenance on canonical FAES bundled skills).
- **Opt-In Secret Guard (`faesSecretGuard`, default `false`):** Main-process `PreToolUse` gate running `faes-secret-guard.mjs --staged --json` (`execFile`, `shell: false`) against trusted agent `cwd`s, emitting bounded/redacted/deduplicated `faes:guardBlocked` events to Swarm Office.
- **Opt-In Verification Ledger (`faesVerificationLedger`, default `false`):** Explicit user-initiated `faes:verifyLedger` IPC in `GitTab.tsx` running `verify-ledger.py` against allowlisted ledger paths inside authorized `projects`/`worktrees` roots.
- **Windows Terminal Dispatch (`src/main/terminalOpen.ts`):** `win32` uses `wt.exe -d <auth.path>` (`shell: false`) with `ENOENT` fallback to `cmd.exe /c start '' cmd.exe`; `darwin` uses `open -a Terminal`; `linux` returns unsupported.
- **Localization:** Synchronized `en.json` and `zh-CN.json` (`test/i18n-god-name.test.cjs`: `9/9`).

## 3. Verified Build & Acceptance Summary
- **Windows x64 Build (`npm run dist:win`):** Exit `0` (`FlerkenStudio-0.6.0-win-x64-setup.exe`, `FlerkenStudio-0.6.0-win-x64-portable.exe`, `FlerkenStudio.exe`; `46` skills, `2` helpers, `better-sqlite3` & `node-pty` loaded).
- **Installer & Portable Acceptance (Phase 4G.11):** Fresh NSIS install **PASS**, Uninstall **PASS**, Portable **PASS**; Upgrade Compatibility (Test B) **BLOCKED**; Interactive desktop GUI **NOT TESTED**; Windows binaries **NotSigned**.
- **Licensing:** Upstream MIT (`LICENSE`) and LimeZu pixel-art (`LICENSE-ASSETS`, `ATTRIBUTION.md`) notices preserved.
