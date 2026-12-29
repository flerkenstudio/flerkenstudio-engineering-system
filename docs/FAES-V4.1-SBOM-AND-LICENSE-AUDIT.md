# FAES v4.1 — CycloneDX SBOM & License Audit

**Generated:** 2026-12-17  
**Command:** `npm sbom --package-lock-only --sbom-format cyclonedx`  
**Output File:** `sbom.cdx.json` (`SHA256: B76F3FAE26BFE8C8B4B5480225E6406ED983F065295D52E2CDE39982DC047808`)

## 1. Inventory Summary
- **Format:** CycloneDX `1.5`
- **Total Components:** `827`
- **Missing License Metadata:** `2`
- **Observed License Identifiers:** `MIT`, `ISC`, `BSD-2-Clause`, `Apache-2.0`, `BSD-3-Clause`, `Python-2.0`, `CC-BY-4.0`, `BlueOak-1.0.0`, `(MIT OR WTFPL)`, `(BSD-2-Clause OR MIT OR Apache-2.0)`, `WTFPL OR ISC`, `WTFPL`, `(MIT OR CC0-1.0)`, `(WTFPL OR MIT)`

## 2. Policy & Attribution Review
- No GPL/AGPL copyleft dependencies were detected in the CycloneDX inventory.
- `THIRD-PARTY-NOTICES.md` is not currently present in the repository root; legal attribution is carried in `LICENSE`, `LICENSE-ASSETS`, `CONTRIBUTORS.md`, `src/renderer/src/assets/ATTRIBUTION.md`, and `src/renderer/src/assets/tilesets/LIMEZUASSETS-LICENSE.txt`.
- Recommend reviewing the 2 components with missing license metadata before public binary distribution.
