# FAES v4.1 — Final Status

- **Git `HEAD`:** `6b554eee874bfa0326cc9a635415f045627fd351` (`faes/faes-v4-release-checkpoint`, parent `16c39115ebb1a270eeac4b507905bf94b0d5cbe5`)
- **What Changed in v4.1:**
  - `S-01` fixed (`src/main/openExternal.ts`, `src/main/index.ts`, `test/phase2-ipc-auth.test.cjs`) and compiled into the rebuilt Windows v4.1 `app.asar`.
  - `S-02` (`verifyOpenedHandle()`/`safeResolve()`) & `S-03` (`HookServer` `PreToolUse` Secret Guard scope) reviewed and documented.
  - `S-04` CycloneDX `1.5` SBOM generated (`docs/FAES-V4.1-SBOM.cdx.json`, `974,286` bytes, SHA-256 `55D9E3EAFF4E13D534E2EF0C985D075388062B175E8C29D2C052B6F0532DAC37`).
- **Windows v4.1 Build & Acceptance (Phases 8–10):** `npm run dist:win` exited `0`; Fresh NSIS install **PASS**, Uninstall **PASS**, Portable **PASS** (`46` skills, `2` helpers, `better-sqlite3`, `node-pty`, `harness.db` initialized, empty `stderr`).
- **Automated Tests:** `75/75` passed (`0` failed, `0` skipped) + `typecheck` + `check:links` + `validate-faes-packaging`.
- **Blocked / Not Tested:** Interactive GUI (`NOT TESTED`), Upgrade Test B (`BLOCKED`), Windows Authenticode signing (`NotSigned`), macOS/Linux native builds (`NOT READY`).
- **Recommended Next Action:** Approve pushing the Phase 8–15 reports/manifests to `faes/faes-v4-release-checkpoint`, then complete Authenticode signing, GUI walkthrough, and Upgrade Test B before public distribution.
