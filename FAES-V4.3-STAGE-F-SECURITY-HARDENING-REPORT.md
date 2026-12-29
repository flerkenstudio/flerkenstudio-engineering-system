# FAES v4.3 — Stage F: Security Hardening Report

**Date:** 2026-12-29
**Branch:** `v4/main`
**Status:** **COMPLETE**

---

## 1. Security Boundaries Audited

| Area | Control Verified | Implementation |
|---|---|---|
| **F1 — Subprocess Execution** | `execFile` with `windowsHide: true`, no shell (`shell: false` equivalent), `isSafeRegularFile` check on binary (rejects UNC, device namespace, symlinks), `PROBE_TIMEOUT_MS` (5 s) / `DEFAULT_TIMEOUT_MS` (60 s), `DEFAULT_MAX_BUFFER` (8 MiB), `AbortSignal` cancellation, fail-closed on invalid JSON / timeout / buffer overflow | `src/main/security/skill-spector/skillSpectorAdapter.ts` |
| **F2 — Filesystem Authorization** | `authorizeSkillScanTarget` rejects empty paths, relative paths, UNC paths (`\\...`), device paths (`\\.\...`), symlink targets (`lstatSync().isSymbolicLink()`), and any path outside `realpathSync()` of `getAllowedSkillRoots()`; `saveBaselineEntries` uses atomic temp write + `renameSync` | `src/main/security/skill-spector/skillScanService.ts` |
| **F3 — IPC Security** | All 7 IPC handlers (`faes:skillScanStatus`, `faes:skillScanRun`, `faes:skillScanCancel`, `faes:skillScanBaselineList`, `faes:skillScanBaselineAdd`, `faes:skillScanBaselineRemove`, `faes:skillScanExport`) enforce `checkTrustedIpcSender(evt)`, validate argument types/schemas, reject renderer-supplied executable paths, and require `isLlmOptedIn()` before `'enhanced'` mode | `src/main/security/skill-spector/skillScanIpc.ts` |
| **F4 — Data Protection** | `redactSkillScanText` scrubs API keys (`sk-proj-...`, `ghp_...`, `AKIA...`, `Bearer ...`) from errors, findings, and baseline reasons; `loadBaselineEntries` safely drops malformed/tampered JSON entries; `installSkill` cleans `.installing/<dir>-<rand>` on rejection | `src/shared/skillScan.ts`, `src/main/skills.ts` |
| **F5 — Network & Privacy** | Static-only scans pass `--no-llm` and never transmit skill file contents to an LLM; dependency coordinate checks may query `osv.dev` unless `offline` mode is selected; `enhanced` mode is opt-in only and explicitly disclosed in Settings | `src/main/security/skill-spector/skillSpectorAdapter.ts`, `src/renderer/src/components/SettingsModal.tsx` |

---

## 2. Security Regression Test Evidence

Command:
`node --test test/skill-spector-security-hardening.test.cjs test/skill-spector-integration.test.cjs`

Result: **14 passed, 0 failed, 1 skipped** (live isolated `SkillSpector v2.14.0` test skipped inside sandbox without `D:\FAES-V4\test-data` access; verified unsandboxed in Stage D & Stage G).

Covered cases in `test/skill-spector-security-hardening.test.cjs`:
- Path traversal (`..`), UNC, device namespace, relative path rejection
- Symlink target rejection (`F2: authorizeSkillScanTarget rejects symlink targets` — **PASS**)
- Metacharacter argument injection (`skill; calc.exe && whoami` passed as literal argv)
- All 7 IPC handlers rejecting untrusted senders, invalid inputs, and un-opted-in `enhanced` mode
- Invalid JSON, malformed JSON array, `ERR_CHILD_PROCESS_STDIO_MAXBUFFER`, `ETIMEDOUT`, and `AbortController` cancellation all failing closed (`recommendation: 'INCOMPLETE'`, gate `allowed: false`)
- Credential redaction (`sk-proj-`, `ghp_`, `AKIA`) and baseline tampering resilience (`{corrupted json`, non-array JSON, malformed items)
