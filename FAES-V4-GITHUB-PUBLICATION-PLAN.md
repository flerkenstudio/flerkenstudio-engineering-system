# FAES v4 — GitHub Publication Plan

**Target Repository:** `https://github.com/flerkenstudio/flerkenstudio-engineering-system`  
**Target Remote:** `faes` (never push to `origin`)  
**Target Branch:** `v4/main`  
**Preserved Branches:** `main` (`12a02bd8f3a7e914cb48d3c87bfd3e84fb208386`, historical v3.1.0), `faes-v4-release-checkpoint` (`a5f68b9e34da12ce6688c6053f87650771b13a38`)

---

## 1. Current Local & Remote State

- **Local `HEAD` (`faes-v4-release-checkpoint`):** `a5f68b9e34da12ce6688c6053f87650771b13a38`
- **Remote `faes/v4/main`:** `a5f68b9e34da12ce6688c6053f87650771b13a38`
- **Remote `faes/faes-v4-release-checkpoint`:** `a5f68b9e34da12ce6688c6053f87650771b13a38`
- **Remote `faes/main`:** `12a02bd8f3a7e914cb48d3c87bfd3e84fb208386`

---

## 2. Files to Include in the Publication Commit

1. `src/main/shellEnv.ts` — Fixes Windows `where` resolution (`pickWindowsWhereCandidate`) so `.exe`/`.com`/`.cmd`/`.bat` shims win over extensionless POSIX shims.
2. `src/renderer/src/App.tsx` — Closes `SettingsModal` automatically when `AddAgentModal` opens (prevents modal stacking).
3. `test/terminal-automation.test.cjs` — Updates 2 outdated assertions to match `settleDraft()` and non-expiring live drafts (`8/8` passing).
4. `FAES-V4-COMPLETE-VERIFICATION-REPORT.md` — Full Windows E2E verification report.
5. `FAES-V4-WINDOWS-RELEASE-REPORT.md` — Windows release, checksum, signing, and NSIS install/uninstall report.
6. `FAES-V4-CROSS-PLATFORM-REPORT.md` — Cross-platform static audit (`macOS`/`Linux` marked `BLOCKED`).
7. `FAES-V4-FINAL-PROJECT-COMPLETION-REPORT.md` — Final milestone and release readiness summary.
8. `FAES-V4-GITHUB-PUBLICATION-PLAN.md` — This publication plan.

---

## 3. Files to Exclude (and Why)

- **Pre-existing working-tree deletions** (`docs/FAES-V4-GITHUB-BACKUP-*.md`, `docs/FAES-V4-PHASE-4G9-WINDOWS-TERMINAL-FIX.md`, `src/renderer/src/components/{BlockedBanner,CodeEditor,CommandBar,FilesTab,RecentText,TerminalView}.tsx`, `src/renderer/src/hooks/useTypewriter.ts`, `test/phase4g9-terminal-open.test.cjs`): Pre-existing prior to this stabilization pass; excluded so no unrelated cleanup is bundled without explicit user direction.
- **Pre-existing untracked `FAES-V4.1-PHASE-16*.md` files**: Historical local phase notes; excluded unless explicitly requested.
- **Build & test artifacts (`dist/`, `out/`, `D:\FAES-V4\test-data/`)**: Generated binaries/caches; gitignored and never committed.
- **`origin` remote (`HarnessMD/munder-difflin.git`)**: Upstream Munder Difflin remote; **never** pushed to.

---

## 4. Proposed Commit & Push Commands (Pending Explicit Approval)

- **Proposed Commit Message:**
  `fix(faes-v4): stabilize Windows CLI shim resolution, modal stacking, and release docs`
- **Target Publication Flow (only after explicit user approval):**
  1. Stage only the 8 listed files above.
  2. Commit to `v4/main` (or fast-forward `v4/main` from `a5f68b9e3` + new commit).
  3. Push `v4/main` to `faes` (`git push faes v4/main`).
  4. Verify `git ls-remote faes refs/heads/v4/main` matches the new commit SHA while `faes/main` remains `12a02bd8f3a7e914cb48d3c87bfd3e84fb208386`.
