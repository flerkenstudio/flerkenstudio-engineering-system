# FAES v4.1 — Phase 15: Final Release Decision

**Date:** 2026-12-15  
**Product:** FlerkenStudio — FAES v4.1.0 (App `0.6.0`)  
**Git `HEAD`:** `6b554eee874bfa0326cc9a635415f045627fd351` (`faes/faes-v4-release-checkpoint`)

| Category | Decision |
|---|---|
| **Source implementation** | **READY** |
| **Automated tests** | **READY** (`75/75` + `typecheck` + `check:links` + `validate-faes-packaging`) |
| **SBOM** | **READY** (`docs/FAES-V4.1-SBOM.cdx.json`, SHA-256 `55D9E3EAFF4E13D534E2EF0C985D075388062B175E8C29D2C052B6F0532DAC37`) |
| **Windows internal testing** | **READY WITH RISKS** (rebuilt v4.1 installer & portable verified in Phase 10; interactive GUI unverified) |
| **Public Windows distribution** | **NOT READY** (unsigned binaries `NotSigned`, interactive GUI `NOT TESTED`, Upgrade Test B `BLOCKED`) |
| **Munder Difflin upgrade compatibility** | **BLOCKED** (no disposable Windows VM/profile available) |
| **macOS distribution** | **NOT READY** (no native macOS build, signing/notarization, or runtime tests executed) |
| **Linux distribution** | **NOT READY** (`x64 AppImage` only, `terminal:openAtFolder` unsupported, no Linux build/tests executed) |

## Remaining Blockers & Recommended Next Actions
1. **Authenticode Signing:** Obtain HSM/cloud-KMS certificate, sign all Windows `.exe`s with RFC 3161 timestamping, and verify via `Get-AuthenticodeSignature`.
2. **Interactive Desktop GUI Walkthrough:** Execute manual checklist (`docs/FAES-V4.1-PHASE-11-GUI-VERIFICATION.md`).
3. **Upgrade Test B:** Execute Munder Difflin → FlerkenStudio upgrade in a disposable Windows VM/profile (`docs/FAES-V4.1-PHASE-12-UPGRADE-COMPATIBILITY-REPORT.md`).
4. **macOS & Linux (Separate Milestones):** Run native builds, signing/notarization (macOS), and runtime tests on target OS hardware.
