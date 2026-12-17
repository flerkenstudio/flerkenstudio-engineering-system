# FlerkenStudio FAES v4.1 — Final Publication Report

**Date:** 2026-12-17  
**Repository URL:** https://github.com/flerkenstudio/flerkenstudio-engineering-system  
**Published Branch:** `feature/faes-v4.1-gui-swarm-redesign`  
**Release Tag:** `v4.1.0-rc.1`  
**Release Commit SHA:** `666a6ff7578963b4257896f65adce5855d04b9c5`  
**Release URL:** https://github.com/flerkenstudio/flerkenstudio-engineering-system/releases/tag/v4.1.0-rc.1  
**Release Type:** **Pre-release** (`isPrerelease: true`)

## 1. Published Assets & Independent Download Verification
All 4 assets were uploaded, re-downloaded to an isolated temporary directory, and verified against `SHA256SUMS.txt`:

| Asset | Size (bytes) | Verified Download SHA256 | Authenticode |
|---|---|---|---|
| `FlerkenStudio-0.6.0-win-x64-setup.exe` | `134,630,298` | `82EF7E0CE97AB77900219EC4DFD2C83587F7CF3D1F9F84B779121BC2638D0128` | `NotSigned` |
| `FlerkenStudio-0.6.0-win-x64-portable.exe` | `134,419,782` | `BC3415F2E572FFFCE1D1AB002E93488335171D6ED4EE8593739A6119B53DF7A8` | `NotSigned` |
| `sbom.cdx.json` | `772,267` | `B76F3FAE26BFE8C8B4B5480225E6406ED983F065295D52E2CDE39982DC047808` | N/A |
| `SHA256SUMS.txt` | `301` | Matches all 3 assets | N/A |

## 2. Verification & Safety Summary
- **Remote Push Verification:** `faes/feature/faes-v4.1-gui-swarm-redesign` matches local HEAD; `origin` (`HarnessMD/munder-difflin.git`) was never touched.
- **Secret Scan:** `0` secret hits across `faes-v4-release-checkpoint..HEAD`.
- **Remaining Limitations:** Unsigned Windows binaries (`NotSigned`); clean-VM NSIS install/uninstall and Munder Difflin → FlerkenStudio upgrade migration remain unexecuted pending a disposable Windows VM; macOS/Linux builds not tested.
