# FAES v4.1 — Artifact Security & Integrity Report

**Date:** 2026-12-17  
**Checksums File:** `SHA256SUMS.txt`

## 1. Artifact Inventory & Verification
| Artifact | Size (bytes) | SHA256 | PE ProductName | PE Version | Authenticode |
|---|---|---|---|---|---|
| `dist/FlerkenStudio-0.6.0-win-x64-setup.exe` | `134,630,298` | `82EF7E0CE97AB77900219EC4DFD2C83587F7CF3D1F9F84B779121BC2638D0128` | `FlerkenStudio` | `0.6.0` | **UNSIGNED (`NotSigned`)** |
| `dist/FlerkenStudio-0.6.0-win-x64-portable.exe` | `134,419,782` | `BC3415F2E572FFFCE1D1AB002E93488335171D6ED4EE8593739A6119B53DF7A8` | `FlerkenStudio` | `0.6.0` | **UNSIGNED (`NotSigned`)** |
| `dist/win-unpacked/FlerkenStudio.exe` | `186,298,880` | `3A88255C739B560975DF26C222A623BC8BEC3468605BEAA8E3A3E9DFE3114A1C` | `FlerkenStudio` | `0.6.0` | **UNSIGNED (`NotSigned`)** |

## 2. Packaged Contents Verified
- **Bundled Skills:** `46` directories in `dist/win-unpacked/resources/skills` (29 canonical FAES + 17 Munder Difflin).
- **FAES Helper Scripts:** `faes-secret-guard.mjs`, `verify-ledger.py` in `dist/win-unpacked/resources/faes-scripts/`.
- **Native Modules:** `better-sqlite3` and `node-pty` unpacked in `resources/app.asar.unpacked/node_modules/`.

## 3. Signing Disclosure
All Windows binaries in this Release Candidate are **UNSIGNED**. SHA256 checksums verify file integrity only and do not provide publisher authenticity. Public Windows distribution requires a publicly trusted Authenticode certificate with RFC 3161 timestamping.
