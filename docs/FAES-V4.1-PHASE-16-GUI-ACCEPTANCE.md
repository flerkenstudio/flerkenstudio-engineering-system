# FAES v4.1 — Phase 16: Interactive Windows GUI Acceptance

**Date:** 2026-12-15  
**Status:** **`NOT TESTED`** (Antigravity session lacks interactive desktop GUI automation/screenshot capability)

## Manual Walkthrough Instructions (For User)
Launch the packaged v4.1 app with an isolated test profile (never touching `%APPDATA%\munder-difflin`):
```powershell
& "D:\FAES-V4\munder-difflin\dist\win-unpacked\FlerkenStudio.exe" --user-data-dir="D:\FAES-V4\test-data\faes-v41-gui-test"
```

### Checklist (13 Items)
1. **Launch:** App starts without crash dialog (`NOT TESTED`).
2. **Branding & Title:** Window title & splash show **FlerkenStudio** (`NOT TESTED`).
3. **Renderer:** Main window renders cleanly with no blank screen or DevTools console errors (`NOT TESTED`).
4. **Navigation:** Switching between main tabs/views works (`NOT TESTED`).
5. **SkillsTab:** `46` skills visible (`29` FAES + `17` Munder Difflin) (`NOT TESTED`).
6. **Provenance & Filters:** `FAES` badge appears only on the 29 FAES skills; source filters work (`NOT TESTED`).
7. **Settings Load:** Settings modal loads cleanly (`NOT TESTED`).
8. **FAES Toggles Default OFF:** `faesSecretGuard` and `faesVerificationLedger` are independent and default disabled (`NOT TESTED`).
9. **Staged Save:** Changes stay staged until Save and persist across restart (`NOT TESTED`).
10. **GitTab & Verify Ledger:** Action gated when disabled; works cleanly on a disposable Git repo when enabled (`NOT TESTED`).
11. **Windows Terminal Dispatch:** `terminal:openAtFolder` opens `wt.exe` (or `cmd.exe`) in an authorized folder (`NOT TESTED`).
12. **Close / Reopen:** Window closes cleanly (`0` leftover processes) and reopens with persisted state (`NOT TESTED`).
13. **Error Handling:** No broken controls or unhandled errors (`NOT TESTED`).

**Capture:** Screenshots of Main/Swarm Office, `SkillsTab` (FAES filter), `Settings`, `GitTab`, plus `D:\FAES-V4\test-data\faes-v41-gui-test\updater.log` and any DevTools console errors.
