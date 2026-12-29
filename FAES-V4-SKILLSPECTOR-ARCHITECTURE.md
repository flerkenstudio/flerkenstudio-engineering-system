# FAES v4 — NVIDIA SkillSpector Integration Architecture (Stage A)

**Date:** 2026-12-28
**Stage:** Stage A — Architecture & Implementation Plan Only (No source code modified)
**Design Principle:** Simplicity-first (`/ponytail`) — isolated optional CLI subprocess adapter, zero duplicate skill managers, zero embedded Python dependencies.

---

## 1. Feature-Overlap and Duplication Matrix

| Capability | Existing FAES Component | SkillSpector Capability | Integration Decision |
|---|---|---|---|
| Skill discovery & listing | `src/main/skills.ts` (`listLocalSkills`, `loadCatalog`) | Input ingestion (`resolve_input.py`, `multi_skill.py`) | **Reuse FAES** — FAES remains the sole skill discovery & catalog owner. |
| Skill installation & uninstall | `src/main/skills.ts` (`installSkill`, `uninstallSkill`) | None | **Reuse FAES** — Add an optional pre-activation scan gate before writing to `~/.claude/skills/`. |
| Staged commit secret detection | `src/main/faesHelpers.ts` (`faes-secret-guard.mjs`) | Static secret/exfil patterns | **Keep both distinct** — Secret Guard protects `PreToolUse` `git commit`; SkillSpector scans skill packages pre-install. |
| Repo verification ledger | `src/main/faesHelpers.ts` (`verify-ledger.py`) | `inspection_ledger.py` (per-scan completeness) | **Keep both distinct** — FAES Ledger verifies repo evidence; SkillSpector's ledger metadata maps to `analysisCompleteness`. |
| Skill vulnerability & prompt-injection patterns | `skills/security-audit` (agent guidance only) | 15 `static_patterns_*.py` modules + 5 `yara_rules/*.yar` | **Integrate** via SkillSpector CLI (`--no-llm --format json`). |
| AST & taint analysis | None for skills | `behavioral_ast.py`, `behavioral_taint_tracking.py` (Tree-sitter + Python AST) | **Integrate** — Normalized into FAES `SkillScanFinding` (`analyzer: 'behavioral'`). |
| Supply-chain CVE lookup | None for skill deps | `osv_client.py` / `osv_local_db.py` (SC4) | **Integrate** — Document `api.osv.dev` coordinate egress and `SKILLSPECTOR_OSV_DB_PATH` offline mode. |
| MCP tool-poisoning / least-privilege | `src/shared/mcpCatalog.ts` (static catalog) | `mcp_tool_poisoning.py`, `mcp_least_privilege.py`, `mcp_rug_pull.py` | **Integrate** — Surface MCP findings in skill scan report without duplicating MCP management. |
| Risk scoring (0–100) | None | `_RISK_SEVERITY_BANDS` (`LOW` / `MEDIUM` / `HIGH` / `CRITICAL`) | **Integrate verbatim** — Preserve 0–100 score and verdict (`SAFE` / `CAUTION` / `DO_NOT_INSTALL`). |
| Security report UI | `SkillsTab.tsx` + `SettingsModal.tsx` | JSON / Markdown / SARIF | **Adapt into FAES UI** — Render scan summary, findings, and export (JSON/MD/SARIF) inside `SkillsTab.tsx`. |
| Agent runtime & MCP servers | Munder Difflin `PtyManager`, `HookServer`, `mcpDefaults` | `mcp_server.py`, `providers/` | **Reuse FAES** — Do not run SkillSpector's MCP server or provider runners. |

---

## 2. Modular Integration Architecture

Following `/ponytail` simplicity-first engineering and existing `src/main/faesHelpers.ts` conventions, keep the integration small, cohesive, and strictly isolated:

```text
src/shared/skillScan.ts                 # Shared types, severity/completeness mapping, policy defaults, normalizer
src/main/security/skill-spector/
  ├── skillSpectorAdapter.ts            # Runtime discovery (isolated venv / WSL), version probe, safe execFile (--no-llm --format json), timeout, maxBuffer, AbortController
  ├── skillScanService.ts               # Path authorization, sequential scan queue, archive/size bounds, temp cleanup, baseline suppression, report export (JSON/MD/SARIF)
  └── skillScanIpc.ts                   # Trusted IPC handlers (checkTrustedIpcSender + PathAuthorizer)
```

### Key Architectural Boundaries
1. **Fixed / Validated Executable Resolution:**
   - Main process only; renderer never supplies an executable path.
   - Looks for pinned `skillspector` binary in an isolated user-provisioned venv (`<userData>/skillspector-venv/Scripts/skillspector.exe` on Windows, `bin/skillspector` on POSIX) or validated `PATH` / WSL2 fallback.
2. **Safe Subprocess Execution:**
   - `execFile(exe, args, { shell: false, windowsHide: true, timeout: 60_000, maxBuffer: 8 * 1024 * 1024 })` — zero shell interpolation.
   - Target path validated via `PathAuthorizer` / canonical path checks (no UNC, no device paths, no traversal, no symlink escape).
   - Scanned skill code is **never** executed.
3. **Scan Modes:**
   - **Static-only (Default):** Passes `--no-llm --format json`.
   - **Offline:** Sets `SKILLSPECTOR_OSV_DB_PATH` when configured; marks `supplyChainCoverage: 'offline-partial'` if no local DB is present.
   - **Enhanced Semantic (Opt-in):** Disabled by default; requires explicit user confirmation modal disclosing configured provider, file-content egress, and cost. Deterministic findings are never dropped if an LLM disagrees.
4. **Installation Security Gate (`src/main/skills.ts` + `SkillsTab.tsx`):**
   - Configurable policy in `HarnessConfig` (`skillScanPolicy`: `'required-for-imports' | 'advisory' | 'off'`, default `'required-for-imports'`).
   - When `installSkill(url, name)` is invoked for a catalog/imported skill: downloads into an isolated staging temp dir (enforcing size/member/traversal/symlink bounds), scans if runtime is available, and requires explicit user review/approval if `HIGH` or `CRITICAL` findings are present (or explicit override if scanner is unavailable/incomplete). Bundled 46 skills are never reinstalled.

---

## 3. Resource & Performance Impact Assessment

- **Electron Core Bundle Size:** `+0` Python dependencies in `package.json` or `asar`. Only ~25–35 KB of TypeScript in `src/main/security/skill-spector/` and `src/shared/skillScan.ts`.
- **Scan Execution Cost:** Sequential queue (`concurrency = 1`) prevents multiple `yara-python` / `tree-sitter` Python processes from spiking RAM/CPU. Each scan is bounded by `60s` timeout and `8 MB` stdout cap with user cancellation support.
- **Startup Impact:** Zero impact on app startup; SkillSpector availability is probed lazily when opening the **Skills** tab or triggering a scan.

---

## 4. Stage B Implementation Plan (Exact Files Expected to Change)

*(Pending explicit user approval before any code changes)*

1. **Create** `src/shared/skillScan.ts` — Normalized finding/report types, 0–100 risk band mapping, completeness status, and baseline suppression helpers.
2. **Create** `src/main/security/skill-spector/skillSpectorAdapter.ts` — Subprocess adapter, executable discovery, `--version` probe, `--no-llm --format json` execution, cancellation, and error handling.
3. **Create** `src/main/security/skill-spector/skillScanService.ts` — Authorized path validation, sequential queue, staged download/archive bounds, baseline persistence, and JSON/Markdown/SARIF export.
4. **Create** `src/main/security/skill-spector/skillScanIpc.ts` — `faes:skillScan*` IPC handlers guarded by `checkTrustedIpcSender`.
5. **Update** `src/main/config.ts`, `src/main/index.ts`, `src/preload/index.ts`, `src/renderer/src/store/config.ts` — Add `skillScanPolicy` / `skillScanLlmOptIn` config fields and preload bridge methods.
6. **Update** `src/main/skills.ts` — Add staged pre-install verification hook (preserving all 46 skills and existing `listLocalSkills` / `loadCatalog` / `uninstallSkill`).
7. **Update** `src/renderer/src/components/SkillsTab.tsx` & `src/renderer/src/components/SettingsModal.tsx` — Add Scan controls, Risk/Severity summary, Finding details, Review/Baseline/Export actions, and Policy/Opt-in settings.
8. **Create** `test/skill-spector-integration.test.cjs` — Unit, security (traversal, zip slip, injection, redaction, timeout, cancel), and synthetic fixture tests.
9. **Update** `README.md`, `THIRD-PARTY-NOTICES.md` (or `FAES-V4-SKILLSPECTOR-INTEGRATION-REPORT.md`), `SECURITY.md`, `CHANGELOG.md` — Preserve NVIDIA Apache-2.0 attribution and document Windows/WSL runtime setup.
