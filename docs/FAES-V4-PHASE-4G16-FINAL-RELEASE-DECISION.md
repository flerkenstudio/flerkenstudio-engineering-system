# FAES v4 — Phase 4G.16: Final Release Decision

**Decision Date:** 2026-12-15  
**Product:** **FlerkenStudio — FAES v4.0.0** (App Version `0.6.0`)  
**Repository:** `D:\FAES-V4\munder-difflin` (`faes-v4-release-checkpoint`, `HEAD` `9b5f58af6628a73ee5441bb1f37dcbbab55e6992`)

---

## 1. Overall Release Decision: **`CONDITIONALLY READY`**

| Release Category | Verdict | Summary |
|---|---|---|
| **Internal Windows x64 Testing** | **`READY WITH RISKS`** | `npm run dist:win` (`exit 0`), fresh NSIS install, uninstall, portable execution, `better-sqlite3` + `node-pty`, `46` skills, `2` helpers, `typecheck`, `check:links`, `9/9` i18n, and `65/65` FAES/terminal tests all pass; interactive GUI & Upgrade Test B unverified. |
| **Public Windows Distribution** | **`NOT READY`** | Blocked by unsigned Windows binaries (`NotSigned`), unexecuted interactive desktop GUI walkthrough, and blocked Munder Difflin upgrade Test B. |
| **macOS Distribution** | **`NOT READY`** | Configured (`universal` `dmg`/`zip`, `notarize.cjs`), but zero native macOS builds, signing/notarization, or runtime tests executed. |
| **Linux Distribution** | **`NOT READY`** | `x64 AppImage` only (no `arm64`/`.deb`/`.rpm`), `terminal:openAtFolder` unsupported on `linux`, and zero Linux builds or runtime tests executed. |

---

## 2. Release Blockers (Before Public Distribution)

1. **Unsigned Windows Executables (Medium — External Infrastructure Required):** Obtain an HSM/cloud-KMS Authenticode certificate, sign `FlerkenStudio.exe`, `elevate.exe`, `Uninstall FlerkenStudio.exe`, `FlerkenStudio-0.6.0-win-x64-setup.exe`, and `FlerkenStudio-0.6.0-win-x64-portable.exe` with RFC 3161 timestamping, and verify with `Get-AuthenticodeSignature`.
2. **Interactive Desktop GUI Verification (Medium — Human Desktop Session Required):** Execute manual walkthrough of `SkillsTab`, `Settings`, `GitTab`, `Swarm Office`, and `terminal:openAtFolder` on Windows desktop.
3. **Munder Difflin → FlerkenStudio Upgrade Test B (Medium — Disposable Windows VM/Profile Required):** Verify in-place NSIS upgrade and `%APPDATA%\munder-difflin` continuity in a disposable environment.
4. **macOS & Linux Support (High for cross-platform claims — Native Runners/Certs Required):** Run native `dist:mac` (with Apple Developer ID + notarization) and `dist:linux` + native runtime tests before claiming macOS/Linux support.

---

## 3. Recommended Next Release Plan

1. **Before Public Windows Distribution:** Sign Windows binaries + RFC 3161 timestamp; run interactive desktop GUI checklist; generate CycloneDX/SPDX SBOM; replace `build/icon.*` when official FlerkenStudio artwork is ready.
2. **Before Claiming Windows Upgrade Compatibility:** Execute Upgrade Test B in a disposable Windows VM/profile.
3. **Before macOS Distribution:** Build & test `dist:mac` natively on macOS with `Developer ID Application` + `notarytool` + `stapler`.
4. **Before Linux Distribution:** Build & test `dist:linux` natively on Linux, add `.deb`/`arm64` if needed, and implement Linux external-terminal dispatch if required.
5. **Optional Maintenance:** Add `checkTrustedIpcSender(evt)` to `app:openExternal` (`src\main\index.ts` L6603–6609).

---

## 4. Final Release Manifest (Windows x64 — Unsigned)

- **Branch / `HEAD`:** `faes-v4-release-checkpoint` / `9b5f58af6628a73ee5441bb1f37dcbbab55e6992` (working-tree docs/reports pending approved commit/push to `faes`)
- **`FlerkenStudio-0.6.0-win-x64-setup.exe`** (`134,598,803` bytes): `7E28B96244E3EC9593FFAC52D08AA7F8117F8B38F6D246FA866F9F33B4425BFC` (`NotSigned`)
- **`FlerkenStudio-0.6.0-win-x64-setup.exe.blockmap`** (`139,906` bytes): `6DFBFDBDC9CA3DC9A5BB2B3B9F793A705530BA66C528AF56238D85480AABEF49`
- **`FlerkenStudio-0.6.0-win-x64-portable.exe`** (`134,388,262` bytes): `1F56A5CA03AD64401D6F35DB2508E92E63A329A98F68B4A5EBC45BBF5CB29283` (`NotSigned`)
- **`win-unpacked/FlerkenStudio.exe`** (`186,298,880` bytes): `C8268B98B8AD3559EBB665D618684F8ED6A94B29982E7BBE570B5DD6DBDF5415` (`NotSigned`)
