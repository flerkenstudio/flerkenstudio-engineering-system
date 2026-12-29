# FAES v4 — Windows Release Report

**Date:** 2026-12-16  
**Product:** FlerkenStudio (`munder-difflin` `0.6.0`, App ID `in.munderdiffl.app`)  
**Target Platform:** Windows 11 x64 (`win32` / `x64`)  
**Target Release Branch:** `faes/v4/main` (`a5f68b9e3` + local uncommitted stabilization changes)

---

## 1. Release Artifacts & SHA-256 Checksums

Built via `npm run dist:win` (`node tools/validate-faes-packaging.cjs && npm run build && electron-builder --win`):

| Artifact | Path | Size (bytes) | SHA-256 | Signature Status |
|---|---|---|---|---|
| Unpacked App | `dist\win-unpacked\FlerkenStudio.exe` | `186,298,880` | `25C2AB1B8B6EE19078123BAC97A60BA7BD38F3E59D9CC5F28F49B6914FD96FFA` | `NotSigned` |
| NSIS Installer | `dist\FlerkenStudio-0.6.0-win-x64-setup.exe` | `134,603,003` | `530AEEA189B6E72155A8CEE579EE50863E5B3CD2F510A5E50242256F437AA705` | `NotSigned` |
| Portable Executable | `dist\FlerkenStudio-0.6.0-win-x64-portable.exe` | `134,392,485` | `386E9A7944A879D93DDD31CD4D853E1CC8AD89061CA73654DDAAA281029F7EB` | `NotSigned` |

---

## 2. Code Signing Audit

- Checked via PowerShell `Get-AuthenticodeSignature` on all three artifacts above:
  - **Status:** `NotSigned` (`SignerCertificate`: none; no EV/OV Windows Authenticode certificate or timestamp server is configured in `electron-builder.yml` or environment).
- **Remaining Signing Requirements for Public Windows Distribution:**
  1. Provision a valid Windows Authenticode code-signing certificate (OV/EV or Azure Trusted Signing).
  2. Configure `CSC_LINK` / `CSC_KEY_PASSWORD` (or `win.signtoolOptions` / Azure Trusted Signing) and an RFC 3161 timestamp server in CI before running `npm run dist:win`.
  3. Re-verify `Get-AuthenticodeSignature` reports `Valid`.

---

## 3. System Requirements

- **OS:** Windows 10 / Windows 11 (x64)
- **Runtime:** Bundled Electron `32.3.3` (Node.js `22.x` ABI, native `better-sqlite3` and `node-pty` pre-rebuilt inside `dist\win-unpacked\resources\app.asar.unpacked`)
- **Optional External Tools:**
  - `git` on `PATH` (for Git tab, worktree isolation, and Secret Guard)
  - `python` (`3.x`) on `PATH` (for FAES Verification Ledger `verify-ledger.py`)
  - At least one supported coding CLI (`claude`, `codex`, `gemini`, `opencode`, etc.) authenticated by the user

---

## 4. Installation, Upgrade & Uninstallation Guide

- **Portable:** Run `FlerkenStudio-0.6.0-win-x64-portable.exe` directly.
- **Installer (NSIS):** Run `FlerkenStudio-0.6.0-win-x64-setup.exe` (per-user install by default, `oneClick: false`, `allowToChangeInstallationDirectory: true`).
  - **Isolated Install & Uninstall Verified:** Silent install (`FlerkenStudio-0.6.0-win-x64-setup.exe /S /D=D:\FAES-V4\test-data\nsis-install-test` with `TEMP`/`TMP` on `D:`) exited `0` (`FlerkenStudio.exe` present); silent uninstall (`Uninstall FlerkenStudio.exe /S`) exited `0` (`FlerkenStudio.exe` removed cleanly). Note: when `C:` had `< 0.5 GB` free, default `%TEMP%` extraction aborted with exit code `2` until `TEMP` was pointed to `D:`. Interactive upgrade from `Munder-Difflin-0.6.0-win-x64-setup.exe` was not executed.
  - Unpacked `FlerkenStudio.exe` launch/window/shutdown (`Main Office`, `Leftover=0`) was verified with an isolated `--user-data-dir`.
- **Upgrade:** Run the newer `FlerkenStudio-0.6.0-win-x64-setup.exe` over the existing per-user installation; user configuration in `%APPDATA%\munder-difflin\config.json` is preserved and normalized on read.
- **Uninstall:** Use Windows *Settings → Apps → Installed apps → FlerkenStudio → Uninstall* (runs `Uninstall FlerkenStudio.exe`); user data in `%APPDATA%\munder-difflin` is preserved unless manually removed.

---

## 5. Provider Setup & Authentication Guide

1. Open **Add Agent** (or **Settings → Prerequisites**) to inspect detected CLIs.
2. Install your preferred CLI (e.g. `npm install -g @anthropic-ai/claude-code`, `npm install -g @openai/codex`, `npm install -g @google/gemini-cli`).
3. Authenticate in your own terminal before spawning agents (e.g., run `claude` and complete `/login`).

---

## 6. Security Limitations & Known Issues

- **Direct PTY Bypass:** Secret Guard (`faesSecretGuard`, opt-in default `false`) scans staged commits via `PreToolUse` hooks; direct interactive typing into an agent PTY terminal bypasses `PreToolUse` hooks.
- **Verification Ledger:** Opt-in (`faesVerificationLedger`, default `false`); requires `python` on `PATH` and manual trigger from the **Git** tab.
- **Windows Symlink Containment Tests:** 5 symlink-creation security tests in `test/phase1-path-auth.test.cjs` and `test/phase3-fs-hardening.test.cjs` skip on Windows without Developer Mode (`EPERM`).
- **Unsigned Binaries:** Windows SmartScreen will prompt on unsigned builds until a code-signing certificate is configured.

---

## 7. GitHub Publication Plan (Pending Explicit Approval)

- **Target Remote / Branch:** `faes` (`https://github.com/flerkenstudio/flerkenstudio-engineering-system.git`) → `v4/main`
- **Preserved Branches:** `main` (historical v3.1.0 at `12a02bd8f`) and `faes-v4-release-checkpoint` (`a5f68b9e3`). Never push to `origin`.
- **Current Uncommitted Stabilization Changes to Review Before Commit:**
  - Modified: `src/main/shellEnv.ts`, `src/renderer/src/App.tsx`, `test/terminal-automation.test.cjs`
  - Added/Updated Docs: `FAES-V4-COMPLETE-VERIFICATION-REPORT.md`, `FAES-V4-WINDOWS-RELEASE-REPORT.md`, `FAES-V4-CROSS-PLATFORM-REPORT.md`, `FAES-V4-FINAL-PROJECT-COMPLETION-REPORT.md`
  - *Note:* Pre-existing deletions/untracked `FAES-V4.1-*` files in the working tree should be reviewed with the user before staging.
- **Proposed Commit Message:** `fix(faes-v4): resolve Windows CLI shim detection, modal stacking, and terminal automation test drift`
- **Status:** Awaiting explicit user approval before any `git commit` or `git push faes`.
