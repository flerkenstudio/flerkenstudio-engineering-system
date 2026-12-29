# FlerkenStudio (FAES v4.0.0 · App v0.6.0) — Windows Installation Guide

## 1. System Requirements (Windows x64)
- **OS:** Windows 10 / Windows 11 (x64 `AMD64`).
- **Optional Runtime Dependencies:**
  - **Python 3** (`py -3` / `python3` / `python`): required only if you enable the opt-in **FAES Verification Ledger**.
  - **Windows Terminal (`wt.exe`)**: preferred for `terminal:openAtFolder`; falls back automatically to `cmd.exe` if unavailable.
  - **CLI Agent Engines** (Claude Code, Codex, Gemini CLI, etc.): configured with your own accounts/keys.

## 2. Important Notice: Unsigned Binaries
> [!WARNING]
> The current Windows x64 builds (`FlerkenStudio-0.6.0-win-x64-setup.exe`, `FlerkenStudio-0.6.0-win-x64-portable.exe`, and `FlerkenStudio.exe`) are **unsigned (`NotSigned`)**.
> Windows SmartScreen may display an unrecognized-publisher warning. Always verify the SHA-256 checksum against `FAES-V4-SHA256SUMS.txt` before running any installer or portable executable.

## 3. Verify SHA-256 Checksum Before Launch
```powershell
Get-FileHash .\FlerkenStudio-0.6.0-win-x64-setup.exe -Algorithm SHA256
Get-FileHash .\FlerkenStudio-0.6.0-win-x64-portable.exe -Algorithm SHA256
```
Compare the output against [FAES-V4-SHA256SUMS.txt](./FAES-V4-SHA256SUMS.txt).

## 4. NSIS Installer (`FlerkenStudio-0.6.0-win-x64-setup.exe`)
1. Run `FlerkenStudio-0.6.0-win-x64-setup.exe` (supports per-user installation and custom directory selection).
2. Silent installation (for automated/isolated deployments):
   ```powershell
   .\FlerkenStudio-0.6.0-win-x64-setup.exe /S /currentuser /D=C:\Path\To\FlerkenStudio
   ```
   *(Note: `/D=` must be the final argument and unquoted.)*
3. Launch **FlerkenStudio** from the Start Menu shortcut or `FlerkenStudio.exe`.

## 5. Portable Executable (`FlerkenStudio-0.6.0-win-x64-portable.exe`)
- Run `FlerkenStudio-0.6.0-win-x64-portable.exe` directly with no installation step.
- To test with an isolated profile without touching your existing data:
  ```powershell
  .\FlerkenStudio-0.6.0-win-x64-portable.exe --user-data-dir="D:\Temp\FlerkenStudioTestProfile"
  ```

## 6. User-Data Location & Uninstallation
- **User Data (`userData`):** Stored under `%APPDATA%\munder-difflin` (`harness.db`, `config.json`, `floor-numbers.json`, `model-catalog.json`) to preserve compatibility with existing Munder Difflin profiles.
- **Uninstallation:** Run `Uninstall FlerkenStudio.exe` (or use Windows *Apps & features*). Silent uninstall: `Uninstall FlerkenStudio.exe /S`. Uninstalling removes application binaries and shortcuts while preserving user data.
