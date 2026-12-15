# FAES v4.1 — Phase 1: Security Stabilization Plan

**Date:** 2026-12-15  
**Repository:** `D:\FAES-V4\munder-difflin`  
**Baseline:** FAES v4.0.0 (`faes-v4-release-checkpoint`, `16c39115ebb1a270eeac4b507905bf94b0d5cbe5`)  
**Mode:** Inspection and planning only. Zero source, manifest, or Git changes performed.

---

## 1. Findings & Severity

| ID | Finding | Severity | Affected Files & Lines |
|---|---|---|---|
| `S-01` | `app:openExternal` lacks `checkTrustedIpcSender(evt)` and embedded-credential URL check | **Low** | `src\main\index.ts` L6603–6609, `src\preload\index.ts` L1641–1642 |
| `S-02` | Windows `O_NOFOLLOW === 0` kernel TOCTOU & non-symlink reparse-point limits | **Low** | `src\main\fs.ts` L77–128, `src\core\canonicalPath.ts` L86–105 |
| `S-03` | Secret Guard only intercepts `HookServer` `PreToolUse` Bash tool calls | **Informational** | `src\core\hookServer.ts` L770–805, `src\main\index.ts` L889–906, `src\main\faesHelpers.ts` |
| `S-04` | No SBOM generation integrated into build/release workflow | **Informational** | `package.json`, `package-lock.json` (`npm sbom` available in `npm 10.9.9`) |

---

## 2. Detailed Root Cause & Proposed Fixes

### `S-01`: `app:openExternal` Missing `checkTrustedIpcSender(evt)` & Credential Check
- **Root Cause:** `ipcMain.handle('app:openExternal', async (_evt, url: unknown) => ...)` (`src\main\index.ts` L6603–6609) validates `typeof url === 'string' && /^(x-apple\.systempreferences:|ms-settings:|https:\/\/)/.test(url)`, but does not call `checkTrustedIpcSender(evt)` and does not reject `https://user:pass@...` URLs (unlike `isWebAddress()` in `src\main\navigationGuard.ts` L66–69).
- **Proposed Fix (Implementation Phase 2):**
  1. Call `const sender = checkTrustedIpcSender(evt); if (!sender.ok) return sender;` at the start of `app:openExternal`.
  2. For `https://` URLs, parse with `new URL(url)` and reject if `u.username` or `u.password` is non-empty (matching `navigationGuard.ts`).
- **Risks & Compatibility:** Low risk; `BrowserWindow` already enforces `sandbox: true`, `contextIsolation: true`, and `navigationGuard.ts`. Extracting a small testable helper `createOpenExternalHandler` (matching `createTerminalOpenHandler`) keeps IPC unit testing clean without breaking `window.cth.openExternal(url)`.

### `S-02`: Windows TOCTOU & Reparse-Point Limitations
- **Root Cause:** On Windows, `fs.constants.O_NOFOLLOW` is `0`, so `open()` cannot atomically refuse a final-component symlink/reparse point at the kernel boundary; additionally, `lstat.isSymbolicLink()` detects symlinks and junctions but not exotic Windows reparse-point tags (e.g., cloud-file placeholders or deduplication reparse points).
- **Assessment:** `verifyOpenedHandle()` (`src\main\fs.ts` L96–128) already defers `O_TRUNC`, checks `fdStat.isFile()`, `lstat.isSymbolicLink()`, `dev`/`ino` match, and post-open `canonicalizeExisting()`.
- **Proposed Action:** Retain existing fail-closed `verifyOpenedHandle()` and `safeResolve()` behavior; do **not** add native Win32 addons (to avoid build/ABI regressions). Document clearly as an accepted platform boundary unless future Win32 `FILE_FLAG_OPEN_REPARSE_POINT` inspection is explicitly scoped.

### `S-03`: Secret Guard Coverage Across Execution Paths
- **Root Cause:** `createPreToolUseSecretGuard` (`src\main\index.ts` L889–906, `src\core\hookServer.ts` L770–805) runs on `HookServer` `PreToolUse` events. Direct user terminal commands (`pty:write` / interactive shell) and CLI providers that do not emit `PreToolUse` Bash hooks to `HookServer` do not pass through this gate.
- **Proposed Action:** Preserve current `HookServer` `PreToolUse` gate and `ControlRegistry` precedence. Do **not** intercept raw `pty:write` keystrokes (which would break interactive terminal UX). In v4.1 documentation/UI tooltips, keep the `HookServer` `PreToolUse` scope explicit and recommend a local Git `pre-commit` hook using `faes-secret-guard.mjs --staged` for human/interactive commits.

### `S-04`: Practical SBOM Generation Without Installing Packages
- **Root Cause:** No SBOM step was configured in v4.0.0.
- **Assessment:** `npm 10.9.9` (already installed in `D:\FAES-V4\tools\node-v22.24.0-win-x64`) includes built-in `npm sbom` (`--package-lock-only --sbom-format cyclonedx` and `--sbom-format spdx`), requiring **zero** new dependencies.
- **Proposed Fix (Implementation Phase 2):** Add a non-destructive release script or CI step running `npm sbom --package-lock-only --sbom-format cyclonedx` to emit `dist/flerkenstudio-0.6.0-sbom.cdx.json` during release builds.

---

## 3. Additional Security Regression Tests Required

1. **`app:openExternal` behavioral tests (new/extended in `test/phase2-ipc-auth.test.cjs`):**
   - Reject untrusted sender (wrong origin, subframe, missing window) without calling `shell.openExternal`.
   - Reject `file:`, `http:`, `javascript:`, `cmd:` schemes and `https://user:pass@example.com` credential-bearing URLs.
   - Allow trusted sender with `https://example.com`, `ms-settings:...`, `x-apple.systempreferences:...`.
2. **`npm sbom` dry-run validation:** Verify `npm sbom --package-lock-only --sbom-format cyclonedx` exits `0` against existing `package-lock.json` and emits valid JSON.

---

## 4. Recommended Implementation Order (For v4.1 Phase 2, Pending Approval)

1. Extract and harden `app:openExternal` (`checkTrustedIpcSender` + credential-free `https://` check) and add unit tests in `test/phase2-ipc-auth.test.cjs`.
2. Verify `npm sbom --package-lock-only --sbom-format cyclonedx` output and document SBOM generation in release workflow.
3. Run `npm run typecheck`, `npm run check:links`, `node tools/validate-faes-packaging.cjs`, and all 10+ FAES/terminal regression suites.
