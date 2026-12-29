# FAES v4.1 — Phase 9: Packaged Artifact & Security Verification

**Date:** 2026-12-15  
**Repository:** `D:\FAES-V4\munder-difflin` (`faes-v4-release-checkpoint`, `6b554eee874bfa0326cc9a635415f045627fd351`)  
**Verdict:** **CONDITIONAL PASS** (`NotSigned` binaries)

## 1. Compiled `app.asar` Security Verification
- **`app:openExternal` (`out\main\index.js`):** Verified `electron.ipcMain.handle("app:openExternal", createOpenExternalHandler({ checkTrustedIpcSender, openExternal: (url) => electron.shell.openExternal(url) }))` and `validateExternalUrl` (`HAS_VALIDATE_EXTERNAL_URL=true`).
- **Electron Isolation & Navigation:** `sandbox: true` (`!0`), `contextIsolation: true` (`!0`), `nodeIntegration: false` (`!1`), `will-navigate` + `setWindowOpenHandler` (`HAS_NAV_GUARD=true`), and Windows terminal dispatch (`wt.exe` + `cmd.exe`, `HAS_WIN_TERMINAL=true`) all verified in compiled `out\main\index.js`.

## 2. Resources, Identity & Signing
- **Identity Preserved:** `package.json` inside `app.asar` is `munder-difflin@0.6.0` (`appId: in.munderdiffl.app`); `PE ProductName=FlerkenStudio`.
- **Resources:** `46` skills (`dist\win-unpacked\resources\skills`) and `faes-secret-guard.mjs,verify-ledger.py` (`dist\win-unpacked\resources\faes-scripts`).
- **Signing (`Get-AuthenticodeSignature`):** `NotSigned` on `FlerkenStudio-0.6.0-win-x64-setup.exe`, `FlerkenStudio-0.6.0-win-x64-portable.exe`, and `dist\win-unpacked\FlerkenStudio.exe`.
- **Checksums:** Recorded in `docs/FAES-V4.1-WINDOWS-SHA256SUMS.txt`.
