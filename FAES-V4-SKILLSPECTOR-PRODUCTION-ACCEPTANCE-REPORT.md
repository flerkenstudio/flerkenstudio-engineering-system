# FAES v4 — Stage C: SkillSpector Production Acceptance Report

**Date:** 2026-12-28
**Product:** FlerkenStudio (`munder-difflin` `0.6.0`, App ID `in.munderdiffl.app`)
**Upstream Scanner:** NVIDIA SkillSpector `v2.14.0` (`c41a67a6e4a1832d0af964e4880f3f930863f602`, `Apache-2.0`)
**Overall Assessment:** **CONDITIONALLY READY**

---

## 1. Packaged Runtime Verification

- **Rebuilt Packaged Windows Build (`electron-builder --win`):**
  - `dist\win-unpacked\FlerkenStudio.exe`, `dist\FlerkenStudio-0.6.0-win-x64-setup.exe`, and `dist\FlerkenStudio-0.6.0-win-x64-portable.exe` built cleanly after Stage B.
- **Clean User-Machine Simulation (No Python Venv / No `FAES_SKILLSPECTOR_BIN`):**
  - Launched `dist\win-unpacked\FlerkenStudio.exe` with an isolated `--user-data-dir` (`D:\FAES-V4\test-data\stage-c-packaged`).
  - Window `Main Office` opened cleanly and closed with `0` leftover processes.
  - Verified in GUI (`stage-c-unavailable-error.png`) that when SkillSpector is not provisioned, the Skills bar shows `Scanner not provisioned (optional)`, and clicking `Scan` produces `INCOMPLETE | Risk: N/A/100 | Completeness: failed (unknown)` with `NVIDIA SkillSpector CLI not found in isolated Python 3.12 venv, PATH, or WSL.` — zero crashes and zero dependency on developer `PATH`.
- **Provisioned Isolated Python 3.12 Venv (`D:\FAES-V4\test-data\skillspector-venv`):**
  - Verified `SkillSpector 2.14.0` discovery and `--version` detection in both `test/skill-spector-integration.test.cjs` and the live Electron GUI.
  - **User Provisioning Note:** End users enabling SkillSpector on Windows must create an isolated Python 3.12+ venv under `<userData>/skillspector-venv` (or WSL2 on WDAC-locked hosts) and install pinned `skillspector==2.14.0` (`@ c41a67a6e4a1832d0af964e4880f3f930863f602`).

---

## 2. GUI Functional Verification & Screenshots

Verified in real Electron GUI runs (`stage-c-gui-acceptance.cjs`):

- **Skills Security Overview:** Displays scanner status (`SkillSpector 2.14.0` vs `Scanner not provisioned (optional)`), `Scanned`, `Findings`, `High/Crit` counters, mode selector (`Static only (--no-llm)`, `Offline`, `Enhanced (LLM opt-in)`), and `Scan all` / `Cancel scan` controls.
- **Clean & Vulnerable Synthetic Skill Scans:**
  - `clean-skill`: `SAFE`, `Risk: 0/100`, `Completeness: complete (osv-live)`, `0` findings.
  - `vuln-skill`: `DO_NOT_INSTALL`, `Risk: 87/100`, `Completeness: complete (osv-live)`, `[HIGH] P1 SKILL.md:8 Instruction Override` and supporting details.
- **Actions:** Verified `Mark reviewed` (`REVIEWED` chip), `JSON` / `MD` / `SARIF` export buttons, `Allow baseline` (`BASELINED` chip on rescan), and reversible baseline removal (`skillScanBaselineRemove`).
- **Settings & LLM Consent Disclosure:** Verified `Skill Security Gate (NVIDIA SkillSpector)` (`Required for imports` default) and `SkillSpector Enhanced LLM Analysis` (`off` default with explicit file-content egress & cost disclosure) in **Settings → Autonomy & Budgets**.
- **Screenshots Captured:**
  - `stage-c-unavailable-error.png`
  - `stage-c-skills-overview.png`
  - `stage-c-skills-vuln-findings.png`
  - `stage-c-settings-skillspector.png`

---

## 3. Installation Security Gate & Security Boundary Audit

- **Pre-Activation Gate (`src/main/skills.ts` + `src/main/index.ts`):** `installSkill()` downloads into `.installing/<dir>-<hex>`, runs `preActivateScan` before `renameSync(staging, dest)`, blocks `HIGH` / `CRITICAL` / `INCOMPLETE` / `FAILED` scans under `required-for-imports`, cleans `.installing/`, and requires explicit `allowOverride` (`Install anyway`) to bypass. All 46 bundled skills remain intact.
- **Security Boundaries Verified:**
  - `checkTrustedIpcSender` enforced on all 7 `faes:skillScan*` IPC handlers (`skillScanIpc.ts`).
  - `authorizeSkillScanTarget()` enforces canonical `realpathSync` containment inside authorized skill roots, rejecting out-of-root, `..` traversal, UNC (`\\...`), device-namespace (`\\?\...`), and symlink targets (`skillScanService.ts`).
  - `execFile(..., { shell: false, windowsHide: true })` with `60s` timeout, `8 MB` `maxBuffer`, `AbortSignal` cancellation, and `redactSkillScanText()` on descriptions/evidence/errors (`skillSpectorAdapter.ts`, `skillScan.ts`).
  - Reversible atomic baseline persistence (`skill-scan-baseline.json`).

---

## 4. Final Regression Results

- `tsc --noEmit -p tsconfig.node.json` & `tsconfig.web.json`: **PASS** (`0` errors)
- `node tools/validate-faes-packaging.cjs`: **PASS** (`17 Munder Difflin + 29 FAES skills (46 total), 2 helper scripts verified`)
- `node tools/check-release-links.cjs`: **PASS** (`v0.6.0`)
- `git diff --check`: **PASS**
- `node --test test/skill-spector-integration.test.cjs test/phase4d-faes-skills.test.cjs test/phase4e-ui-layer.test.cjs test/phase4d-helpers.test.cjs test/phase2-ipc-auth.test.cjs test/skills.test.cjs`: **44/44 PASSED** (`0` failed, `0` skipped)

---

## 5. Limitations, Unresolved Risks & Readiness Classification

- **Limitations / Unresolved Risks:**
  1. **Optional External Python Runtime:** SkillSpector is not bundled inside the Electron installer; end users must provision an isolated Python 3.12+ venv (or WSL2 on WDAC-enforced Windows endpoints) to activate scanning.
  2. **Live GitHub Catalog Install Gate:** Tested end-to-end via staged `installSkill` fixtures rather than fetching live third-party repositories over `api.github.com`.
  3. **Unsigned Windows Binaries:** `dist\win-unpacked\FlerkenStudio.exe` and installers remain unsigned (`NotSigned`).
- **Classification:** **CONDITIONALLY READY** — Ready for release as an optional security capability (fails safe when unprovisioned, enforces pre-install gating and strict IPC/path boundaries when provisioned), subject to documenting the isolated Python 3.12 venv setup for users and code-signing the Windows installer before public distribution.
