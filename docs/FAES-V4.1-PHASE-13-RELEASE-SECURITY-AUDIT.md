# FAES v4.1 — Phase 13: Release Security Audit

**Date:** 2026-12-15  
**Verdict:** **`READY WITH RISKS`** (for internal Windows testing; **NOT READY** for public external distribution)

| Finding | Severity | Status | Evidence |
|---|---|---|---|
| `S-01` (`app:openExternal` sender + credential validation) | Low | **Confirmed Fixed** | Compiled in `app.asar` (`out\main\index.js`), `10/10` `phase2-ipc-auth.test.cjs` |
| `S-04` (CycloneDX 1.5 SBOM) | Informational | **Confirmed Generated** | `docs/FAES-V4.1-SBOM.cdx.json` (`925` components, SHA-256 `55D9E3EA...`, unchanged) |
| Unsigned Windows executables (`NotSigned`) | Medium | **Open** | `Get-AuthenticodeSignature` on `setup.exe`, `portable.exe`, `FlerkenStudio.exe` |
| Interactive GUI verification | Medium | **Not Tested** | Headless session (`FAES-V4.1-PHASE-11-GUI-VERIFICATION.md`) |
| Munder Difflin → FlerkenStudio Upgrade Test B | Medium | **Blocked** | No disposable VM/profile (`FAES-V4.1-PHASE-12-UPGRADE-COMPATIBILITY-REPORT.md`) |
| `S-02` Windows `O_NOFOLLOW === 0` / reparse-point limits | Low | **Accepted Limitation** | `verifyOpenedHandle()` / `safeResolve()` preserved |
| `S-03` Secret Guard `HookServer` `PreToolUse`-only scope | Informational | **By Design** | Documented in `FAES-V4-SECURITY-SUMMARY.md` |
