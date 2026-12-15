# FAES v4 — Phase 4G.12: Code Signing and Release Security Assessment

**Date:** 2026-12-15  
**Repository:** `D:\FAES-V4\munder-difflin` (`faes-v4-release-checkpoint`, `9b5f58af6628a73ee5441bb1f37dcbbab55e6992`)  
**Product:** `FlerkenStudio` `0.6.0` (Windows x64)  
**Mode:** Strictly read-only assessment. Zero code, config, certificate, or binary changes performed.

---

## 1. Executive Summary

All FlerkenStudio-built Windows executables (`FlerkenStudio-0.6.0-win-x64-setup.exe`, `FlerkenStudio-0.6.0-win-x64-portable.exe`, `dist\win-unpacked\FlerkenStudio.exe`, `elevate.exe`, `winpty-agent.exe`) are **unsigned (`NotSigned`)**. Only Microsoft's bundled `OpenConsole.exe` carries a valid third-party Authenticode signature.

Because binaries are unsigned and interactive desktop GUI verification + Munder Difflin upgrade compatibility (Test B) remain unverified, the distribution is **`READY WITH RISKS`** for controlled internal testing, and **not ready for public external distribution** until Windows Authenticode signing and required verification gates are completed.

---

## 2. Current Signing Status (Observed via `Get-AuthenticodeSignature`)

| Binary | Status | Signer | TimeStamper |
|---|---|---|---|
| `dist\FlerkenStudio-0.6.0-win-x64-setup.exe` | `NotSigned` | none | none |
| `dist\FlerkenStudio-0.6.0-win-x64-portable.exe` | `NotSigned` | none | none |
| `dist\win-unpacked\FlerkenStudio.exe` | `NotSigned` | none | none |
| `dist\win-unpacked\resources\elevate.exe` | `NotSigned` | none | none |
| `dist\...\node-pty\prebuilds\win32-x64\winpty-agent.exe` | `NotSigned` | none | none |
| `dist\...\node-pty\prebuilds\win32-x64\conpty\OpenConsole.exe` | `Valid` | `CN=Microsoft Corporation...` | `CN=Microsoft Time-Stamp Service...` |

---

## 3. Windows Authenticode & Electron Builder Assessment

- **Current Configuration (`electron-builder.yml` L127–143):** `win:` specifies `icon: build/icon.ico` and `nsis` + `portable` x64 targets, with no Windows signing certificate or custom `sign` hook configured (`electron-builder` skips signing: `no signing info identified, signing is skipped`).
- **Self-Signed vs Publicly Trusted Certificates:** Self-signed certificates are only trusted if manually imported into local machine trust stores and trigger OS/SmartScreen untrusted-publisher warnings on end-user machines. Publicly trusted OV/EV code-signing certificates issued by a CA in the Microsoft Trusted Root Program establish cryptographic publisher identity and enable SmartScreen reputation building.
- **EV / OV & SmartScreen Reality:** Since June 2023 (CA/B Forum rules), both OV and EV code-signing private keys must reside on FIPS 140-2/3 Level 2+ HSMs or cloud KMS/signing services (e.g., Azure Trusted Signing, DigiCert KeyLocker, SSL.com eSigner) — exportable `.pfx` files are largely phased out for new public certs. **Neither OV nor EV guarantees instant SmartScreen reputation**; reputation accrues with signed download/install volume and consistent publisher identity.
- **Recommended Windows Signing Workflow:**
  1. Use hardware/HSM-backed or Azure Trusted Signing / cloud KMS credentials stored in CI secret vaults (never committed to Git or pasted in chat).
  2. Sign `FlerkenStudio.exe`, `elevate.exe`, `Uninstall FlerkenStudio.exe`, `FlerkenStudio-0.6.0-win-x64-setup.exe`, and `FlerkenStudio-0.6.0-win-x64-portable.exe` with SHA-256 Authenticode and an RFC 3161 timestamp server (so signatures remain valid after certificate expiry).
  3. Verify every signed binary with `signtool verify /pa /v` or `Get-AuthenticodeSignature` (`Status = Valid`).

---

## 4. macOS & Linux Distribution Assessment

- **macOS (`electron-builder.yml` L77–125, `build/SIGNING.md`, `build/notarize.cjs`):**
  - Configured for `hardenedRuntime: true`, `entitlements: build/entitlements.mac.plist`, `notarize: false` (delegated to `afterSign: build/notarize.cjs`), and universal `dmg`/`zip` targets.
  - **Public distribution** requires a `Developer ID Application` certificate (`CSC_LINK`, `CSC_KEY_PASSWORD`), secure timestamping, Apple notarization (`APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID`), and stapling (`xcrun stapler staple`). Unsigned builds work only for local development/testing.
- **Linux (`electron-builder.yml` L146–152):**
  - Configured for `AppImage` (`x64`) (`FlerkenStudio-${version}-linux-x86_64.AppImage`). AppImage does not use Windows/macOS OS-enforced signing; distribution trust relies on publishing SHA-256 checksums (and optionally detached GPG signatures) alongside GitHub release assets.

---

## 5. Reassessment of Existing Security Findings

| # | Finding | Severity | Practical Impact & Status | Recommended Remediation |
|---|---|---|---|---|
| 1 | Unsigned Windows executables | **Medium** | **Unchanged (`NotSigned`)** — Windows SmartScreen blocks/warns users; no publisher authenticity | Sign with publicly trusted Authenticode cert + RFC 3161 timestamp before public distribution |
| 2 | `app:openExternal` lacks `checkTrustedIpcSender(evt)` (`src\main\index.ts` L6603–6609) | **Low** | **Still present in source** — Mitigated by `sandbox: true`, `contextIsolation: true`, `navigationGuard.ts`, and strict scheme allowlist (`x-apple.systempreferences:`, `ms-settings:`, `https://`) | Add `checkTrustedIpcSender(evt)` in a future maintenance patch |
| 3 | Windows TOCTOU (`O_NOFOLLOW` absence) & non-symlink reparse-point limits (`src\main\fs.ts`, `canonicalPath.ts`) | **Low** | **Documented residual risk** — Mitigated by `safeResolve`, junction/symlink checks, and post-open `verifyOpenedHandle` | Keep documented in `FAES-V4-SECURITY-SUMMARY.md` |
| 4 | Secret Guard only intercepts `HookServer` `PreToolUse` paths | **Informational** | **By design** — Direct user terminal shells and non-`HookServer` providers bypass `PreToolUse` | Document scope clearly in user/security docs (Phase 4G.14) |
| 5 | Interactive desktop GUI verification incomplete | **Medium** | **Unverified (`NOT TESTED` / `BLOCKED` in 4G.5/4G.11)** — Headless runs cannot verify visual rendering or interactive UI flows | Complete manual interactive desktop walkthrough before public release |
| 6 | Upgrade compatibility Test B blocked in Phase 4G.11 | **Medium** | **Unverified (`BLOCKED`)** — `appId` & `userData` preserved, but live Munder Difflin → FlerkenStudio upgrade not executed | Run Test B in a disposable Windows VM/profile before public upgrade rollout |

---

## 6. Release Integrity & Artifact Provenance Recommendations

1. **SHA-256 Manifest:** Generate `SHA256SUMS.txt` at release build time covering `FlerkenStudio-0.6.0-win-x64-setup.exe`, `FlerkenStudio-0.6.0-win-x64-setup.exe.blockmap`, `FlerkenStudio-0.6.0-win-x64-portable.exe`, and `FlerkenStudio.exe`, and publish verification commands (`Get-FileHash -Algorithm SHA256`).
2. **Build Provenance:** Bind every release tag/manifest to the exact Git commit SHA (`faes-v4-release-checkpoint`) and CI workflow run.
3. **SBOM:** No SBOM generator (e.g., `syft`, `@cyclonedx/cyclonedx-npm`) is installed in this environment; generate CycloneDX/SPDX SBOMs in CI from `package-lock.json` before public release.
4. **Third-Party Licenses:** Retain `LICENSE` (MIT, Chaitanya Giri) and `LICENSE-ASSETS` / `ATTRIBUTION.md` (LimeZu) in all distributions.

---

## 7. Final Verdict & Next Phase

- **Final Verdict:** **`READY WITH RISKS`** (ready for internal/controlled testing; **not ready for public external distribution** until Windows Authenticode signing, interactive GUI verification, and Test B upgrade testing are completed).
- **Next Phase:** **Phase 4G.13 — macOS and Linux Readiness** (requires user review/approval to proceed).
