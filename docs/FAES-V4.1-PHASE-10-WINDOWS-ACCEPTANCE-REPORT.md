# FAES v4.1 — Phase 10: Windows Acceptance Report

**Date:** 2026-12-15  
**Test Root:** `D:\FAES-V4\test-data\phase4g-v41-acceptance-88d94974` (cleaned up: `CLEANUP_REMOVED=True`)  
**Verdict:** **CONDITIONAL PASS** (Tests A–C **PASS**; Test D live headless IPC **NOT TESTED**, covered by `phase2-ipc-auth.test.cjs`)

- **Test A (Fresh NSIS Install):** **PASS** (`exit 0`, `FlerkenStudio.exe`, `ProductName=FlerkenStudio`, `Uninstall FlerkenStudio.exe`, `FlerkenStudio.lnk`, HKCU `e5973e5c-e8fa-5e33-8a5f-f543d71be48b`, `46` skills, `2` helpers, `TEST_A_SQLITE3_OK=1`, `TEST_A_PTY_OK=function`, `4` procs, `harness.db`, `STDERR_EMPTY=True`).
- **Test B (Uninstall):** **PASS** (`exit 0`, `EXE_REMOVED=True`, `LNK_REMOVED=True`, `REG_REMOVED=True`, `0` residual files).
- **Test C (Portable):** **PASS** (`4` procs, `46` skills, `2` helpers, `harness.db`, `STDERR_EMPTY=True`, `PROD_APPDATA_UNCHANGED=True`).
- **Test D (S-01 Runtime IPC):** **NOT TESTED** in headless binary; verified compiled in `app.asar` (Phase 9) and unit-tested (`10/10` in `phase2-ipc-auth.test.cjs`).
