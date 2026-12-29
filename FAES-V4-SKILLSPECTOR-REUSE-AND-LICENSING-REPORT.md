# FAES v4 — NVIDIA SkillSpector Reuse and Licensing Report (Stage A)

**Date:** 2026-12-28
**Stage:** Stage A — Research and Architecture Only (No FAES source code modified)
**Upstream Repository:** `https://github.com/NVIDIA/SkillSpector.git`
**Pinned Upstream Commit:** `c41a67a6e4a1832d0af964e4880f3f930863f602` (`2026-12-18 11:03:53 -0800`, PR #1480)
**Upstream Version:** `2.14.0` (`pyproject.toml`)

---

## 1. Upstream Repository & License Audit

- **Primary License:** `Apache License, Version 2.0` (`LICENSE`, `SPDX-License-Identifier: Apache-2.0`, `Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES`).
- **License Compatibility with FAES v4 (MIT):** Compatible. Apache-2.0 permits integration/invocation alongside MIT-licensed FAES code provided NVIDIA's copyright notices, Apache-2.0 license text, and `THIRD_PARTY_NOTICES.md` attributions are preserved.
- **Integration Boundary Decision:** Invoke SkillSpector strictly as an **optional, out-of-process Python CLI subprocess** (`skillspector`) rather than vendoring or copying SkillSpector source code or Python packages into FAES Core (`package.json` / Electron `asar`). This keeps FAES Core free of Python native dependencies and preserves clean license separation.

---

## 2. Dependency & Runtime Requirements Audit

From `pyproject.toml` and `THIRD_PARTY_NOTICES.md`:

- **Python Requirement:** `requires-python = ">=3.12,<3.16"` (Host verified: `Python 3.12.10` present).
- **Compiled / Native Python Dependencies:**
  - `yara-python>=4.5.0` (Apache-2.0) — YARA rule engine (`yara_rules/*.yar`)
  - `tree-sitter==0.25.2`, `tree-sitter-bash==0.25.1`, `tree-sitter-javascript==0.25.0`, `tree-sitter-typescript==0.23.2` — AST parsing
  - `regex==2026.5.9`
- **Pure-Python / Framework Dependencies:**
  - CLI & formatting: `typer>=0.23.0,<0.24` (MIT), `rich>=14.3.0` (MIT), `pyyaml>=6.0.1` (MIT), `pydantic>=2.12.0` (MIT), `packaging>=24.0`, `semver>=3.1,<4`, `pywhatwgurl==0.1.1`
  - HTTP / OSV lookups: `httpx>=0.28.0` (BSD-3-Clause)
  - Optional LLM / LangGraph pipeline (loaded in package dependencies): `langgraph>=1.0.10`, `langchain-core>=1.2.17`, `langchain-openai>=1.1.10`, `langchain-anthropic>=1.4.5`, `langchain-aws>=0.2.0`, `openai>=2.25.0`, `boto3>=1.34.0`, `langsmith>=0.7.30`, `google-auth[requests]>=2.53.0`
  - Optional MCP extra (`skillspector[mcp]`): `mcp>=1.30.0,<2.0.0`

---

## 3. Windows & WSL Compatibility Audit

- **Native Windows Support:**
  - SkillSpector includes `src/skillspector/windows_path.py`, which uses `NtOpenFile` with `OBJ_DONT_REPARSE` and `QueryDosDeviceW` to safely classify Windows paths without following symlinks/junctions.
  - `cli.py` explicitly reconfigures UTF-8 stdout/stderr (`_ensure_utf8_streams()`) for Unicode JSON/SARIF output on Windows.
- **Windows Caveats Identified in Upstream `README.md`:**
  - **Windows Application Control (WDAC):** On endpoints enforcing WDAC, unsigned native Python extensions (`yara-python`, `tree-sitter`) may be blocked from loading.
  - **Mitigation Path (No Docker):** Support an isolated Windows Python venv (`<userData>/skillspector-venv/Scripts/skillspector.exe` or user-configured path) as primary, plus an optional **WSL2 fallback** (`wsl.exe` is present on this Windows 11 host) when WDAC blocks native Python modules on Windows.
  - Never silently fall back to an incomplete or mocked scan; if neither runtime is available, report `scanner_unavailable` clearly.

---

## 4. Network & Data-Egress Behavior

- **Mode A (Static-only, `--no-llm`):**
  - Skill file contents are **never** sent to any LLM provider.
  - **Important:** SC4 (`osv_client.py`) queries `https://api.osv.dev` with declared dependency names/versions (not file contents) unless `SKILLSPECTOR_OSV_DB_PATH` is configured for local OSV snapshots. If `api.osv.dev` is unreachable, SC4 falls back to a small built-in list and marks lookup provenance accordingly.
- **Mode B (Enhanced Semantic, opt-in only):**
  - Transmits analyzer-eligible skill file contents to the user's configured `SKILLSPECTOR_PROVIDER` LLM endpoint. Must require explicit user opt-in and consent disclosure before activation.
- **Mode C (Offline):**
  - Uses local `SKILLSPECTOR_OSV_DB_PATH` if configured; otherwise accurately reports incomplete supply-chain coverage.

---

## 5. Non-Duplication & Skill Preservation Guarantee

FAES v4 already ships **46 skills** (29 canonical FAES skills + 17 Munder Difflin skills) and **2 helper scripts** (`faes-secret-guard.mjs`, `verify-ledger.py`).

- **Preserved:** All 46 skills, `src/main/skills.ts` (`listLocalSkills`, `loadCatalog`, `installSkill`, `uninstallSkill`), `faesSecretGuard`, `faesVerificationLedger`, and `SkillsTab.tsx`.
- **Excluded from SkillSpector:**
  - `skills/skill-inspector/` in upstream SkillSpector will **NOT** be copied into FAES skills.
  - `extensions/skillspector.ts` and `.opencode/` in upstream SkillSpector will **NOT** be copied into FAES.
  - SkillSpector's `mcp_server.py` will **NOT** be launched as a duplicate MCP server; scanning is exposed through FAES's native `SkillScanService` and IPC.
