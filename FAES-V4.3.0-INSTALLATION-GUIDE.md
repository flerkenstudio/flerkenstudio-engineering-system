# FlerkenStudio FAES v4.3.0 — Windows Installation Guide

## 1. System Requirements

- **OS:** Windows 11 x64 (Windows 10 x64 compatible)
- **Optional Scanner Runtime:** Python 3.12 (for isolated NVIDIA SkillSpector `v2.14.0` virtual environment) or WSL2 with `skillspector` on PATH

---

## 2. Verify Download Integrity

Before running the installer or portable executable, verify its SHA-256 checksum against `FAES-V4.3.0-SHA256SUMS.txt`:

```powershell
Get-FileHash .\FlerkenStudio-0.6.0-win-x64-setup.exe -Algorithm SHA256
Get-FileHash .\FlerkenStudio-0.6.0-win-x64-portable.exe -Algorithm SHA256
```

Expected hashes:
- `FlerkenStudio-0.6.0-win-x64-setup.exe`: `1F83C0693A1BF3CF279388A91D880A2E8F66FB352C7EB419DDFA1732179CA77D`
- `FlerkenStudio-0.6.0-win-x64-portable.exe`: `ADD20674BE0FFFA716732991CB2EA4B75FF28C29226656983814CE1F927200E2`

---

## 3. Install or Run FlerkenStudio

> **SmartScreen Notice:** Windows installers are currently unsigned. Windows SmartScreen or Defender may display a warning when downloading or launching the application.

- **Installer:** Run `FlerkenStudio-0.6.0-win-x64-setup.exe` and follow the NSIS setup wizard.
- **Portable:** Run `FlerkenStudio-0.6.0-win-x64-portable.exe` directly without installation.
- **User Data:** Stored under `%APPDATA%\munder-difflin` (`appId: in.munderdiffl.app`).

---

## 4. Optional: Provision NVIDIA SkillSpector v2.14.0

SkillSpector scanning is optional. FAES never downloads Python packages automatically. To enable active skill scanning on Windows:

```powershell
py -3.12 -m venv "%APPDATA%\munder-difflin\skillspector-venv"
"%APPDATA%\munder-difflin\skillspector-venv\Scripts\pip.exe" install "skillspector==2.14.0"
```

Then open **Settings → FAES Security** in FlerkenStudio and click **Check Runtime** to confirm `Ready (windows-venv)`.

- **WSL2 Fallback:** If `skillspector` (`v2.14.0`) is installed in your default WSL2 distribution, FAES detects `wsl.exe` automatically.
- **Fail-Closed Default:** If SkillSpector is not provisioned, FAES remains fully usable and treats unavailable/incomplete scans as non-`SAFE` under `required-for-imports`.

---

## 5. Uninstall

Use **Windows Settings → Apps → Installed apps → FlerkenStudio → Uninstall**, or run `Uninstall FlerkenStudio.exe` in the installation directory.
