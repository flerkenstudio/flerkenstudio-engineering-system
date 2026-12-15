# FAES v4.1 — Release Checklist

## Completed in FAES v4.1
- [x] `S-01` `app:openExternal` sender & credential validation (`src/main/openExternal.ts`, `src/main/index.ts`, `test/phase2-ipc-auth.test.cjs`).
- [x] `S-02` & `S-03` Windows TOCTOU and Secret Guard scope reviewed and documented.
- [x] `S-04` CycloneDX `1.5` SBOM generated (`docs/FAES-V4.1-SBOM.cdx.json`).
- [x] Windows x64 branded v4.1 rebuild (`npm run dist:win`, `exit 0`) and `app.asar` security verification.
- [x] Fresh NSIS install, uninstall, and portable acceptance (`PASS` in isolated directories).
- [x] `npm run typecheck`, `npm run check:links`, `validate-faes-packaging.cjs`, and `75/75` automated tests (`PASS`).

## Remaining Before Public Distribution
- [ ] Authenticode signing + RFC 3161 timestamping for Windows executables.
- [ ] Interactive Windows desktop GUI walkthrough (`FAES-V4.1-PHASE-11-GUI-VERIFICATION.md`).
- [ ] Munder Difflin → FlerkenStudio Upgrade Test B in a disposable VM/profile (`FAES-V4.1-PHASE-12-UPGRADE-COMPATIBILITY-REPORT.md`).
- [ ] Native macOS (with signing/notarization) and Linux builds/tests before claiming cross-platform support.
