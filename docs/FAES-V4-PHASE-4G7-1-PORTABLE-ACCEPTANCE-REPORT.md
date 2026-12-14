# FAES v4 — Phase 4G.7.1: Windows Portable Acceptance Report

**Date:** 2026-12-14  
**Repository:** `D:\FAES-V4\munder-difflin` (`faes-v4-release-checkpoint`, `5b07fba204e19ea67cd6c2c8252681d70d21fd74`)  
**Artifact Tested:** `D:\FAES-V4\munder-difflin\dist\Munder-Difflin-0.6.0-win-x64-portable.exe`

---

## 1. Environment & Preflight

- **OS / Architecture:** `Microsoft Windows NT 10.0.26300.0` (`AMD64`)
- **Disk Free (`D:`):** `63.85 GB`
- **Portable Executable Exists:** `True`
- **SHA-256:** `BEAABE85283027F954221E1CC9CB42C6395CA77D621BBDE9BF3F43C036DA1C20` (`HASH_MATCH=True`)

---

## 2. Isolated Test Setup & Launch Results

- **Disposable Test Root:** `D:\FAES-V4\test-data\portable-accept-f6318b6b`
- **Isolated User Data:** `D:\FAES-V4\test-data\portable-accept-f6318b6b\user-data`
- **Launch Command:** `Munder-Difflin-0.6.0-win-x64-portable.exe --user-data-dir=D:\FAES-V4\test-data\portable-accept-f6318b6b\user-data`
- **Launcher PID:** `14532`
- **Extracted Runtime:** `C:\Users\HOME\AppData\Local\Temp\3NSnz7ly6C1xcFxtMpUhbQ82cje\Munder Difflin.exe`
- **Running Processes:** `4` (`PORTABLE_CHILD_COUNT=4`)
- **Stderr:** Empty (`STDERR_EMPTY=True`)
- **Isolated User-Data Initialization:** `18` entries created, including `harness.db` (`HAS_HARNESS_DB=True`).

---

## 3. Packaged Resource & Native Module Verification

| Check | Result | Evidence |
|---|---|---|
| 46 skills (29 FAES + 17 Munder Difflin) | **PASS** | `PORTABLE_SKILLS_COUNT=46` in extracted `resources\skills` |
| Helper scripts | **PASS** | `faes-secret-guard.mjs,verify-ledger.py` in extracted `resources\faes-scripts` |
| `better-sqlite3` | **PASS** | `harness.db` initialized at runtime (`HAS_HARNESS_DB=True`) |
| `node-pty` (from extracted portable temp dir) | **NOT TESTED** | Standalone `ELECTRON_RUN_AS_NODE=1` probe produced no captured stdout from extracted temp exe (verified earlier on `dist\win-unpacked\Munder Difflin.exe`) |
| Interactive GUI window & Settings persistence | **NOT TESTED** | Headless session; no interactive desktop input/screenshot capability |

---

## 4. Shutdown & Cleanup

- Terminated only the test portable launcher (`PID 14532`) and its extracted `Munder Difflin.exe` process tree (`REMAINING_PORTABLE_PROCS=0`).
- Removed `D:\FAES-V4\test-data\portable-accept-f6318b6b` (`CLEANUP_REMOVED_TEST_ROOT=True`).

---

## 5. Final Verdict

**`CONDITIONAL PASS`** — Portable executable hash matches, self-extracts cleanly, launches 4 Electron processes with zero `stderr` errors, initializes `harness.db` in an isolated `--user-data-dir`, exposes all `46` skills and both FAES helper scripts, and cleans up with zero remaining processes; interactive GUI rendering and Settings persistence remain `NOT TESTED` in this headless session.

- **Next Phase:** **Phase 4G.7.2 — Windows NSIS Installer Acceptance Testing** (requires user approval to proceed).
