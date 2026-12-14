# FAES v4 Canonical Skill Integration

Munder Difflin integrates all **29 canonical FAES v4 skills** alongside its **17 built-in skills** (**46 bundled skills total**, zero name collisions) using a hybrid development + packaged `extraResources` architecture. FAES (`flerkenstudio-engineering-system`) remains the single canonical source of skill content.

---

## 1. Architecture Overview

- **Development (`!app.isPackaged`):**
  - Built-in skills are loaded from `<repo>/resources/skills`.
  - Canonical FAES skills are loaded directly from the sibling repository `../flerkenstudio-engineering-system/skills` (or main-process `FAES_SKILLS_DIR` when explicitly set).
  - `resolveFaesSkillsDir()` in `src/main/skills.ts` validates that the directory is absolute, non-UNC, non-device-namespace, does not overlap `userData`, and contains all 29 canonical FAES skills (`CANONICAL_FAES_SKILLS`).
  - If the sibling FAES checkout is absent in standalone dev mode, Munder Difflin falls back gracefully to its 17 built-in skills without failing. If `FAES_SKILLS_DIR` points to an invalid or incomplete directory, it is rejected rather than silently loading partial skills.

- **Production (`app.isPackaged`):**
  - `electron-builder.yml` `extraResources` merges `../flerkenstudio-engineering-system/skills` (excluding top-level `README.md`) into `<process.resourcesPath>/skills` alongside `resources/skills`.
  - Supporting subdirectories (`references/`, `scripts/`, `agents/`, and `security-audit/` docs/validators) are preserved.
  - Packaged builds require no external FAES checkout at runtime.
  - Run `node tools/validate-faes-packaging.cjs` before packaging to fail fast if the canonical FAES skill tree or helper scripts are missing or incomplete.

---

## 2. Precedence & Agent Provisioning

- `listLocalSkills()` (`src/main/skills.ts`) scans all bundled directories plus user (`~/.claude/skills`, `~/.config/opencode/plugin`, `~/.codex/plugins`) and project (`<cwd>/.claude/skills`, `<cwd>/.opencode/plugin`) locations.
- Deduplication preserves **`project > user > bundled`** precedence.
- `copyBundledSkillTrees()` (`src/main/hive.ts`) copies each skill folder containing `SKILL.md` (including `references/`, `scripts/`, `agents/`, and `security-audit/` files) into `<agentHiveDir>/.claude/skills/`, skipping non-skill top-level files (`README.md`) and symlinks.

---

## 3. External Helper Scripts & Optional CLIs

- **Canonical helper scripts** referenced by `secret-scanning` and `verified-engineering`:
  - `scripts/faes-secret-guard.mjs`
  - `scripts/verify-ledger.py`
  - **Development lookup:** `resolveFaesHelperScript()` resolves directly from `<faesRoot>/scripts/<name>`.
  - **Production lookup:** `electron-builder.yml` packages them into `<process.resourcesPath>/faes-scripts/<name>` without maintaining duplicate copies in Munder Difflin.
- **Optional external CLIs (`trufflehog`, `ocr`, `bla-agents`):**
  - Never bundled or auto-installed.
  - When absent, `secret-scanning` falls back to `faes-secret-guard.mjs` (heuristic scan), `code-review-ocr` skips to `code-review` + `ponytail-review`, and `release-hardening` remains opt-in only.

---

## 4. Security Boundaries

- **Main-process-only path resolution:** `FAES_SKILLS_DIR` is read only in the main process (`process.env`). Renderers cannot override bundled skill roots via IPC.
- **UNC & device namespace rejection:** `validateFaesSkillsDirectory()` and `authorizeSkillReveal()` reject device namespaces (`\\.\`, `\\?\`), UNC paths, and `userData` overlaps (`allowUnc: false`).
- **`skills:reveal` confinement:** `PathAuthorizer.authorizeSkillReveal()` (`src/main/pathAuth.ts`) permits reveal only inside canonical bundled/managed skill directories and continues rejecting projects, sibling directories, traversal (`..`), and symlink/junction escapes.

---

## 5. Updating FAES Skills

1. Update or pull `D:\FAES-V4\flerkenstudio-engineering-system`.
2. Run `node scripts/validate.mjs` in the FAES repository.
3. Run `node tools/validate-faes-packaging.cjs` in `munder-difflin` before building a release.
4. No skill files need to be hand-copied into `munder-difflin`.

---

## 6. Opt-In PreToolUse Secret Guard (`faes-secret-guard.mjs`)

- **Default state:** Disabled by default (`HarnessConfig.faesSecretGuard` is `false` / unset). Enable by setting `"faesSecretGuard": true` in `config.json`.
- **Operations covered:** Claude `PreToolUse` `Bash` invocations classified as `git commit` (`createPreToolUseSecretGuard()` in `src/main/faesHelpers.ts` wired into `HookServer.handle()` in `src/core/hookServer.ts`).
  - Simple `git commit` commands run `faes-secret-guard.mjs --staged --json` via `execFile` (no shell) in the agent's **trusted main-process `hive.registry().agents[agentId].cwd`** after `PathAuthorizer.authorizeGitCwd(..., 'read')` validation.
  - Chained (`&&`, `;`, `|`), subshell (`$(...)`, backticks), shell-wrapped (`bash -c`, `sh -c`, `eval`), external-repo (`-C`, `--git-dir`, `--work-tree`), or auto-staging (`-a`, `--all`, `-p`, `--patch`) `git commit` commands fail closed (`permissionDecision: 'deny'`) because `--staged` cannot verify un-staged or external changes beforehand.
- **Failure behavior (fail-closed):**
  - Exit `0`: allowed.
  - Exit `1` (findings): blocked; diagnostic includes rule, file, and line only (never raw secret values).
  - Exit `2`, timeout, missing helper, malformed JSON, missing/unauthorized agent `cwd`, or internal error: blocked (`permissionDecision: 'deny'`).
- **Renderer event (`faes:guardBlocked`):** When an eligible `git commit` for a known registered agent is blocked by the opt-in guard, `HookServer` broadcasts `{ agentId, project, timestamp, category: 'secret-guard', reason, operation: 'git-commit' }` over the existing window sink (`useHive.ts` -> bounded `Agent.faesGuardEvents`, cleared on agent exit/fresh start). Unknown agent identities fail closed without emitting misleading events, and secret values/raw stdout/stderr never appear in the payload.
- **Known bypasses & limitations:**
  - Git aliases, custom wrapper scripts (e.g. `./commit.sh`), and non-`Bash` tools are not intercepted.
  - `--path` directory scanning is never invoked by this hook.
- **Why `git push` is not covered in Phase 4D.3.2:** `faes-secret-guard.mjs --staged` only inspects the Git index (`git diff --cached`) before a commit is created. `git push` transmits already-committed history, which requires commit-range/history scanning (e.g. `trufflehog git`) rather than a staged-diff check.

---

## 7. Opt-In Verification Ledger (`verify-ledger.py`)

- **Default state:** Disabled by default (`HarnessConfig.faesVerificationLedger` is `false` / unset). Enable explicitly with `"faesVerificationLedger": true` in `config.json`.
- **Explicit user-initiated workflow:** Invoked only through `window.api.verifyFaesLedger(repoPath)` → `faes:verifyLedger` IPC (`createVerifyLedgerHandler` in `src/main/faesHelpers.ts`), never automatically on `PreToolUse`, `PostToolUse`, `Stop`, or agent startup (because ledger hashing requires Python 3 and `verified-engineering` restricts ledgers to substantial/high-risk work).
- **Canonical helper & Python 3 resolution:**
  - `resolveFaesHelperScript('verify-ledger.py', ...)` resolves `<faesRoot>/scripts/verify-ledger.py` in dev or `<resourcesPath>/faes-scripts/verify-ledger.py` when packaged.
  - `detectPython3()` probes `py -3` / `python3` / `python` on Windows and `python3` / `python` on POSIX using `execFile` (`shell: false`, sanitized env stripping `PYTHONINSPECT`/`PYTHONSTARTUP`/`PYTHONPATH`/`PYTHONHOME`). Missing Python 3 returns `status: 'python-unavailable'`.
- **Authorized boundaries:**
  - `repoPath` is validated via `PathAuthorizer.authorizeGitCwd(repoPath, 'read', webContentsId)` (only `projects` and `worktrees` scopes; rejects `internal`, `dialog`, UNC unless registered, device namespaces, and unregistered paths).
  - Ledger location is fixed to `verification-ledger.tsv` or `evidence/verification-ledger.tsv` inside the authorized repo, validated via `authorizeFsTarget(..., 'read')` and `lstat` non-symlink checks.
- **Exit-code behavior:** `0` → `passed`; `1` → `failed` (stale/invalid row); `2` → `error` (unreadable/missing columns); timeout → `timeout`. Diagnostics include only bounded ledger status lines, never secrets or unrelated file contents.
- **Known limitation:** No dedicated ledger dashboard UI is added in Phase 4D.4; callers invoke `window.api.verifyFaesLedger(repoPath)` directly or via future UI integration.


