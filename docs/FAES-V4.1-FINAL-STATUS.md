# FAES v4.1 — Final Status

- **Baseline:** FAES v4.0.0 (`16c39115ebb1a270eeac4b507905bf94b0d5cbe5`) on `faes-v4-release-checkpoint`
- **What Changed in v4.1:**
  - `S-01` fixed: `src/main/openExternal.ts` + `src/main/index.ts` L6604–6610 (`checkTrustedIpcSender(evt)` + `new URL(url)` credential rejection) + regression test in `test/phase2-ipc-auth.test.cjs`.
  - `S-02` & `S-03` documented: Windows `O_NOFOLLOW === 0` / reparse-point boundaries and HookServer `PreToolUse`-only Secret Guard scope (`faes-secret-guard.mjs --staged` recommended for local Git `pre-commit`).
  - `S-04` SBOM generated: `docs/FAES-V4.1-SBOM.cdx.json` (`CycloneDX` `1.5`, `925` components, `974,286` bytes, SHA-256 `55D9E3EAFF4E13D534E2EF0C985D075388062B175E8C29D2C052B6F0532DAC37`).
- **Verified:** `npm run typecheck` (`0`), `npm run check:links` (`0`), `validate-faes-packaging.cjs` (`0`), `75/75` FAES/terminal/i18n tests (`0` failed, `0` skipped).
- **Remaining Blockers:** Unsigned Windows executables (`NotSigned`), unexecuted interactive desktop GUI walkthrough, blocked Upgrade Test B, unbuilt/untested macOS & Linux targets, and `npm run dist:win` rebuild needed to package `S-01` into Windows installers.
- **Recommended Next Action:** Approve committing & pushing the v4.1 files to `faes/faes-v4-release-checkpoint`, then rebuild/sign Windows installers when ready for distribution.
