# FAES v4 — Phase 4G.13: macOS and Linux Platform Readiness Assessment

**Date:** 2026-12-15  
**Repository:** `D:\FAES-V4\munder-difflin` (`faes-v4-release-checkpoint`, `9b5f58af6628a73ee5441bb1f37dcbbab55e6992`)  
**Product:** `FlerkenStudio` `0.6.0`  
**Mode:** Strictly read-only assessment on Windows x64. Zero macOS or Linux builds executed.

---

## 1. Executive Summary

- **macOS (Intel & Apple Silicon):** **Configured, NOT READY for claimed release support** — `electron-builder.yml` configures universal `dmg`/`zip`, hardened runtime, `entitlements.mac.plist`, and `build/notarize.cjs`, and `terminalOpen.ts` implements `open -a Terminal`, but no macOS `dist:mac` packaging, native `better-sqlite3`/`node-pty` universal build, signing/notarization, or runtime tests were executed on macOS hardware.
- **Linux (x64 & ARM64):** **Partially configured (`x64 AppImage` only), NOT READY for claimed release support** — `electron-builder.yml` configures `AppImage` (`x64`) only (no `arm64`, `.deb`, or `.rpm`), `terminalOpen.ts` explicitly returns unsupported for `linux`, and no Linux build or native runtime tests were executed.

**Overall Verdict:** **`NOT READY`** (for macOS or Linux release claims; Windows x64 remains the only built and tested target).

---

## 2. macOS Readiness (Assessment A)

- **Packaging (`electron-builder.yml` L77–125):** `category: public.app-category.developer-tools`, `icon: build/icon.icns`, `hardenedRuntime: true`, `entitlements: build/entitlements.mac.plist`, `afterSign: build/notarize.cjs`, targets `dmg` + `zip` (`arch: [universal]` covering Intel `x64` + Apple Silicon `arm64`), artifact name `FlerkenStudio-${version}-mac-${arch}.${ext}`, `dmg.title: FlerkenStudio ${version}`.
- **Entitlements (`build/entitlements.mac.plist`):** Enables `allow-jit`, `allow-unsigned-executable-memory`, `allow-dyld-environment-variables`, `disable-library-validation` (needed for `node-pty` + child CLI inheritance), `files.user-selected.read-write`, `device.audio-input`, and `inherit`.
- **Signing & Notarization (`build/SIGNING.md`, `build/notarize.cjs`):** Optional env-driven `notarytool` + `xcrun stapler staple`; skips cleanly when `APPLE_*` secrets are absent. Public distribution requires a `Developer ID Application` certificate + notarization.
- **Terminal & Runtime:** `terminalOpen.ts` L79–82 dispatches `'open', ['-a', 'Terminal', auth.path]` with `shell: false` (tested via mocked `spawn` only). `pty:spawn` uses `node-pty` (upstream prebuilds include `darwin-x64` and `darwin-arm64`, not tested natively here).
- **CI Coverage (`.github/workflows/ci.yml`):** Runs `typecheck`, `check:links`, and `npm run build` (`continue-on-error: true`) on `macos-latest` — does **not** run `dist:mac`, `node --test`, or packaged `.app` launch checks.

---

## 3. Linux Readiness (Assessment B)

- **Packaging (`electron-builder.yml` L146–152):** Configures `AppImage` for `x64` only (`FlerkenStudio-${version}-linux-x86_64.AppImage`). No `arm64`, `.deb`, or `.rpm` target is configured.
- **Terminal Integration (`src/main/terminalOpen.ts` L96):** `terminal:openAtFolder` explicitly returns `{ ok: false, error: 'Opening an external terminal is not supported on linux' }`. In-app PTY terminals (`pty:spawn` / `node-pty`) rely on native `node-pty` compilation (`gcc`/`g++`, `make`, `python3`).
- **CI & Runtime Status:** `.github/workflows/ci.yml` has no Linux job; `fs-path-containment.test.cjs` POSIX shell-shim tests are not run on Linux here.

---

## 4. Cross-Platform Code & Security Findings (Assessment C)

1. **`src/main/terminalOpen.ts`:** Explicitly branches on `darwin` (`open -a Terminal`), `win32` (`wt.exe` / `cmd.exe` fallback), and fails closed on `linux` / others.
2. **`src/core/canonicalPath.ts` & `src/main/pathAuth.ts`:** Handle POSIX `/` vs Windows `\` + drive-letter casing + UNC/device namespace rejection; POSIX uses `realpath` + `O_NOFOLLOW` semantics in `fs.ts` (unlike Windows where `O_NOFOLLOW` is unavailable).
3. **`src/main/skills.ts` & `faesHelpers.ts`:** `resolveFaesHelperScript` resolves `resources/faes-scripts/` in packaged builds on all platforms; `detectPython3` probes `python3` / `python` (`py -3` on Windows).
4. **App Identity (`package.json` `"name": "munder-difflin"`):** Resolves `userData` to `~/Library/Application Support/munder-difflin` (macOS) and `~/.config/munder-difflin` (Linux), matching existing cross-platform data conventions.

---

## 5. Platform Readiness Matrix (Assessment D)

| Platform | Build configured | Build executed | Native tests | GUI tested | Signing | Readiness |
|---|---|---|---|---|---|---|
| **Windows x64** | Yes (`nsis`, `portable`) | **PASS** (`4G.10`) | **PASS** (`better-sqlite3`, `node-pty` `4G.10`/`4G.11`) | **NOT TESTED** (headless) | `NotSigned` (`4G.12`) | **CONDITIONAL** (test-ready; needs signing + GUI check for public release) |
| **macOS Intel** | Yes (`universal` `dmg`/`zip`) | **NOT TESTED** | **NOT TESTED** | **NOT TESTED** | Configured (`notarize.cjs`), not executed | **NOT READY** |
| **macOS Apple Silicon** | Yes (`universal` `dmg`/`zip`) | **NOT TESTED** | **NOT TESTED** | **NOT TESTED** | Configured (`notarize.cjs`), not executed | **NOT READY** |
| **Linux x64** | Yes (`AppImage` only) | **NOT TESTED** | **NOT TESTED** | **NOT TESTED** | N/A (AppImage checksums) | **NOT READY** |
| **Linux ARM64** | **No** (not configured) | **NOT TESTED** | **NOT TESTED** | **NOT TESTED** | N/A | **NOT READY** |

---

## 6. Required Testing Environments & Prioritized Action Plan (Assessment E)

- **Required Before Public Windows Release:** Authenticode signing + interactive Windows desktop GUI check + Test B upgrade check.
- **Required Before Claiming macOS Support:** Native macOS runner/hardware (Apple Silicon + Intel or universal verification), Xcode CLT, `npm ci && npm run dist:mac`, native `node-pty`/`better-sqlite3` & `open -a Terminal` tests, plus Apple Developer ID signing & notarization.
- **Required Before Claiming Linux Support:** Native Linux x64 host/VM (`build-essential`, `python3`, `make`, FUSE/AppImage runtime), `npm ci && npm run dist:linux`, native `node-pty`/`better-sqlite3` & `faes-secret-guard.mjs`/`verify-ledger.py` tests, and (if desired) Linux external-terminal dispatch + `.deb`/`.rpm`/`arm64` targets.

---

## 7. Overall Verdict & Next Phase

- **Overall Verdict:** **`NOT READY`** (for macOS or Linux platform claims; Windows x64 remains the only built/verified target).
- **Next Phase:** **Phase 4G.14 — Final Documentation** (requires user review/approval to proceed).
