# FlerkenStudio (FAES v4.0.0) — Platform Compatibility Matrix

## 1. Platform Support Matrix

| Platform | Status | Build / Runtime Notes |
|---|---|---|
| **Windows x64** | **Built and conditionally tested** | `FlerkenStudio-0.6.0-win-x64-setup.exe`, `FlerkenStudio-0.6.0-win-x64-portable.exe`, and `FlerkenStudio.exe` built with Node `v22.24.0` + VS 2019 (`v142`). Fresh NSIS install, uninstall, portable launch, `better-sqlite3`, `node-pty`, `46` skills, and `2` helpers verified in headless/isolated runs. Binaries are **unsigned**; interactive desktop GUI & Upgrade Test B remain unverified. |
| **macOS Intel (`x64`)** | **Configured, not natively tested** | `electron-builder.yml` configures `universal` `dmg`/`zip`, hardened runtime, `entitlements.mac.plist`, and `build/notarize.cjs`; `terminalOpen.ts` implements `open -a Terminal`. Not built or tested on macOS hardware. |
| **macOS Apple Silicon (`arm64`)** | **Configured, not natively tested** | Covered by `universal` target in `electron-builder.yml`. Requires native Apple Silicon build, `Developer ID Application` signing, and notarization before public release. |
| **Linux x64** | **AppImage configured, not tested** | `electron-builder.yml` configures `AppImage` (`x64`) only. `terminal:openAtFolder` returns unsupported on `linux`. Not built or tested on Linux. |
| **Linux ARM64** | **Not configured or tested** | No `arm64`, `.deb`, or `.rpm` target configured in `electron-builder.yml`. |

## 2. Build & Runtime Prerequisites
- **Node.js engine:** `>=20 <25` (Windows native build verified on Node `v22.24.0` + npm `10.9.9`; VS 2019 `16.11.49`, MSVC `14.29.30133`, Windows SDK `10.0.19041.0`, Spectre-mitigated libs).
- **Electron & native modules:** `electron@^32.2.0`, `electron-builder@^25.1.8`, `better-sqlite3@^11.10.0`, `node-pty@^1.0.0`.
- **Python 3:** Optional at runtime; required only when opt-in `faesVerificationLedger` is enabled (`py -3` / `python3` / `python`).
