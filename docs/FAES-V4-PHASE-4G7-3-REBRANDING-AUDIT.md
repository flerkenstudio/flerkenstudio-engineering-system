# FAES v4 — Phase 4G.7.3: Complete FlerkenStudio Rebranding Audit

**Date:** 2026-12-14  
**Repository:** `D:\FAES-V4\munder-difflin` (`faes-v4-release-checkpoint`, `5b07fba204e19ea67cd6c2c8252681d70d21fd74`)  
**Mode:** Strictly read-only audit and rebranding plan. Zero files modified.

---

## 1. Executive Summary & Verdict

Rebranding the desktop application from **Munder Difflin** to **FlerkenStudio** is technically straightforward for visible UI/packaging names, **but carries high data-continuity and installer-identity risks** if `package.json` `"name"` or `electron-builder.yml` `appId` are changed without a migration shim.

**Verdict:** **`READY WITH RISKS`** — Implementation can proceed safely once the `appId` strategy, `userData` migration shim, and FlerkenStudio icon assets (`build/icon.ico`, `icon.icns`, `icon.png`, `icon.svg`) are approved.

---

## 2. Identity & Data-Compatibility Analysis

1. **Electron `app.getPath('userData')` (`package.json` `"name"`):**
   - Currently `"name": "munder-difflin"` (`package.json` L2), which maps `userData` to `%APPDATA%\munder-difflin` on Windows (`harness.db`, `config.json`, `model-catalog.json`, `floor-numbers.json`, `skill-catalog.json`).
   - Changing `"name"` alone to `"flerkenstudio"` will cause Electron to look in `%APPDATA%\flerkenstudio`, **orphaning existing users' databases and settings**.
   - **Recommended Strategy:** Either keep internal `userData` path pinned via `app.setPath('userData', ...)` or implement a one-time startup migration (copy/move `%APPDATA%\munder-difflin` → `%APPDATA%\flerkenstudio` only when the target does not exist and legacy exists).
2. **Shared Bin & Codex Session Paths:**
   - `src\main\index.ts` L8189 & `src\main\hive.ts` L1378 write to `join(app.getPath('appData'), 'munder-difflin', 'shared', 'bin')`.
   - `src\main\hive.ts` L3912/3975 & `src\main\codexSessionPrune.ts` L246 scan `~/.codex/{sessions,archived_sessions}/munder-difflin`.
   - `src\main\hive.ts` L902 uses Windows named pipe `\\.\pipe\munder-difflin-${id}`.
   - **Recommendation:** Keep internal Codex session folder (`munder-difflin`) and named-pipe prefix unchanged (or support both) to avoid breaking existing agent sessions.
3. **`electron-builder.yml` `appId` & Windows Registry:**
   - Currently `appId: in.munderdiffl.app` (`electron-builder.yml` L1).
   - Changing `appId` changes the Windows Registry `Uninstall` key and `AppUserModelID`; NSIS will treat `FlerkenStudio` as a separate app rather than upgrading an existing `Munder Difflin` install.
   - **Recommendation:** Decide explicitly before implementation:
     - **Option A (Clean Brand Identity — Recommended for new FlerkenStudio v4 distribution):** Set `appId: studio.flerken.app` (or `com.flerkenstudio.app`) and document clean install + `userData` import/migration.
     - **Option B (In-Place Upgrade of Munder Difflin):** Keep `appId: in.munderdiffl.app` so NSIS detects and replaces prior Munder Difflin installs automatically.

---

## 3. Complete Change Inventory

### Category A — User-Visible Branding
| File / Path | Current Branding | Proposed Branding | Risk | Compatibility / Dependencies | Required Tests |
|---|---|---|---|---|---|
| `src\main\floorNumber.ts` L19 | `APP_TITLE = 'Munder Difflin'` | `'FlerkenStudio'` | Low | Window titles (`FlerkenStudio`, `FlerkenStudio 2`) | Title & floor-number unit test |
| `src\renderer\index.html` L5, L35 | `<title>Munder Difflin</title>`, `MUNDER DIFFLIN` | `<title>FlerkenStudio</title>`, `FLERKENSTUDIO` | Low | Splash screen & document title | GUI visual check |
| `src\renderer\src\i18n\locales\en.json` L949, L962, L1242, L2143 (+ Slack L387–389) | `Munder Difflin` | `FlerkenStudio` | Low | Update `i18n` parity tests if any assert brand text | Locale JSON & `i18n` tests |
| `src\renderer\src\i18n\locales\zh-CN.json` L949, L962, L1242, L2143 (+ Slack L387–389) | `Munder Difflin` | `FlerkenStudio` | Low | Keep parity with `en.json` | Locale JSON & `i18n` tests |
| `src\main\floorGate.ts` L78, `src\main\rendererHealth.ts` L246, L269 | `Munder Difflin` in dialogs | `FlerkenStudio` | Low | User-facing error/lock dialogs | Unit/string check |
| `build\icon.ico`, `icon.icns`, `icon.png`, `icon.svg` | Munder Difflin icons | FlerkenStudio icons | Medium | Requires user-supplied artwork; do not fabricate | Visual icon check in `.exe` / shortcuts |

### Category B — Windows Packaging & Installer Identity
| File / Path | Current Branding | Proposed Branding | Risk | Compatibility / Dependencies | Required Tests |
|---|---|---|---|---|---|
| `electron-builder.yml` L2 | `productName: Munder Difflin` | `productName: FlerkenStudio` | Medium | Controls `FlerkenStudio.exe`, `Uninstall FlerkenStudio.exe`, default folder `FlerkenStudio` | NSIS & Portable rebuild + acceptance |
| `electron-builder.yml` L139 | `Munder-Difflin-${version}-win-x64-setup.exe` | `FlerkenStudio-${version}-win-x64-setup.exe` | Low | Update release-link/doc references | `npm run dist:win` + SHA-256 |
| `electron-builder.yml` L140 | `shortcutName: Munder Difflin` | `shortcutName: FlerkenStudio` | Low | Start Menu & Desktop shortcuts | NSIS shortcut check |
| `electron-builder.yml` L143 | `Munder-Difflin-${version}-win-x64-portable.exe` | `FlerkenStudio-${version}-win-x64-portable.exe` | Low | Portable executable filename | Portable launch + acceptance |
| `electron-builder.yml` L121, L152 | `Munder-Difflin-${version}-mac/linux...` | `FlerkenStudio-${version}-mac/linux...` | Low | Cross-platform artifact names | CI/cross-platform review |

### Category C — Application Identity & Data Migration
| File / Path | Current Branding | Proposed Branding | Risk | Compatibility / Dependencies | Required Tests |
|---|---|---|---|---|---|
| `package.json` L2 | `"name": "munder-difflin"` | Keep `"munder-difflin"` OR `"flerkenstudio"` + startup `userData` migration | **High** | Controls `app.getPath('userData')` (`harness.db`, `config.json`) | Migration test with pre-populated `munder-difflin` dir |
| `electron-builder.yml` L1 | `appId: in.munderdiffl.app` | Decision: `studio.flerken.app` vs keep `in.munderdiffl.app` | **High** | Windows Uninstall Registry key & upgrade detection | Upgrade / side-by-side NSIS test |
| `src\main\index.ts` L8189, `src\main\hive.ts` L1378 | `appData/munder-difflin/shared/bin` | Migrate or keep | Medium | Existing agent shims | Fresh + migrated launch test |

### Category D — Internal Identifiers (Keep Unchanged)
| File / Path | Identifier | Reason to Keep Unchanged |
|---|---|---|
| `src\shared\hire.ts` L31, L336, `src\main\index.ts` L4123, `electron-builder.yml` L13–16 | `munderdifflin://` & `munder-difflin/hire@1` | Preserves existing shareable hire deep links (`flerkenstudio://` can be added as an alias later if needed) |
| `src\main\hive.ts` L902, L3912/3975, `codexSessionPrune.ts` L246 | `\\.\pipe\munder-difflin-*`, `~/.codex/*/munder-difflin` | Avoids breaking live/archived Codex session discovery |
| `resources\md-*.cjs`, `window.cth` | Preload/helper filenames | Internal runtime contract; renaming risks breaking renderer/IPC/tests |

### Category E — Third-Party & Upstream Attribution (Must Remain Unchanged)
| File / Path | Notice | Reason |
|---|---|---|
| `LICENSE` | `MIT License — Copyright (c) 2026 Chaitanya Giri` | Legal upstream MIT copyright notice |
| `LICENSE-ASSETS` & `src\renderer\src\assets\ATTRIBUTION.md` | LimeZu pixel-art tileset attribution | Required by LimeZu Complete Version license |
| `CHANGELOG.md` | Upstream release history | Historical upstream record |

---

## 4. Recommended Implementation Order & Rollback

1. **Confirm Decisions:** (a) `appId` choice (`studio.flerken.app` vs `in.munderdiffl.app`), (b) `userData` migration vs `app.setPath`, (c) FlerkenStudio icon files.
2. **Implement `userData` Migration Guard** (if renaming `package.json` `"name"`).
3. **Update Packaging (`electron-builder.yml`) & Visible Strings (`floorNumber.ts`, `index.html`, `en.json`, `zh-CN.json`, dialogs)** + swap icons.
4. **Verify:** Run `npm run typecheck`, all 9 FAES test suites + `phase4g9-terminal-open.test.cjs`, `validate-faes-packaging.cjs`, `npm run dist:win`, then test `FlerkenStudio-0.6.0-win-x64-setup.exe` and `FlerkenStudio-0.6.0-win-x64-portable.exe` (including migration from a disposable `munder-difflin` `userData` dir).
5. **Rollback:** Revert only the rebranding commit/patch; existing `D:\FAES-V4\munder-difflin-backup-20261214-151800` and `5b07fba204e19ea67cd6c2c8252681d70d21fd74` remain intact.

---

## 5. Outstanding Questions / Blockers Before Implementation

1. **Icon Assets:** FlerkenStudio-branded `icon.ico`, `icon.icns`, `icon.png`, and `icon.svg` are not yet present in `build/`.
2. **`appId` Policy:** Confirm whether NSIS should replace existing Munder Difflin installs (`in.munderdiffl.app`) or install cleanly as a distinct product (`studio.flerken.app`).
3. **`package.json` `"name"`:** Confirm whether to keep `"munder-difflin"` internally or rename to `"flerkenstudio"` with a startup `userData` migration.
