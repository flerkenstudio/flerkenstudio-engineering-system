# FlerkenStudio (FAES v4.0.0) — Release Checklist

## Completed Engineering & Verification
- [x] Phase 1–3 `PathAuthorizer`, IPC sender validation, and filesystem TOCTOU hardening implemented and verified.
- [x] Phase 4D canonical skills (`29` FAES + `17` Munder Difflin = `46`), `faes-secret-guard.mjs`, and `verify-ledger.py` integrated and runtime-verified in isolated temp repos.
- [x] Phase 4E Swarm Office guard event sync, skill provenance UI, opt-in settings toggles, and `GitTab` Verify Ledger action implemented.
- [x] Phase 4F.1 `en.json` ↔ `zh-CN.json` parity (`9/9`) and `dist*` preflight integration (`validate-faes-packaging.cjs`) verified.
- [x] Phase 4G.6.1 Windows terminal dispatch (`wt.exe -d` + `cmd.exe` fallback, `shell: false`) implemented and unit-tested (`15/15` mocked).
- [x] Phase 4G.8.2 GitHub backup pushed to `faes/faes-v4-release-checkpoint` (`420ae9d72`, `origin` untouched).
- [x] Phase 4G.9 FlerkenStudio user-facing rebranding implemented while preserving `in.munderdiffl.app`, `munder-difflin`, `%APPDATA%\munder-difflin`, and legal notices.
- [x] Phase 4G.10 Windows x64 branded build (`npm run dist:win`) succeeded (`exit 0`).
- [x] Phase 4G.11 Fresh NSIS install, uninstall, and portable acceptance **PASS** in isolated directories.
- [x] FAES v4.1 `S-01` (`app:openExternal` sender & credential validation) and `S-04` (CycloneDX SBOM `docs/FAES-V4.1-SBOM.cdx.json`) completed and verified (`75/75` tests).

## Remaining Gates Before Public External Distribution
- [ ] **Authenticode Signing:** Sign `FlerkenStudio.exe`, `elevate.exe`, `Uninstall FlerkenStudio.exe`, `FlerkenStudio-0.6.0-win-x64-setup.exe`, and `FlerkenStudio-0.6.0-win-x64-portable.exe` with a publicly trusted certificate + RFC 3161 timestamp.
- [ ] **Interactive Desktop GUI Walkthrough:** Verify visible window, `SkillsTab`, `Settings`, `GitTab`, terminal launch, and `Swarm Office` in an interactive Windows desktop session.
- [ ] **Upgrade Compatibility (Test B):** Verify Munder Difflin → FlerkenStudio in-place NSIS upgrade in a disposable Windows VM/profile.
- [ ] **Final Backup Push & Rebuilt Branded Artifacts (if shipping v4.1):** Push final commit to `faes/faes-v4-release-checkpoint`; rebuild Windows binaries if distributing `S-01` fix.
- [ ] **macOS & Linux (Separate Future Milestones):** Execute native builds, signing/notarization (macOS), and runtime tests on macOS and Linux hosts before claiming platform support.
