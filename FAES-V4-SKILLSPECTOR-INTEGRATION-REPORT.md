# FAES v4 — NVIDIA SkillSpector Integration Report (Stage B)

**Date:** 2026-12-28
**Upstream Repository:** `https://github.com/NVIDIA/SkillSpector.git`
**Pinned Version / Commit:** `2.14.0` / `c41a67a6e4a1832d0af964e4880f3f930863f602`
**Upstream License:** `Apache-2.0` (`Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES`)

---

## 1. Implementation Summary

NVIDIA SkillSpector has been integrated as an **optional, isolated, out-of-process Python CLI security scanner** inside FAES v4:

- **Shared Contract (`src/shared/skillScan.ts`):** Defines pinned upstream constants, `SkillScanMode` (`static` | `enhanced` | `offline`), `SkillScanPolicy` (`required-for-imports` | `advisory` | `off`), `normalizeSkillSpectorReport()` (supporting both SkillSpector `v2.14.0` CLI `--format json` output and snapshot shapes), `evaluateSkillInstallGate()`, `formatSkillScanMarkdown()`, and `redactSkillScanText()`.
- **Subprocess Adapter (`src/main/security/skill-spector/skillSpectorAdapter.ts`):** Discovers SkillSpector in an isolated `<userData>/skillspector-venv`, `FAES_SKILLSPECTOR_BIN`, `PATH`, or `wsl.exe` fallback; probes `--version` (`SkillSpector v2.14.0`); executes `execFile(..., { shell: false, windowsHide: true })` with `60s` timeout, `8 MB` `maxBuffer`, `AbortSignal` cancellation, and `--no-llm` enforced unless `mode === 'enhanced' && llmOptIn === true`.
- **Scan Service (`src/main/security/skill-spector/skillScanService.ts`):** Enforces `authorizeSkillScanTarget()` against canonical allowed skill roots, runs scans sequentially, manages reversible atomic baseline exceptions (`skill-scan-baseline.json`), and exports JSON/Markdown/SARIF reports.
- **IPC & Install Gate (`src/main/security/skill-spector/skillScanIpc.ts`, `src/main/skills.ts`, `src/main/index.ts`, `src/preload/index.ts`):** Registers 7 `faes:skillScan*` IPC handlers guarded by `checkTrustedIpcSender`, and wires `preActivateScan` into `installSkill()` before `renameSync(staging, dest)`.
- **UI Integration (`src/renderer/src/components/SkillsTab.tsx`, `src/renderer/src/components/SettingsModal.tsx`):** Adds Skill Security overview bar, mode selector, `Scan` / `Scan all` / `Cancel scan` controls, inline findings/risk-score/completeness display, `Mark reviewed`, `Allow baseline`, `JSON`/`MD`/`SARIF` export, pre-install gate review/override prompt, and Settings policy + opt-in LLM consent controls.

---

## 2. Final Feature-Overlap & Non-Duplication Verification

- **46 Skills Preserved:** `node tools/validate-faes-packaging.cjs` confirms **17 Munder Difflin + 29 FAES = 46 skills** and **2 FAES helper scripts** (`faes-secret-guard.mjs`, `verify-ledger.py`) with zero duplicates.
- **Zero Duplication:** No SkillSpector skills, `.opencode/` extensions, or duplicate MCP servers were copied into FAES. Skill discovery/installation remains solely in `src/main/skills.ts`.

---

## 3. Runtime, Windows & Network Limitations

- **Optional Runtime:** FAES continues operating normally when Python or SkillSpector is not provisioned (`scannerStatus.available === false`).
- **Windows Provisioning:** Verified on Windows 11 x64 using an isolated Python `3.12.10` venv (`D:\FAES-V4\test-data\skillspector-venv`). On WDAC-locked Windows hosts where unsigned `yara-python`/`tree-sitter` wheels are blocked, WSL2 (`wsl.exe`) is supported as an explicit fallback.
- **Network Egress:** Static mode (`--no-llm`) never sends skill contents to LLMs; SC4 queries `https://api.osv.dev` with dependency coordinates unless `skillScanOsvDbPath` (`SKILLSPECTOR_OSV_DB_PATH`) is set.
