# FAES v4 — Phase 4G.11: Branded Installer Acceptance Report

**Date:** 2026-12-15  
**Repository:** `D:\FAES-V4\munder-difflin` (`faes-v4-release-checkpoint`, `9b5f58af6628a73ee5441bb1f37dcbbab55e6992`)  
**Product:** `FlerkenStudio` `0.6.0` (Windows x64)

---

## 1. Executive Summary

Tests **A (Fresh NSIS Installation)**, **C (Uninstallation & Cleanup)**, and **D (Portable Application)** **PASSED** in an isolated disposable root (`D:\FAES-V4\test-data\phase4g11-79c0b7cc`) with production `%APPDATA%\munder-difflin` untouched (`PROD_APPDATA_UNCHANGED=True`).  
Test **B (Upgrade Compatibility)** is **BLOCKED** because `%APPDATA%\munder-difflin` holds real user data, no isolated Windows VM/user profile is available, and `dist\` contains only the rebuilt FlerkenStudio binaries. Interactive desktop GUI rendering remains **NOT TESTED** in this headless session.

**Overall Verdict:** **`CONDITIONAL PASS`**

---

## 2. Environment & Preflight

- **Disk Free:** `D:` `63.6 GB`, `C:` `0.33 GB` (`TEMP`/`TMP` scoped to `D:\FAES-V4\test-data\phase4g11-79c0b7cc\tmp`).
- **Existing Production State:** `%APPDATA%\munder-difflin` present (`LastWriteTimeUtc`: `2026-12-15T04:12:06.2967743Z`); `%LOCALAPPDATA%\Programs\munder-difflin` and `FlerkenStudio` absent; `HKCU` Uninstall key absent before test.
- **Artifact SHA-256 Verification (Matches Phase 4G.10):**
  - `FlerkenStudio-0.6.0-win-x64-setup.exe`: `7E28B96244E3EC9593FFAC52D08AA7F8117F8B38F6D246FA866F9F33B4425BFC` (`MATCH=True`)
  - `FlerkenStudio-0.6.0-win-x64-portable.exe`: `1F56A5CA03AD64401D6F35DB2508E92E63A329A98F68B4A5EBC45BBF5CB29283` (`MATCH=True`)

---

## 3. Test Results

### Test A — Fresh Installation: **PASS**
- **Command:** `FlerkenStudio-0.6.0-win-x64-setup.exe /S /currentuser /D=D:\FAES-V4\test-data\phase4g11-79c0b7cc\install`
- **Exit Code:** `0`
- **Installed Identity:** `FlerkenStudio.exe` (`PE ProductName=FlerkenStudio`), `Uninstall FlerkenStudio.exe`, Start Menu shortcut `%APPDATA%\Microsoft\Windows\Start Menu\Programs\FlerkenStudio.lnk`, HKCU Uninstall key `e5973e5c-e8fa-5e33-8a5f-f543d71be48b` (`DisplayName=FlerkenStudio 0.6.0`).
- **Resources & Native Modules:** `46` skills, `faes-secret-guard.mjs,verify-ledger.py`, `TEST_A_SQLITE3_OK: 1`, `TEST_A_PTY_OK: function`.
- **Launch (`--user-data-dir=...\user-data-nsis`):** `4` `FlerkenStudio` processes alive after 7s, `harness.db` created (`HAS_DB=True`), `STDERR_EMPTY=True`.

### Test B — Upgrade Compatibility from Munder Difflin: **BLOCKED**
- **Reason:** No isolated Windows VM or disposable Windows user account is available on this host, `%APPDATA%\munder-difflin` is live user data that must not be modified, and the prior `Munder-Difflin-0.6.0-win-x64-setup.exe` is no longer in `dist\`.
- **Metadata Continuity Observed:** `in.munderdiffl.app` (`e5973e5c-e8fa-5e33-8a5f-f543d71be48b`) and `package.json` `"name": "munder-difflin"` (`%APPDATA%\munder-difflin`) are preserved, which is the prerequisite for in-place NSIS upgrade and `userData` continuity.

### Test C — Uninstallation and Cleanup: **PASS**
- **Command:** `Uninstall FlerkenStudio.exe /S` (`TEST_C_UNINSTALL_EXIT=0`).
- **Verification:** `FlerkenStudio.exe` removed (`True`), Start Menu shortcut removed (`True`), HKCU Uninstall registry key removed (`True`), `0` files remaining inside `install\`, `%APPDATA%\munder-difflin` untouched (`PROD_APPDATA_UNCHANGED=True`), and `D:\FAES-V4\test-data\phase4g11-79c0b7cc` removed (`True`).

### Test D — Portable Application: **PASS**
- **Launch (`FlerkenStudio-0.6.0-win-x64-portable.exe --user-data-dir=...\user-data-portable`):** `4` `FlerkenStudio` processes (`PE ProductName=FlerkenStudio`), `46` skills, `faes-secret-guard.mjs,verify-ledger.py`, `harness.db` created, `STDERR_EMPTY=True`, clean stop (`TEST_D_REMAINING_PROCS=0`).

### GUI & Interactive Checks: **NOT TESTED**
- Interactive desktop window rendering, `SkillsTab`, `Settings`, `GitTab`, and `Swarm Office` visual checks remain `NOT TESTED` in this headless session.

---

## 4. Next Phase

- **Next Phase:** **Phase 4G.12 — Code Signing and Release Security** (read-only assessment; requires user review/approval to proceed).
