# FAES v4.1 — Phase 18: Upgrade Test Plan (`Munder Difflin 0.6.0` → `FlerkenStudio 0.6.0`)

**Status:** Ready for execution in a disposable Windows VM/profile (**do not execute on host `HOME` profile**).

1. **Install Baseline:** In the disposable VM, run `Munder-Difflin-0.6.0-win-x64-setup.exe /S /currentuser /D=C:\Test\App`. Verify `Munder Difflin.exe` and HKCU Uninstall `e5973e5c-e8fa-5e33-8a5f-f543d71be48b`.
2. **Seed Synthetic Data:** Launch baseline app, complete onboarding with a disposable folder, create synthetic `config.json` settings + `harness.db` data, record file hashes/counts, then close the app cleanly (`0` processes).
3. **Run Upgrade:** Execute `FlerkenStudio-0.6.0-win-x64-setup.exe /S /currentuser /D=C:\Test\App`.
4. **Verify Continuity:** Confirm `FlerkenStudio.exe` replaces/updates the install, single HKCU Uninstall entry (`e5973e5c-e8fa-5e33-8a5f-f543d71be48b` → `FlerkenStudio 0.6.0`), `%APPDATA%\munder-difflin\config.json` & `harness.db` preserved, `46` skills + `2` helpers intact, and app launches with FlerkenStudio branding.
5. **Verify Uninstall & Rollback:** Run `Uninstall FlerkenStudio.exe /S`; confirm app binaries/shortcuts/registry removed while `%APPDATA%\munder-difflin` remains intact. Rollback: snapshot revert in VM (or restore backed-up `%APPDATA%\munder-difflin` + reinstall baseline).
