# FlerkenStudio (FAES v4.0.0 · App v0.6.0) — Upgrade & Data Preservation Guide

## 1. Identity Compatibility
FlerkenStudio `0.6.0` (FAES `4.0.0`) preserves the internal application identity of **Munder Difflin** so existing user profiles remain intact:
- **`appId`:** `in.munderdiffl.app` (preserved in `electron-builder.yml`)
- **`package.json` `"name"`:** `munder-difflin` (preserved)
- **Electron `userData` Directory:** `%APPDATA%\munder-difflin` (`harness.db`, `config.json`, `model-catalog.json`, `floor-numbers.json`)
- **Deep-Link & Internal Contracts:** `munderdifflin://`, `\\.\pipe\munder-difflin-*`, `~/.codex/*/munder-difflin`

## 2. Verification Status Notice
> [!IMPORTANT]
> **Upgrade Compatibility Test B remains `BLOCKED`** in Phase 4G.11 because no disposable Windows VM/user profile was available on the build host to run a live Munder Difflin → FlerkenStudio upgrade without risking existing `%APPDATA%\munder-difflin` data. Back up your user data before upgrading.

## 3. Recommended Upgrade Procedure
1. **Close Munder Difflin completely** (confirm no `Munder Difflin.exe` processes remain).
2. **Back up `%APPDATA%\munder-difflin`** and your Hive/project directories before installing:
   ```powershell
   Copy-Item "$env:APPDATA\munder-difflin" "$env:USERPROFILE\Desktop\munder-difflin-backup" -Recurse
   ```
3. Verify the SHA-256 hash of `FlerkenStudio-0.6.0-win-x64-setup.exe` against [FAES-V4-SHA256SUMS.txt](./FAES-V4-SHA256SUMS.txt).
4. Run `FlerkenStudio-0.6.0-win-x64-setup.exe`.
5. Launch FlerkenStudio and confirm your existing settings, projects, and `harness.db` history are present.

## 4. Rollback
If you need to revert:
1. Uninstall FlerkenStudio via `Uninstall FlerkenStudio.exe`.
2. Restore your backed-up `%APPDATA%\munder-difflin` folder if needed.
3. Reinstall the prior Munder Difflin `0.6.0` build or check out commit `5b07fba204e19ea67cd6c2c8252681d70d21fd74`.
