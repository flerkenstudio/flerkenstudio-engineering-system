# FAES v4 — Phase 4G.6.1: Windows Terminal Dispatch Fix

**Date:** 2026-12-14  
**Repository:** `D:\FAES-V4\munder-difflin`  
**Branch / HEAD:** `faes-v4-release-checkpoint` (`5b07fba204e19ea67cd6c2c8252681d70d21fd74`)  
**Backup Verified:** `D:\FAES-V4\munder-difflin-backup-20261214-151800` (`BACKUP_EXISTS=True`)

---

## 1. Repository & Pre-Existing Working-Tree State

Before editing, `git status --short` showed that the Windows terminal dispatch fix and its tests were already present in the working tree:
- Modified: `src/main/terminalOpen.ts`, `test/phase2-ipc-auth.test.cjs`
- Untracked: `test/phase4g9-terminal-open.test.cjs`, `docs/FAES-V4-PHASE-4G9-WINDOWS-TERMINAL-FIX.md`, `docs/FAES-V4-GITHUB-BACKUP-AND-TERMINAL-FIX-REPORT.md`, `docs/FAES-V4-PHASE-4G4-SECURITY-AUDIT.md`, `docs/FAES-V4-PHASE-4G5-GUI-VERIFICATION.md`, `docs/FAES-V4-PHASE-4G6-SOURCE-CODE-IMPLEMENTATION-AUDIT.md`

Per preservation rules, existing working-tree changes were preserved without modification.

---

## 2. Implementation Verified (`src/main/terminalOpen.ts`)

- **Callers:** `src/main/index.ts` L5127–5128 (`ipcMain.handle('terminal:openAtFolder', createTerminalOpenHandler({ checkTrustedIpcSender, pathAuthorizer: () => pathAuthorizer }))`), invoked via `src/preload/index.ts` L872.
- **Security Controls Preserved:**
  - `deps.checkTrustedIpcSender(evt)` (L62–63)
  - Empty / non-string / NUL-byte CWD rejection (L64–66)
  - `authorizer.authorizeAgentCwd(cwd, sender.webContentsId)` (L69–70)
  - `lstatFn(auth.path)` rejecting symlinks and non-directories (L71–78)
- **Platform Dispatch (`L79–96`):**
  - `darwin`: `runSpawn(spawnFn, 'open', ['-a', 'Terminal', auth.path], { shell: false })`
  - `win32`: primary `runSpawn(spawnFn, 'wt.exe', ['-d', auth.path], { shell: false })`, falling back on `ENOENT` only to `runSpawn(spawnFn, 'cmd.exe', ['/c', 'start', '', 'cmd.exe'], { cwd: auth.path, shell: false })`
  - Other platforms (including `linux`): returns `{ ok: false, error: 'Opening an external terminal is not supported on <platform>' }` without spawning.

---

## 3. Verification Results

- `node --test test/phase2-ipc-auth.test.cjs test/phase4g9-terminal-open.test.cjs`: **PASS** (`15` passed, `0` failed, `0` skipped, `exit 0`; uses mocked `spawn` for `wt.exe`/`cmd.exe`/`open`).
- `npm run typecheck` (`typecheck:node` + `typecheck:web`): **PASS** (`exit 0`).

---

## 4. Remaining Issues & Next Phase

- **Note:** Real interactive Windows Terminal (`wt.exe`) / `cmd.exe` window launch was not executed in this headless session (covered via mocked `spawn` in `test/phase4g9-terminal-open.test.cjs`).
- **Next Phase:** **Phase 4G.6.2 — Regression and Security Verification** (requires user approval to proceed).
