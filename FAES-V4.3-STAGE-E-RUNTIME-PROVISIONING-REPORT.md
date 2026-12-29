# FAES v4.3 — Stage E: First-Time User Experience & Runtime Provisioning Report

**Date:** 2026-12-29
**Branch:** `v4/main`
**Pinned Scanner:** NVIDIA SkillSpector `v2.14.0` (`c41a67a6e4a1832d0af964e4880f3f930863f602`, `Apache-2.0`)
**Status:** **COMPLETE**

---

## 1. Windows & Python Requirements

- **OS:** Windows 11 x64 (or WSL2 fallback with Linux `skillspector` on PATH).
- **Python:** Isolated Python 3.12 virtual environment (`3.12.10` verified). Global Python packages are never modified automatically.
- **No automatic downloads:** FAES never silently downloads or installs Python packages. Network access to PyPI occurs only when the user explicitly runs the documented manual `pip install` command.

---

## 2. Runtime Discovery Order (`probeSkillSpectorRuntime`)

Implemented in `src/main/security/skill-spector/skillSpectorAdapter.ts`:
1. **Isolated `userData` venv (`windows-venv`):** `<userDataDir>\skillspector-venv\Scripts\skillspector.exe` (or `bin/skillspector` on POSIX).
2. **Explicit environment override (`path`):** `FAES_SKILLSPECTOR_BIN` (validated with `isSafeRegularFile` — rejects UNC paths, device namespace paths, and symlinks).
3. **PATH lookup (`path`):** `resolveCommand('skillspector')` (validated regular file).
4. **WSL2 fallback (`wsl`):** On Windows, probes `wsl.exe -e which skillspector` and `wsl.exe -e skillspector --version`.
5. **Python version detection:** Probes sibling `python.exe` inside the venv or `py -3 --version` / `python --version` (`PROBE_TIMEOUT_MS = 5000`, `shell: false`).

### Verified Probe Results (`scratch/stage-e-probe.cjs`)
- **Fresh environment (no venv, no override):**
  - `available: false`, `runtimeKind: "unavailable"`, `pythonVersion: "3.13.5"`, `wslAvailable: false`, `recommendedVenvPath` populated, fail-closed error returned.
- **Provisioned environment (`D:\FAES-V4\test-data\skillspector-venv\Scripts\skillspector.exe`):**
  - `available: true`, `runtimeKind: "path"`, `version: "2.14.0"`, `pythonVersion: "3.12.10"`, `pinnedVersion: "2.14.0"`, `pinnedCommit: "c41a67a6e4a1832d0af964e4880f3f930863f602"`.

---

## 3. Settings & First-Time User Experience

Updated `src/shared/skillScan.ts`, `src/main/security/skill-spector/skillSpectorAdapter.ts`, and `src/renderer/src/components/SettingsModal.tsx`:
- **Settings → FAES Security** now displays a **SkillSpector Runtime** card showing:
  - Availability (`Ready (<runtimeKind>)` vs `Unavailable (fail-closed)`)
  - Detected SkillSpector version vs pinned `v2.14.0`
  - Detected Python version and WSL2 fallback availability
  - Resolved executable path (when available)
  - `Check Runtime` refresh button (`window.cth.skillScanStatus()`)
  - Manual isolated Python 3.12 venv provisioning command when unavailable, with explicit PyPI and `osv.dev` network disclosures.

---

## 4. Network & Privacy Disclosures

- **Manual provisioning:** `pip install "skillspector==2.14.0"` contacts PyPI only when executed manually by the user.
- **Static-only scan (`--no-llm`):** Never transmits skill file contents to an LLM. Dependency coordinate checks may query `osv.dev` unless `Offline` mode is selected.
- **Enhanced semantic scan:** Disabled by default; requires explicit opt-in (`skillScanLlmOptIn`) and discloses that eligible skill file contents may be sent to the user's configured `SKILLSPECTOR_PROVIDER`.

---

## 5. Known Limitations

- `SkillSpector` is not bundled inside the Electron installer (keeps the Windows installer lean and avoids shipping a Python interpreter/native YARA binaries).
- In offline environments, manual `pip` provisioning and remote `osv.dev` lookups cannot reach the internet; offline mode should be used when disconnected.
