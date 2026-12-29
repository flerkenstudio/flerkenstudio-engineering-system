# FlerkenStudio (FAES v4.0.0) — Security Summary

## 1. Trust Boundaries & Main-Process Authorization
- **Electron Sandbox & Navigation:** `BrowserWindow` enforces `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`; `navigationGuard.ts` locks top-frame navigation to `index.html` and denies `window.open`.
- **IPC Sender Validation (`checkTrustedIpcSender` / `validateIpcSender`):** Enforces active `BrowserWindow`, `senderFrame === sender.mainFrame`, and dev/packaged origin checks across filesystem, Git, dialog, config, PTY, terminal, skills, folder-probe, and ledger IPC handlers.
- **Canonical Path & Least-Privilege Scopes (`src/core/canonicalPath.ts`, `src/main/pathAuth.ts`):** Normalizes Windows drive case/separators, enforces parent/child boundaries, denies device namespaces (`\\.\`, `\\?\`), denies UNC paths unless explicitly registered or window-granted, denies `internal` (`userData`, `roster.json`, `roster-backups`) even when nested under approved projects, and separates `projects`, `worktrees`, `hive`, `palace`, `skills`, `container`, and window-scoped `dialog` grants.
- **Filesystem, Git & Terminal Hardening:** `verifyOpenedHandle()`, deferred `O_TRUNC` in `writeFileText`, `lstat`-based `listDir` / `renameIn` / `fs:trash`, pre-traversal internal-dir exclusion in `searchInRoot`, canonical active-agent checkout checks in `git:checkout`, `authorizeAgentCwd` in `pty:spawn` & `terminal:openAtFolder` (`shell: false`).

## 2. Opt-In FAES Helper Safeguards
- **Secret Guard (`faes-secret-guard.mjs`):** Disabled by default (`faesSecretGuard?: boolean`). Runs `execFile` (`shell: false`, `--staged --json`, 10s timeout, 1 MB buffer) against trusted main-process `hive.registry().agents[agentId].cwd` validated via `authorizeGitCwd`. Emits redacted, bounded, deduplicated `faes:guardBlocked` events.
- **Verification Ledger (`verify-ledger.py`):** Disabled by default (`faesVerificationLedger?: boolean`). Explicit-only `faes:verifyLedger` IPC validates `repoPath` via `authorizeGitCwd` and `['verification-ledger.tsv', 'evidence/verification-ledger.tsv']` via `authorizeFsTarget` + `lstat` non-symlink check, strips Python env-injection variables, and runs `execFile` (`shell: false`, 15s timeout).

## 3. Outstanding Security & Verification Findings (Open / Tracked)

| # | Finding | Severity | Status & Mitigation |
|---|---|---|---|
| 1 | **Unsigned Windows executables** (`FlerkenStudio.exe`, `setup.exe`, `portable.exe`) | **Medium** | **Open** — Triggers Windows SmartScreen warnings; requires Authenticode cert + RFC 3161 timestamp before public distribution. |
| 2 | **Incomplete interactive GUI verification** (Phases 4G.5, 4G.11) | **Medium** | **Not Tested** — Headless smoke tests passed, but interactive desktop UI flows require manual desktop verification. |
| 3 | **Blocked Munder Difflin upgrade test (Test B)** (Phase 4G.11) | **Medium** | **Blocked** — `appId` & `userData` preserved, but live upgrade could not be tested without a disposable Windows VM/profile. |
| 4 | **`app:openExternal` sender & credential validation** (`src/main/openExternal.ts`, `src/main/index.ts` L6604–6610) | **Low** | **Fixed in FAES v4.1** — Enforces `checkTrustedIpcSender(evt)`, `new URL(url)` credential rejection (`!username && !password`), and scheme allowlist (`10/10` `phase2-ipc-auth.test.cjs`). |
| 5 | **Windows TOCTOU & non-symlink reparse-point limitations** (`src/main/fs.ts`, `canonicalPath.ts`) | **Low** | **Accepted Residual Risk** — Windows lacks POSIX `O_NOFOLLOW`; mitigated by `safeResolve` and post-open `verifyOpenedHandle`. |
| 6 | **Secret Guard `HookServer` `PreToolUse`-only coverage** | **Informational** | **By Design** — Intercepts `HookServer` `PreToolUse` Bash tool calls only; direct `pty:write` terminal commands and non-`HookServer` providers are not intercepted. Use `faes-secret-guard.mjs --staged` as a local Git `pre-commit` hook for human commits. |
| 7 | **CycloneDX SBOM generation (`docs/FAES-V4.1-SBOM.cdx.json`)** | **Informational** | **Generated in FAES v4.1** — Built-in `npm sbom --package-lock-only --sbom-format cyclonedx` (`CycloneDX` `1.5`, `925` components). |
