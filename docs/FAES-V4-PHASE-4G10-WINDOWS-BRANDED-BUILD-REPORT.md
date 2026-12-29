# FAES v4 — Phase 4G.10: Windows Branded Build Report

**Date:** 2026-12-15  
**Repository:** `D:\FAES-V4\munder-difflin` (`faes-v4-release-checkpoint`, `420ae9d728bc43f4b039f6f801419424493858c3`)  
**Backup Verified:** `D:\FAES-V4\munder-difflin-backup-20261214-151800`

---

## 1. Pre-Build & Build Execution

- **Node.js / Tools:** Node `v22.24.0`, VS 2019 Build Tools `16.11.49` (`vcvars64.bat`), `TEMP`/`TMP` on `D:` (`63.85 GB` free), `GOMAXPROCS=2` (preventing Windows `errno=1455` virtual-memory commit exhaustion during `esbuild` bundling).
- **Command:** `npm run dist:win`
- **Exit Code:** `0` (`Duration: 4m28s`)
- **Stages:**
  - `validate-faes-packaging.cjs`: `[validate-faes-packaging] OK: 17 Munder Difflin + 29 FAES skills (46 total), 2 helper scripts verified.`
  - `electron-vite build`: `out/main/index.js` (`1,773.47 kB`), `out/preload/index.js` (`66.03 kB`), renderer (`2810 modules transformed`).
  - `electron-builder --win`: rebuilt/verified `better-sqlite3` & `node-pty` (`electron=32.3.3 arch=x64`), packaged `dist\win-unpacked\FlerkenStudio.exe`, built `nsis` and `portable` targets (unsigned: `no signing info identified, signing is skipped signHook=false cscInfo=null`).

---

## 2. Generated Branded Artifacts & SHA-256 Hashes

| Artifact | Size (bytes) | SHA-256 | PE `ProductName` |
|---|---:|---|---|
| `D:\FAES-V4\munder-difflin\dist\FlerkenStudio-0.6.0-win-x64-setup.exe` | `134,598,803` | `7E28B96244E3EC9593FFAC52D08AA7F8117F8B38F6D246FA866F9F33B4425BFC` | `FlerkenStudio` |
| `D:\FAES-V4\munder-difflin\dist\FlerkenStudio-0.6.0-win-x64-setup.exe.blockmap` | `139,906` | `6DFBFDBDC9CA3DC9A5BB2B3B9F793A705530BA66C528AF56238D85480AABEF49` | — |
| `D:\FAES-V4\munder-difflin\dist\FlerkenStudio-0.6.0-win-x64-portable.exe` | `134,388,262` | `1F56A5CA03AD64401D6F35DB2508E92E63A329A98F68B4A5EBC45BBF5CB29283` | `FlerkenStudio` |
| `D:\FAES-V4\munder-difflin\dist\win-unpacked\FlerkenStudio.exe` | `186,298,880` | `C8268B98B8AD3559EBB665D618684F8ED6A94B29982E7BBE570B5DD6DBDF5415` | `FlerkenStudio` |

---

## 3. Packaged Verification & Headless Smoke Test

- **`app.asar` Identity & Code Checks:**
  - `package.json` `"name": "munder-difflin"` (`version: 0.6.0`) preserved.
  - `out\main\index.js` contains `FlerkenStudio`, `wt.exe`, `cmd.exe`, `authorizeAgentCwd`, `checkTrustedIpcSender`.
  - `out\renderer\index.html` contains `<title>FlerkenStudio</title>` and `FLERKENSTUDIO`.
- **Resources:** `PACKAGED_SKILLS=46`, `PACKAGED_SCRIPTS=faes-secret-guard.mjs,verify-ledger.py`.
- **Native Modules (`ELECTRON_RUN_AS_NODE=1` on `FlerkenStudio.exe`):** `PACKAGED_BETTER_SQLITE3_OK: 1`, `PACKAGED_NODE_PTY_OK: function`.
- **Headless Smoke Test (`--user-data-dir=<temp>`):** `APP_ALIVE_AFTER_6S=True` (`4` `FlerkenStudio` processes), `STDERR_EMPTY=True`, `HAS_HARNESS_DB=True`; temp directory removed cleanly.
- **Not Tested:** Interactive desktop GUI window rendering & shortcut creation (covered in Phase 4G.11).

---

## 4. Verdict & Next Phase

- **Verdict:** **`CONDITIONAL PASS`** — Branded **FlerkenStudio** Windows x64 installer, portable executable, `FlerkenStudio.exe`, preserved `munder-difflin` userData identity, `46` skills, `2` helpers, native modules, and headless launch verified; binaries remain unsigned and installer/portable/upgrade acceptance runs in Phase 4G.11.
- **Next Phase:** **Phase 4G.11 — Branded Installer Acceptance** (requires user approval to proceed).
