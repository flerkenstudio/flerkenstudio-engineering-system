# FAES v4.3 — Stage H: Windows Production Build & Release Readiness Report

**Date:** 2026-12-29
**Branch:** `v4/main`
**Product Identity Preserved:** `name: munder-difflin`, `appId: in.munderdiffl.app`, `ProductName: FlerkenStudio`, `FileVersion: 0.6.0`
**Status:** **READY (Unsigned Windows x64 Build)**

---

## 1. Build Verification

- **`electron-vite build`:** Passed (`out/main/index.js` `1,824.39 kB`, `out/preload/index.js` `66.89 kB`, `out/renderer/assets/index-Bdfy8tGC.js` `13,145.02 kB`, 2,828 renderer modules).
- **`electron-builder --win --x64`:** Passed (`electronVersion: 32.3.3`, `better-sqlite3` & `node-pty` rebuilt for x64).

---

## 2. Release Artifacts, Sizes, SHA-256 Checksums & Signing Status

| Artifact | Size (bytes) | SHA-256 | Authenticode Signature | Metadata |
|---|---|---|---|---|
| `dist\win-unpacked\FlerkenStudio.exe` | `186,298,880` | `FE7C64A1AB33CA4E86DB6EA581B4472CAFF7D3BC0E7C07027E12E875A7366FC5` | `NotSigned` | `Product=FlerkenStudio`, `FileVer=0.6.0` |
| `dist\FlerkenStudio-0.6.0-win-x64-setup.exe` | `134,634,783` | `1F83C0693A1BF3CF279388A91D880A2E8F66FB352C7EB419DDFA1732179CA77D` | `NotSigned` | `Product=FlerkenStudio`, `FileVer=0.6.0` |
| `dist\FlerkenStudio-0.6.0-win-x64-portable.exe` | `134,424,264` | `ADD20674BE0FFFA716732991CB2EA4B75FF28C29226656983814CE1F927200E2` | `NotSigned` | `Product=FlerkenStudio`, `FileVer=0.6.0` |

> **Code Signing Status:** All binaries and installers are **unsigned** (`Get-AuthenticodeSignature` returns `NotSigned`; `electron-builder` skipped signing because no code-signing certificate is configured). Windows SmartScreen warnings will appear until an EV/OV Authenticode certificate is provisioned.

---

## 3. Packaged & Installer Smoke Test Evidence

Executed in isolated `D:\FAES-V4\test-data\stage-h-*` directories (never touching `%APPDATA%\munder-difflin`):
- **Unpacked `FlerkenStudio.exe`:** Launched with `--user-data-dir`, reached `MainWindowTitle: "Main Office"`, `Responding: true`, closed cleanly with `0` leftover processes.
- **NSIS Setup (`FlerkenStudio-0.6.0-win-x64-setup.exe`):** Silent install (`/S /D=...`) exited `0`, installed `FlerkenStudio.exe` and `Uninstall FlerkenStudio.exe`, silent uninstall (`/S`) removed `FlerkenStudio.exe` cleanly with `0` leftover processes.
- **GUI & Scanner Acceptance (Stage C):** Verified unavailable fail-closed state and provisioned `SkillSpector v2.14.0` scans in the packaged GUI (`stage-c-unavailable-error.png`, `stage-c-skills-overview.png`, `stage-c-skills-vuln-findings.png`, `stage-c-settings-skillspector.png`).

---

## 4. Known Limitations & Upgrade Notes

- **SkillSpector Runtime:** Optional and not bundled inside the NSIS installer; users provision an isolated Python 3.12 venv manually (documented in `Settings -> FAES Security` and `README.md`), or use WSL2 fallback.
- **In-place upgrade:** Tested clean install and uninstall; in-place upgrade over a prior signed release was not tested because no previous signed installer was deployed on this machine.
- **Offline GitHub import:** Live `github.com` skill download was blocked by offline DNS in the test environment; controlled local repository + `preActivateScan` staging was verified.
