# FAES v4 — Phase 4G.7.2: Windows NSIS Installer Acceptance Report

**Date:** 2026-12-14  
**Repository:** `D:\FAES-V4\munder-difflin` (`faes-v4-release-checkpoint`, `5b07fba204e19ea67cd6c2c8252681d70d21fd74`)  
**Installer Tested:** `D:\FAES-V4\munder-difflin\dist\Munder-Difflin-0.6.0-win-x64-setup.exe`

---

## 1. Environment & Preflight

- **OS / Architecture:** `Microsoft Windows NT 10.0.26300.0` (`AMD64`)
- **Disk Free:** `D:` `63.85 GB` free; `C:` `0 GB` free (`DISK_C_FREE_GB=0`)
- **Installer Exists:** `True`
- **SHA-256:** `ABBBD5BED55AA34F2A0DFB5472CFDF8F660448FE18D7C5B7143AC72032D127B8` (`HASH_MATCH=True`)
- **Production Install Check:** `%LOCALAPPDATA%\Programs\munder-difflin` absent (`PROD_INSTALL_EXISTS=False`)
- **NSIS Configuration Verified (`electron-builder.yml` L135–140):** `oneClick: false`, `perMachine: false`, `allowToChangeInstallationDirectory: true`

---

## 2. Fresh Isolated Installation

- **Initial Run Observation:** Running with default `TEMP` on `C:` (`DISK_C_FREE_GB=0`) exited with `INSTALL_EXIT_CODE=2` (insufficient space on `C:` for NSIS temp extraction).
- **Isolated `D:` `TEMP`/`TMP` Run:**
  - **Test Root:** `D:\FAES-V4\test-data\nsis-accept-0f72dae2`
  - **Install Directory:** `D:\FAES-V4\test-data\nsis-accept-0f72dae2\install`
  - **User-Data Directory:** `D:\FAES-V4\test-data\nsis-accept-0f72dae2\user-data`
  - **Exact Command:** `Munder-Difflin-0.6.0-win-x64-setup.exe /S /currentuser /D=D:\FAES-V4\test-data\nsis-accept-0f72dae2\install` (with `TEMP` & `TMP` scoped to `D:\FAES-V4\test-data\nsis-accept-0f72dae2\tmp`)
  - **Install Exit Code:** `0`
  - **Production Directory Untouched:** `PROD_INSTALL_STILL_FALSE=True`

---

## 3. Installed Application, Resources & Launch Verification

| Check | Result | Evidence |
|---|---|---|
| `Munder Difflin.exe` & `Uninstall Munder Difflin.exe` | **PASS** | `INSTALLED_EXE_EXISTS=True`, `UNINSTALLER_EXISTS=True` |
| 46 skills (29 FAES + 17 Munder Difflin) | **PASS** | `INSTALLED_SKILLS_COUNT=46` |
| Both FAES helper scripts | **PASS** | `faes-secret-guard.mjs,verify-ledger.py` |
| Native binaries present | **PASS** | `better_sqlite3.node` (`HAS_BETTER_SQLITE3_NODE=True`), `node-pty.node` (`HAS_NODE_PTY_NODE=True`) |
| Isolated launch (`--user-data-dir`) | **PASS** | `APP_ALIVE_AFTER_7S=True`, `MATCHING_PROCESS_COUNT=4`, `STDERR_EMPTY=True` |
| Database & user-data initialization | **PASS** | `HAS_HARNESS_DB=True` (`USERDATA_FILE_COUNT=18`) |
| Interactive GUI window & Settings persistence | **NOT TESTED** | Headless session; no interactive desktop input/screenshot capability |

---

## 4. Uninstall & Cleanup

- Stopped only the test `Munder Difflin.exe` processes launched from `D:\FAES-V4\test-data\nsis-accept-0f72dae2\install`.
- Executed `Uninstall Munder Difflin.exe /S`: `UNINSTALL_EXIT_CODE=0`.
- Post-uninstall directory state: `REMAINING_INSTALL_ITEMS=` (0 files remained inside `install\`, only the empty folder remained).
- Removed disposable test root `D:\FAES-V4\test-data\nsis-accept-0f72dae2`: `CLEANUP_REMOVED_TEST_ROOT=True`.

---

## 5. Final Verdict

**`CONDITIONAL PASS`** — Silent per-user NSIS installation into a custom directory, 46-skill + 2-helper + native-module packaging, isolated launch (`4` processes, `harness.db` created, empty `stderr`), silent uninstallation (`exit 0`, `0` remaining files), and full cleanup succeeded; interactive GUI rendering/persistence remain `NOT TESTED` in headless mode, and running the installer requires free temp space (initially blocked by `0 GB` free on `C:` until `TEMP`/`TMP` pointed to `D:`).

- **Next Phase:** **Phase 4G.7.3 (Upgrade tests)** or **Phase 4G.8 — GitHub Backup and Source Checkpoint** (requires user approval to proceed).
