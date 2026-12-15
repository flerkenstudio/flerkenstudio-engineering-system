# FAES v4.1 — Final Release Decision

**Date:** 2026-12-15  
**Product:** FlerkenStudio — FAES v4.1.0 (App `0.6.0`)  
**Git `HEAD`:** `16c39115ebb1a270eeac4b507905bf94b0d5cbe5` (`faes-v4-release-checkpoint`, with v4.1 changes in working tree pending approved commit/push)

## Decision by Category

| Category | Decision | Rationale |
|---|---|---|
| **1. FAES v4.1 implementation** | **READY** | `S-01` (`app:openExternal` sender + credential validation) and `S-04` (CycloneDX 1.5 SBOM) implemented; `S-02` & `S-03` reviewed and documented. |
| **2. Security stabilization** | **READY** | `S-01` closed (`10/10` `phase2-ipc-auth.test.cjs`), no weakened controls, zero new dependencies, manifests unchanged. |
| **3. Automated test readiness** | **READY** | `typecheck`, `check:links`, `validate-faes-packaging.cjs`, and `75/75` regression tests pass. |
| **4. Windows internal testing** | **READY WITH RISKS** | Source & tests pass; existing `dist/` installers are from v4.0.0 (`9b5f58af`) and need `npm run dist:win` to include `S-01` in binaries; interactive GUI & Test B remain unverified. |
| **5. Public Windows distribution** | **NOT READY** | Blocked by unsigned Windows binaries (`NotSigned`), unexecuted interactive desktop GUI walkthrough, and blocked Upgrade Test B. |
| **6. macOS/Linux compatibility** | **NOT READY** | Native macOS/Linux builds, signing/notarization (macOS), and runtime tests have not been executed. |
