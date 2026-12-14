# FAES v4 — Security Summary

## 1. Trust Boundaries & Main-Process Authorization
- **IPC Sender Validation (`checkTrustedIpcSender` / `validateIpcSender`):** Enforces active `BrowserWindow`, `senderFrame === sender.mainFrame`, and dev/packaged origin checks across all filesystem, Git, dialog, config, PTY, terminal, skills, folder-probe, and ledger IPC handlers.
- **Canonical Path & Least-Privilege Scopes (`src/core/canonicalPath.ts`, `src/main/pathAuth.ts`):** Normalizes Windows drive case/separators, enforces parent/child boundaries, denies device namespaces (`\\.\`, `\\?\`) unconditionally, denies UNC paths unless explicitly registered or window-granted, enforces unconditional deny on `internal` (`userData`, `roster.json`, `roster-backups`) even when nested under approved projects, and separates `projects`, `worktrees`, `hive`, `palace`, `skills`, `container`, and window-scoped `dialog` grants.
- **Filesystem & Git Hardening (`src/main/fs.ts`, `src/main/git.ts`, `src/main/index.ts`):** `verifyOpenedHandle()` (`dev`/`ino`, `isFile()`, `lstat`, `canonicalizeExisting`), deferred `O_TRUNC` in `writeFileText`, `lstat`-based `listDir` / `renameIn` / `fs:trash`, pre-traversal canonical internal-dir exclusion in `searchInRoot`, and canonical active-agent checkout checks in `git:checkout`.
- **PTY, Terminal & Config:** `pty:spawn` and `terminal:openAtFolder` enforce `authorizeAgentCwd`; `config:update` validates `harnessHome`, new `registeredRepos`, and boolean FAES flags; `skills:reveal` confines reveals to canonical `bundledSkillsDirs` + managed skill dirs; `folder:probeHive` replaces arbitrary `fs:statAbs` during onboarding.

## 2. Opt-In FAES Helper Safeguards
- **Secret Guard (`faes-secret-guard.mjs`):** Disabled by default (`faesSecretGuard?: boolean`). Runs `execFile` (`shell: false`, `--staged --json`, 10s timeout, 1 MB buffer) against trusted main-process `hive.registry().agents[agentId].cwd` validated via `authorizeGitCwd`. Blocks unquoted shell grouping, chaining, 23 wrapper prefixes, `-C`/`--git-dir`/`--work-tree`, and `-a`/`-am`/`--all`/`-p`/`--patch`. Fails closed without exposing secrets. Known scope limits: git aliases, custom scripts, non-`Bash` tools, and `git push`.
- **Verification Ledger (`verify-ledger.py`):** Disabled by default (`faesVerificationLedger?: boolean`). Explicit-only `faes:verifyLedger` IPC validates `repoPath` via `authorizeGitCwd` and `['verification-ledger.tsv', 'evidence/verification-ledger.tsv']` via `authorizeFsTarget` + `lstat` non-symlink check, strips Python env-injection variables (`sanitizePythonEnv`), and runs `execFile` (`shell: false`, 15s timeout).

## 3. Residual Risks (All Low / Documented)
1. Path-based TOCTOU windows inherent to Node.js on Windows (mitigated by handle verification and pre-operation canonical rechecks).
2. `runFaesSecretGuardStaged` does not parse `stdout` JSON on exit `0` (canonical helper exits `1` on any finding).
3. `config:changeHome` leaves partial destination files on mid-copy failure (`writeConfig` is not called, so active config remains valid).
4. `HookServer` hook bearer token is per-instance rather than per-agent (guarded by main-process agent `cwd` authorization).
