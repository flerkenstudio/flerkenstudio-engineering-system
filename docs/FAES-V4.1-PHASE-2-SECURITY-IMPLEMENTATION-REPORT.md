# FAES v4.1 — Phase 2: Security Implementation Report

**Date:** 2026-12-15  
**Repository:** `D:\FAES-V4\munder-difflin` (`faes-v4-release-checkpoint`, base `16c39115ebb1a270eeac4b507905bf94b0d5cbe5`)  
**Verdict:** **PASS**

---

## 1. Summary of Implemented Changes

| Finding | Action Taken | Exact Files |
|---|---|---|
| `S-01` (`app:openExternal`) | Added `validateExternalUrl()` and `createOpenExternalHandler()` enforcing `checkTrustedIpcSender(evt)`, scheme allowlist (`https://`, `ms-settings:`, `x-apple.systempreferences:`), `new URL(url)` parsing, NUL/empty/non-string rejection, and embedded `username`/`password` rejection; wired into `src/main/index.ts`. | `src/main/openExternal.ts` (new), `src/main/index.ts` (L34, L6604–6610) |
| `S-01` Tests | Added `app:openExternal enforces trusted IPC sender, scheme allowlist, and credential rejection` covering trusted URLs, untrusted senders, `http:`, `javascript:`, `file:`, embedded credentials, malformed/empty/NUL/non-string inputs, and `index.ts` wiring. | `test/phase2-ipc-auth.test.cjs` |
| `S-02` (Windows TOCTOU & reparse points) | Reviewed `src/main/fs.ts` (`verifyOpenedHandle`, deferred `O_TRUNC`, `safeResolve`) and `src/core/canonicalPath.ts`; preserved existing fail-closed checks without adding native Win32 addons. Residual kernel-level `O_NOFOLLOW === 0` and non-symlink reparse-point limits remain documented. | No code changes |
| `S-03` (Secret Guard scope) | Preserved `HookServer` `PreToolUse` gate and raw `pty:write` contract; scope and `faes-secret-guard.mjs --staged` pre-commit guidance documented in Phase 5 (`FAES-V4-SECURITY-SUMMARY.md`, `FAES-V4.1-CHANGELOG.md`). | Documentation in Phase 5 |
| `S-04` (CycloneDX SBOM) | Generated UTF-8 CycloneDX 1.5 SBOM from `package-lock.json` via built-in `npm sbom --package-lock-only --sbom-format cyclonedx` (`925` components, `926` dependencies, `974,286` bytes, SHA-256 `55D9E3EAFF4E13D534E2EF0C985D075388062B175E8C29D2C052B6F0532DAC37`, `SBOM_HAS_SECRET=false`). | `docs/FAES-V4.1-SBOM.cdx.json` (new) |
