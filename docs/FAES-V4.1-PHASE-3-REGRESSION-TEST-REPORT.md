# FAES v4.1 — Phase 3: Regression Test Report

**Date:** 2026-12-15  
**Repository:** `D:\FAES-V4\munder-difflin` (`faes-v4-release-checkpoint`)  
**Verdict:** **PASS**

---

## 1. Executed Test Suites & Validation Commands

| Suite / Command | Total | Passed | Failed | Skipped | Exit Code |
|---|---:|---:|---:|---:|---:|
| `node --test test/phase2-ipc-auth.test.cjs` | `10` | `10` | `0` | `0` | `0` |
| `node --test test/i18n-god-name.test.cjs test/phase1-path-auth.test.cjs test/phase2-ipc-auth.test.cjs test/phase3-fs-hardening.test.cjs test/phase4d-faes-skills.test.cjs test/phase4d-helpers.test.cjs test/phase4d-ledger.test.cjs test/phase4e-guard-sync.test.cjs test/phase4e-ledger-ui.test.cjs test/phase4e-ui-layer.test.cjs test/phase4g9-terminal-open.test.cjs` | `75` | `75` | `0` | `0` | `0` |
| `npm run typecheck` (`typecheck:node` + `typecheck:web`) | — | — | — | — | `0` |
| `npm run check:links` (`v0.6.0`) | — | — | — | — | `0` |
| `node tools/validate-faes-packaging.cjs` (`46` skills + `2` helpers) | — | — | — | — | `0` |

## 2. SBOM Validation

- **File:** `docs/FAES-V4.1-SBOM.cdx.json` (`974,286` bytes, SHA-256 `55D9E3EAFF4E13D534E2EF0C985D075388062B175E8C29D2C052B6F0532DAC37`)
- **Validation:** Valid UTF-8 JSON (`CycloneDX` `1.5`), `925` components, `926` dependency entries, `SBOM_HAS_SECRET=false`, `package-lock.json` unmodified.
