# FlerkenStudio FAES v4.1 — Windows Release Candidate

**Release Tag:** `v4.1.0-rc.1` (Pre-release)  
**FAES Version:** `4.1.0` | **Desktop App Package Version:** `0.6.0` (preserved for upgrade & runtime compatibility)

---

## Overview

**FlerkenStudio FAES v4.1** is a local-first AI Engineering Command Center desktop workspace with integrated multi-agent orchestration. It pairs the FAES engineering system (46 bundled skills, Secret Guard, and Verification Ledger) with a redesigned Electron desktop UI and an upgraded PixiJS Swarm Office.

---

## Major Features

1. **Engineering Command Center Dashboard:** Live metrics for Active Projects, Running Agents, Tasks, Installed Skills, Git Status, and System Health, plus Quick Actions and filterable Recent Activity.
2. **Advanced Swarm Office:** PixiJS virtual office with 5 engineering zones (`Development`, `Testing`, `Security`, `Research`, `Review`), `Zones: ON/OFF`, `Reduced Motion`, Team Rooms, Task Monitor, and Live Activity & Comms.
3. **Multi-Agent Monitoring & Task Management:** Real-time execution status, `AgentDetailPanel`, `CommandCenterPanel`, and `TasksKanban`.
4. **Agent Management Center:** Filter configured, executing, and offline agents with role, model, workspace, and skill details.
5. **Projects Workspace:** Repository overview, Git branch/dirty count, associated agents, and quick launch to IDE & Terminal.
6. **46 Bundled Engineering Skills:** 29 canonical FAES skills + 17 Munder Difflin skills with search, filtering, and catalog browsing.
7. **Global Command Palette (`Ctrl+K`):** Keyboard-navigable search across modules, agents, projects, skills, and actions.
8. **Notification Center:** Unread tracking, dismiss controls, and direct navigation for agent approvals, exits, and security blocks.
9. **Integrated Terminal & Git:** Multi-tab PTY terminal (`node-pty` + `xterm.js`) and Git status/commit graph.
10. **Security Controls:** FAES Secret Guard (`PreToolUse`), `contextIsolation: true`, `PathAuthorizer`, and write-only secret broker.
11. **Verification Ledger:** Opt-in repository verification runner (`faesVerificationLedger`, default OFF).
12. **Structured Logs & Settings:** Searchable logs and 8 organized settings sections.

---

## Downloads

Download assets directly from the GitHub Release assets below:
- `FlerkenStudio-0.6.0-win-x64-setup.exe` — Windows x64 NSIS Installer
- `FlerkenStudio-0.6.0-win-x64-portable.exe` — Windows x64 Portable Executable
- `SHA256SUMS.txt` — SHA256 Checksums
- `sbom.cdx.json` — CycloneDX 1.5 Software Bill of Materials (827 components)

---

## Installation

- **NSIS Installer:** Download `FlerkenStudio-0.6.0-win-x64-setup.exe`, verify its SHA256 checksum against `SHA256SUMS.txt`, and run the installer.
- **Portable Executable:** Download `FlerkenStudio-0.6.0-win-x64-portable.exe`, verify its SHA256 checksum, and run it directly without installation.

---

## Security Notice

- **Authenticode Status:** Windows binaries in this pre-release are **UNSIGNED** (`NotSigned`).
- **Windows SmartScreen:** Windows Defender SmartScreen may display an "Unknown publisher" warning when launching unsigned executables. Verify the SHA256 checksums below before running.
- **Supported Platforms:** This pre-release targets **Windows x64** only. macOS and Linux builds are not validated in this release candidate.

---

## Known Limitations

- **Code Signing:** Public trusted Authenticode signing is pending an approved certificate.
- **Clean-VM NSIS & Upgrade Testing:** Fresh NSIS installation/uninstall and `Munder-Difflin-0.6.0` → `FlerkenStudio-0.6.0` installer-over-installer upgrade were not executed on a separate disposable Windows VM (compatibility contracts `in.munderdiffl.app`, `munder-difflin`, `munderdiffl://`, and `window.cth` are verified unchanged).
- **Pre-existing Unrelated Tests:** `task-ledger.test.cjs` (1 test), `worktree-deps.test.cjs`, `agent-provider.test.cjs`, and `slack-stop-persist.test.cjs` have pre-existing unrelated failures on Windows/sandbox.
- **macOS / Linux:** Not tested in this release candidate.

---

## Checksums (SHA256)

```text
82EF7E0CE97AB77900219EC4DFD2C83587F7CF3D1F9F84B779121BC2638D0128  FlerkenStudio-0.6.0-win-x64-setup.exe
BC3415F2E572FFFCE1D1AB002E93488335171D6ED4EE8593739A6119B53DF7A8  FlerkenStudio-0.6.0-win-x64-portable.exe
B76F3FAE26BFE8C8B4B5480225E6406ED983F065295D52E2CDE39982DC047808  sbom.cdx.json
```

---

## Attribution

Built on [Munder Difflin](https://github.com/HarnessMD/munder-difflin) by Chaitanya Giri and contributors. See [`LICENSE`](./LICENSE), [`LICENSE-ASSETS`](./LICENSE-ASSETS), and [`CONTRIBUTORS.md`](./CONTRIBUTORS.md).
