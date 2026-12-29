# FAES v4 — Phase 4G.9: Windows Terminal Compatibility Fix

**Date:** 2026-12-14
**Repository:** `D:\FAES-V4\munder-difflin`
**Branch / Checkpoint:** `faes-v4-release-checkpoint` at `5b07fba204e19ea67cd6c2c8252681d70d21fd74`
**GitHub Backup:** `https://github.com/flerkenstudio/flerkenstudio-engineering-system/tree/faes-v4-integration-backup` (`5b07fba204e19ea67cd6c2c8252681d70d21fd74`)

---

## 1. Root Cause

`src/main/terminalOpen.ts` (`createTerminalOpenHandler`, wired to IPC channel `terminal:openAtFolder` in `src/main/index.ts`) unconditionally executed:

```ts
spawnFn('open', ['-a', 'Terminal', auth.path])
```

`open -a Terminal` is macOS-specific and fails on Windows (`ENOENT`). The integrated `pty:spawn` pipeline (`src/main/pty.ts`) is already cross-platform and was left untouched.

---

## 2. Changed Files

| File | Change |
| --- | --- |
| `src/main/terminalOpen.ts` | Added `platform?: NodeJS.Platform` dependency (defaulting to `process.platform`), extracted shared `runSpawn()` helper with `shell: false` and double-settlement guard, and implemented platform-aware dispatch (`win32`, `darwin`, unsupported platforms such as `linux`). |
| `test/phase2-ipc-auth.test.cjs` | Passed `platform: 'darwin'` to the existing macOS `terminal:openAtFolder` behavioral test so its `open -a Terminal` assertion remains deterministic when executed on Windows. |
| `test/phase4g9-terminal-open.test.cjs` | Added 6 unit tests covering Windows (`wt.exe` primary + `cmd.exe` `ENOENT` fallback), macOS, Linux, unauthorized sender/CWD/invalid directory rejection, spawn/exit error propagation, spaces & shell-special characters, and `shell: false`. |

---

## 3. Implementation & Security Analysis

- **Windows (`win32`):**
  1. Primary: `spawnFn('wt.exe', ['-d', auth.path], { shell: false })`.
  2. Fallback on `ENOENT` only (when `wt.exe` is not installed): `spawnFn('cmd.exe', ['/c', 'start', '', 'cmd.exe'], { cwd: auth.path, shell: false })`. Passing `auth.path` via `cwd` (`lpCurrentDirectory`) rather than interpolating it into `cmd.exe` arguments prevents shell metacharacter (`&`, `^`, `(`, `)`, `%TEMP%`, `$`) or whitespace splitting/interpretation.
  3. Non-`ENOENT` errors (e.g. `EACCES`) and non-zero exit codes propagate as `{ ok: false, error }` without silent fallback.
- **macOS (`darwin`):** Preserves `spawnFn('open', ['-a', 'Terminal', auth.path], { shell: false })`.
- **Linux (`linux`) & other platforms:** No external terminal launcher exists in the codebase; returns `{ ok: false, error: 'Opening an external terminal is not supported on <platform>' }` without spawning an unconfigured binary.
- **Preserved Security Controls:**
  - `checkTrustedIpcSender(evt)` runs first.
  - `cwd` string/non-empty/NUL-byte validation preserved.
  - `PathAuthorizer.authorizeAgentCwd(cwd, sender.webContentsId)` preserved.
  - `lstatFn(auth.path)` symlink rejection and directory check preserved.
  - No renderer-controlled executable names; `shell: false` enforced on all spawns.

---

## 4. Verification & Test Results

- **Focused terminal & IPC auth tests** (`node --test test/phase4g9-terminal-open.test.cjs test/phase2-ipc-auth.test.cjs`):
  - **15 / 15 passed** (0 failed, 0 skipped).
- **TypeScript typecheck** (`npm run typecheck` -> `typecheck:node` + `typecheck:web`):
  - **PASS** (exit code `0`).
- **All 9 existing FAES suites + new Phase 4G.9 suite** (`node --test test/phase1-path-auth.test.cjs test/phase2-ipc-auth.test.cjs test/phase3-fs-hardening.test.cjs test/phase4d-faes-skills.test.cjs test/phase4d-helpers.test.cjs test/phase4d-ledger.test.cjs test/phase4e-guard-sync.test.cjs test/phase4e-ledger-ui.test.cjs test/phase4e-ui-layer.test.cjs test/phase4g9-terminal-open.test.cjs`):
  - **65 / 65 passed** (0 failed, 0 skipped), compared to **59 / 59** baseline (+6 new tests).

---

## 5. Git Status & Remaining Limitations

- **Git status (`D:\FAES-V4\munder-difflin`):**
  - Branch: `faes-v4-release-checkpoint` (`5b07fba204e19ea67cd6c2c8252681d70d21fd74`), no commits or pushes made in Phase 4G.9.
  - Modified: `src/main/terminalOpen.ts`, `test/phase2-ipc-auth.test.cjs`.
  - Untracked: `test/phase4g9-terminal-open.test.cjs`, `docs/FAES-V4-PHASE-4G4-SECURITY-AUDIT.md`, `docs/FAES-V4-PHASE-4G5-GUI-VERIFICATION.md`, `docs/FAES-V4-PHASE-4G6-SOURCE-CODE-IMPLEMENTATION-AUDIT.md`, `docs/FAES-V4-PHASE-4G9-WINDOWS-TERMINAL-FIX.md`, `docs/FAES-V4-GITHUB-BACKUP-AND-TERMINAL-FIX-REPORT.md`.
  - Existing local backup `D:\FAES-V4\munder-difflin-backup-20261214-151800` preserved untouched.
- **Limitations:**
  - Terminal dispatch tests use mocked `spawn`; an interactive Windows GUI window launch via Electron was not executed in this headless verification pass.
  - Linux external folder-terminal launch returns an explicit unsupported-platform error until a Linux terminal preference/launcher is added.
