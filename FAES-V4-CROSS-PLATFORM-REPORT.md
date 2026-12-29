# FAES v4 — Cross-Platform Expansion & Audit Report

**Date:** 2026-12-16  
**Product:** FlerkenStudio (`munder-difflin` `0.6.0`, App ID `in.munderdiffl.app`)  
**Host Environment:** Windows 11 x64 (`win32`)

---

## 1. Cross-Platform Architecture Audit (Static Inspection)

Inspected `electron-builder.yml`, `package.json`, `src/main/shellEnv.ts`, `src/main/electronPaths.ts`, and native dependencies:

- **Electron & Packaging Targets (`electron-builder.yml`):**
  - **macOS (`mac`):** Configured for `dmg` + `zip` (`arch: [universal]`), `hardenedRuntime: true`, `entitlements: build/entitlements.mac.plist`, best-effort notarization hook `afterSign: build/notarize.cjs`, `icon: build/icon.icns`, and TCC usage descriptions.
  - **Linux (`linux`):** Configured for `AppImage` (`arch: [x64]`), `category: Development`, `icon: build/icon.png`.
  - **Windows (`win`):** Configured for `nsis` + `portable` (`arch: [x64]`), `icon: build/icon.ico`.
- **Native Dependencies (`package.json`):**
  - `better-sqlite3` (`^11.10.0`) and `node-pty` (`^1.0.0`) require platform-specific native rebuilds (`electron-rebuild` / `electron-builder install-app-deps`) on each target OS/architecture.
- **Platform-Specific Code Paths:**
  - `src/main/shellEnv.ts` branches cleanly on `process.platform === 'win32'` (`where` + `pickWindowsWhereCandidate()` + Windows fallback paths) vs POSIX (`refreshShellPath()` + `findCommandOnPath()` + `commonBinDirs()`).
  - `src/main/terminalOpen.ts` branches on `win32` (`wt.exe` / `cmd.exe`), `darwin` (`Terminal.app` / `open`), and `linux` (`x-terminal-emulator` / terminal fallbacks).
  - `src/main/faesHelpers.ts` and `src/main/skills.ts` use `path.join` / `process.resourcesPath` cleanly across platforms.

---

## 2. macOS Verification

- **Build (`npm run dist:mac`):** **BLOCKED** — No macOS host or Apple Developer signing/notarization environment is available on this Windows 11 x64 machine.
- **Runtime / GUI / Security / Terminal / Native `node-pty` + `better-sqlite3`:** **BLOCKED** — Not executed on macOS.

---

## 3. Linux Verification

- **Build (`npm run dist:linux`):** **BLOCKED** — No Linux host/container runtime is available in this Windows 11 x64 environment.
- **Runtime / GUI / Security / Terminal / Native `node-pty` + `better-sqlite3`:** **BLOCKED** — Not executed on Linux.

---

## 4. Remaining Cross-Platform Work

1. Run `npm run typecheck`, `npm test`, and `npm run dist:mac` on an Apple Silicon / Intel macOS host, verifying `FlerkenStudio.app`, TCC folder grants, `node-pty` / `better-sqlite3` loading, and macOS code signing/notarization.
2. Run `npm run typecheck`, `npm test`, and `npm run dist:linux` on Ubuntu/Fedora x64, verifying `AppImage` launch, sandbox/AppArmor behavior, `node-pty` / `better-sqlite3` loading, and terminal emulator fallback.
