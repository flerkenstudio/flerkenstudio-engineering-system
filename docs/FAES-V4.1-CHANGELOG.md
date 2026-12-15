# FlerkenStudio — FAES v4.1.0 Changelog (Relative to FAES v4.0.0)

**Baseline:** FAES v4.0.0 (`16c39115ebb1a270eeac4b507905bf94b0d5cbe5`)  
**Status:** Source-verified & regression-tested (`75/75` tests); **not a published release** (`package.json` version remains `0.6.0`).

## Security Stabilization
- **`S-01` Fixed (`src/main/openExternal.ts`, `src/main/index.ts`):** Added `checkTrustedIpcSender(evt)` and strict `new URL(url)` validation rejecting malformed URLs, non-string/NUL inputs, disallowed schemes, and embedded `username`/`password` credentials on `app:openExternal` while preserving `https://`, `ms-settings:`, and `x-apple.systempreferences:`.
- **`S-02` Reviewed (`src/main/fs.ts`, `src/core/canonicalPath.ts`):** Preserved fail-closed `verifyOpenedHandle()` and `safeResolve()` protections; documented Windows `O_NOFOLLOW === 0` and non-symlink reparse-point kernel boundaries as accepted platform limitations.
- **`S-03` Documented (`src/core/hookServer.ts`):** Clarified that `faesSecretGuard` intercepts `HookServer` `PreToolUse` Bash tool calls only (not raw `pty:write` or non-`HookServer` providers); recommended `faes-secret-guard.mjs --staged` as a local Git `pre-commit` hook for human commits.
- **`S-04` SBOM Generated (`docs/FAES-V4.1-SBOM.cdx.json`):** Generated CycloneDX `1.5` SBOM from `package-lock.json` using built-in `npm sbom --package-lock-only --sbom-format cyclonedx` (`925` components, `926` dependencies).

## Tests Added
- `test/phase2-ipc-auth.test.cjs`: Added `app:openExternal enforces trusted IPC sender, scheme allowlist, and credential rejection`.
