# FAES v4 — Platform Compatibility & Prerequisites

## 1. Runtime & Build Environment (Inspected)
- **Node.js engine:** `>=20 <25` (verified on Windows host with `v24.19.0`, `npm 11.17.0`).
- **Electron & native modules:** `electron@^32.2.0`, `electron-builder@^25.1.8`, `better-sqlite3@^11.10.0`, `node-pty@^1.0.0`.
- **System Python 3:** Optional at runtime; required only when opt-in `faesVerificationLedger` is enabled and invoked (`py -3` / `python3` / `python`). Missing Python 3 returns `status: 'python-unavailable'`.

## 2. Platform Test Status

| Platform | Runtime Verification Performed | Known Platform Notes |
|---|---|---|
| **Windows x64** | `typecheck`, `validate-faes-packaging.cjs`, `i18n-god-name`, Phases 1–4E (`91` passed, `0` failed), live `faes-secret-guard.mjs` (4D.3.5), live `verify-ledger.py` via `py -3` (4D.4.8). | Symlink/junction tests pass with Developer Mode (`DeveloperMode: 1`) outside restricted sandbox ACL; `terminal:openAtFolder` (`open -a Terminal`) tested via mocked `spawn` only. |
| **macOS (universal)** | Not executed locally. CI (`ci.yml`) targets `macos-latest` (Node 20) for `typecheck`, `check:links`, and `build`. | Requires Xcode Command Line Tools + optional Apple Developer ID signing / notarization env vars for distribution. |
| **Linux x64** | Not executed locally. `fs-path-containment.test.cjs` POSIX shell shim test (`1` test) skipped on Windows. | Requires standard C/C++ toolchain (`build-essential`, `python3`, `make`) for native `node-pty` / `better-sqlite3` rebuilds and `AppImage` packaging. |

## 3. Native Build Prerequisites (Per Platform)
- **Windows:** Visual Studio C++ Build Tools (Desktop development with C++), Windows 10/11 SDK (detected `10.0.26100.0` locally), Python 3 for `node-gyp` (`py -3` detected locally). Note: `cl.exe`/`msbuild.exe` must be on `PATH` (Visual Studio Developer Command Prompt) before running `npm ci` / `electron-rebuild`.
- **macOS:** Xcode Command Line Tools (`xcode-select --install`), Python 3.
- **Linux:** `gcc`/`g++`, `make`, `python3`, `libx11-dev` / standard Electron AppImage build tools.
