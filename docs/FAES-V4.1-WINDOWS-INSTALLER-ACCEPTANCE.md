# FAES v4.1 — Windows Installer, Portable & Upgrade Acceptance

## 1. Windows NSIS Installer (`dist/FlerkenStudio-0.6.0-win-x64-setup.exe`)
- **Build Result:** **PASS** (`134,630,298` bytes, `SHA256: 82EF7E0CE97AB77900219EC4DFD2C83587F7CF3D1F9F84B779121BC2638D0128`, `NotSigned`).
- **Fresh Installation & Uninstall:** **BLOCKED** — No disposable Windows VM is available; running the per-user NSIS installer on the host modifies `HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall`, Start Menu shortcuts, and `munderdiffl://` protocol registration.

## 2. Portable Executable (`dist/FlerkenStudio-0.6.0-win-x64-portable.exe`)
- **Build Result:** **PASS** (`134,419,782` bytes, `SHA256: BC3415F2E572FFFCE1D1AB002E93488335171D6ED4EE8593739A6119B53DF7A8`, `NotSigned`).
- **Launch Check:** **PASS** — Launched with isolated `--user-data-dir` and remained alive (`Portable alive after 8s: True`).
- **Unpacked Binary (`dist/win-unpacked/FlerkenStudio.exe`):** **PASS** — Launched with isolated `--user-data-dir` and stayed alive (`ALIVE!`), executing main-process startup (`[updater] first run of 0.6.0`).

## 3. Upgrade Compatibility (`Munder Difflin 0.6.0` → `FlerkenStudio 0.6.0`)
- **Status:** **BLOCKED** — Previous installer `dist/archive-prev-0.6.0/Munder-Difflin-0.6.0-win-x64-setup.exe` is preserved, and compatibility contracts (`appId: in.munderdiffl.app`, `name: munder-difflin`, `munderdiffl://`, `window.cth`) are verified unchanged in config/code, but end-to-end installer-over-installer migration requires a disposable Windows VM.
