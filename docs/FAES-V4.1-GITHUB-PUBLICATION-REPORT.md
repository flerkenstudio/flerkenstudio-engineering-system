# FAES v4.1 — GitHub Publication Preflight Report

**Date:** 2026-12-17  
**Branch:** `feature/faes-v4.1-gui-swarm-redesign`  
**Base Release Checkpoint:** `8b5763560a4fce2ed74f8b966018453ed5a2c401`  
**Target Remote:** `faes` (`https://github.com/flerkenstudio/flerkenstudio-engineering-system.git`)  
**Upstream Remote:** `origin` (`https://github.com/HarnessMD/munder-difflin.git` — untouched)

## 1. Tag & Version Resolution
- Existing `faes` tags: `v1.1.0`, `v1.2.0`, `v2.0.0`, `v3.0.0`, `v3.1.0`.
- Package version (`package.json`): `0.6.0` (desktop runtime / compatibility version).
- FAES release designation: `v4.1` (`v4.1.0-rc.1` pre-release tag — does not conflict with any existing tag).

## 2. Signing & Security Classification
- **Authenticode Status:** `NotSigned` (no approved publicly trusted code-signing certificate present in `Cert:\CurrentUser\My`).
- **Publication Classification:** GitHub **Pre-release** (`--prerelease`) with explicit Windows SmartScreen and unsigned-binary disclosure.

## 3. Verified Upload Assets
- `dist/FlerkenStudio-0.6.0-win-x64-setup.exe` (`134,630,298` bytes, `SHA256: 82EF7E0CE97AB77900219EC4DFD2C83587F7CF3D1F9F84B779121BC2638D0128`)
- `dist/FlerkenStudio-0.6.0-win-x64-portable.exe` (`134,419,782` bytes, `SHA256: BC3415F2E572FFFCE1D1AB002E93488335171D6ED4EE8593739A6119B53DF7A8`)
- `sbom.cdx.json` (`772,267` bytes, `SHA256: B76F3FAE26BFE8C8B4B5480225E6406ED983F065295D52E2CDE39982DC047808`)
- `SHA256SUMS.txt`
