# FlerkenStudio Engineering System (FAES) v4.1

**Version:** 4.1.0 (Desktop App `0.6.0`)

**License:** MIT (source code; see [LICENSE](./LICENSE) and [LICENSE-ASSETS](./LICENSE-ASSETS))

**Repository:** [flerkenstudio/flerkenstudio-engineering-system](https://github.com/flerkenstudio/flerkenstudio-engineering-system)

**Releases:** [GitHub Releases](https://github.com/flerkenstudio/flerkenstudio-engineering-system/releases)

FlerkenStudio Engineering System (FAES) v4.1 is an AI Engineering Command Center desktop workspace combining the **FAES Engineering System** (46 skills, Secret Guard, and Verification Ledger) with the **Munder Difflin** multi-agent runtime and an upgraded **PixiJS Swarm Office**.

![FlerkenStudio FAES v4.1 Dashboard](./artifacts/faes-v4.1-final-gui-acceptance/01-dashboard.png)

![FlerkenStudio FAES v4.1 Swarm Office](./artifacts/faes-v4.1-final-gui-acceptance/05-swarm-office.png)

---

## Windows Installation & Portable Usage

- **Windows x64 Installer:** Download `FlerkenStudio-0.6.0-win-x64-setup.exe` from [GitHub Releases](https://github.com/flerkenstudio/flerkenstudio-engineering-system/releases), verify its SHA256 against `SHA256SUMS.txt`, and run the installer.
- **Windows x64 Portable:** Download `FlerkenStudio-0.6.0-win-x64-portable.exe`, verify its SHA256, and run directly without installation.
- **Security & Signing Notice:** Pre-release Windows binaries are **UNSIGNED** (`NotSigned`). Windows SmartScreen may warn on first launch; verify `SHA256SUMS.txt` and `sbom.cdx.json` before running.
- **Known Limitations:** macOS and Linux builds are not validated in this release candidate; clean-VM NSIS install and upgrade tests are pending. Report issues at [flerkenstudio/flerkenstudio-engineering-system/issues](https://github.com/flerkenstudio/flerkenstudio-engineering-system/issues).

---

## Contents

- [What FAES v4 Provides](#what-faes-v4-provides)
- [Supported CLI Engines](#supported-cli-engines)
- [How the Swarm Office Works](#how-the-swarm-office-works)
- [Build from Source](#build-from-source)
- [Verification & Release](#verification--release)
- [Documentation](#documentation)
- [Attribution and Credits](#attribution-and-credits)
- [License](#license)

---

## What FAES v4 Provides

### Desktop Swarm Office & Runtime
- **Visual Swarm Office:** Watch your orchestrator and hired agents work at their desks (`Pixi.js`), switch agents from the bottom strip, or open Focus Mode.
- **Interactive Onboarding:** Built-in 6-step walkthrough and dismissible contextual tips for first-time users.
- **Per-Agent Inspection:** Dedicated **Terminal** (`node-pty` + `xterm.js`), **History**, **Git**, **Messages**, and **Traces** tabs, plus a built-in **IDE** (`CodeMirror` / `Monaco Editor`).
- **Command Center & Task Queue:** Kanban board (`Todo`, `Doing`, `Blocked`, `Done`), `MessageQueueComposer`, triggers/schedules, shared memory, and `Ask me` human-in-the-loop prompts.

### Skills & Guardrails
- **46 Bundled Skills:** **29 canonical FAES skills** (core engineering, design/WCAG 2.2 accessibility, security, and verified engineering) + **17 Munder Difflin skills**, inspectable in the **Skills** tab with provenance tracking (`faes`, `bundled`, `user`, `project`).
- **Opt-In Secret Guard (`faesSecretGuard`):** Staged `git commit` secret scanner (`faes-secret-guard.mjs`) wired into `PreToolUse` hooks with output redaction and fail-closed behavior (disabled by default).
- **Opt-In Verification Ledger (`faesVerificationLedger`):** Manual verification runner (`verify-ledger.py`) integrated into the **Git** tab (disabled by default).
- **Optional Skill Security Scanning (NVIDIA SkillSpector):** Isolated pre-install and on-demand static security scanning (`--no-llm` default, AST/YARA/taint/MCP/OSV checks, 0–100 risk score, JSON/Markdown/SARIF export, and reversible baseline exceptions) integrated into the **Skills** tab and **Settings**.
- **Security-First IPC:** Chromium renderer sandbox, `contextIsolation: true`, `nodeIntegration: false`, trusted IPC sender validation, 5-scope `PathAuthorizer`, and `DialogGrantStore` ownership checks.

---

## Supported CLI Engines

Run up to 12 coding CLI engines side by side in one office, plus any custom command:

- [Claude Code](https://docs.claude.com/en/docs/claude-code)
- [Codex](https://github.com/openai/codex)
- [Gemini CLI](https://github.com/google-gemini/gemini-cli)
- [Antigravity](https://antigravity.google/docs/cli-overview)
- [Grok](https://x.ai/cli)
- [Kimi Code](https://www.kimi.com/code)
- [Qwen](https://github.com/QwenLM/qwen-code)
- [OpenCode](https://opencode.ai/docs)
- [Crush](https://github.com/charmbracelet/crush)
- [Pi](https://pi.dev/docs/latest)
- [GitHub Copilot](https://docs.github.com/copilot/concepts/agents/about-copilot-cli)
- [Cursor](https://cursor.com/docs/cli/install)
- `+ any custom command`

Each agent runs your locally installed, user-authenticated CLI in its own PTY and workspace (with optional Git worktree isolation).

---

## How the Swarm Office Works

```text
  you ──►  Orchestrator  ──► assigns · routes · asks you only when it matters
                │
       ┌────────┼────────┐
       ▼        ▼        ▼
    agent A ◄► agent B ◄► agent C    each: a real CLI process + memory + mailbox
       └────────┴────────┘
   shared hive: memory · mailboxes · task board · event log  (plain files, local git)
```

1. **Real terminal processes:** Every agent runs in its own PTY with a dedicated workspace, memory, and mailbox.
2. **File-backed Hive:** Agents communicate via `outbox/` → `inbox/` delivery inside a local Git-backed hive folder.
3. **Guard rails:** Circuit breakers monitor for tool loops, error storms, and token velocity, alongside optional token caps and FAES Secret Guard.

For full architectural details, see [`HIVE.md`](./HIVE.md), [`SPEC.md`](./SPEC.md), and [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md).

---

## Build from Source

Prerequisites:
- Windows 10/11 x64, macOS 12+, or modern Linux desktop
- **Node.js 22** (Node 20 supported; see [`.nvmrc`](./.nvmrc))
- C/C++ build toolchain for `node-pty` (VS Build Tools on Windows, `xcode-select --install` on macOS)
- `git` and `python` (`3.x`, for Verification Ledger)

```bash
git clone https://github.com/flerkenstudio/flerkenstudio-engineering-system.git
cd flerkenstudio-engineering-system
npm install        # rebuilds node-pty & better-sqlite3 for Electron
npm run dev        # starts the desktop app in development mode
```

Build packaged distributables:
- `npm run dist:win` — Windows x64 NSIS installer & portable `.exe`
- `npm run dist:mac` — macOS universal `.dmg` & `.zip`
- `npm run dist:linux` — Linux x64 `.AppImage`

---

## Verification & Release

- `npm run typecheck` — TypeScript checks (`tsconfig.node.json` & `tsconfig.web.json`)
- `npm run test:focused` — Node test runner suite (`test/*.test.cjs`)
- `npm run check:links` — Release link consistency check
- `node tools/validate-faes-packaging.cjs` — Verifies all 46 skills and 2 FAES helper scripts

---

## Documentation

- [Installation Guide](./docs/FAES-V4-INSTALLATION-GUIDE.md)
- [User Guide](./docs/FAES-V4-USER-GUIDE.md)
- [Upgrade Guide](./docs/FAES-V4-UPGRADE-GUIDE.md)
- [Security Summary](./docs/FAES-V4-SECURITY-SUMMARY.md)
- [Platform Compatibility](./docs/FAES-V4-PLATFORM-COMPATIBILITY.md)
- [Release Manifest](./docs/FAES-V4-RELEASE-MANIFEST.md)
- [v4.1 Changelog](./docs/FAES-V4.1-CHANGELOG.md)
- [Complete Verification Report](./FAES-V4-COMPLETE-VERIFICATION-REPORT.md)
- [Windows Release Report](./FAES-V4-WINDOWS-RELEASE-REPORT.md)
- [Cross-Platform Report](./FAES-V4-CROSS-PLATFORM-REPORT.md)
- [Final Project Completion Report](./FAES-V4-FINAL-PROJECT-COMPLETION-REPORT.md)

---

## Attribution and Credits

FAES is independently maintained by [FlerkenStudio](https://github.com/flerkenstudio).

FAES v4 gratefully acknowledges and credits every creator, contributor, and open-source project whose work powers or inspired this release:

| Credit | Contribution |
|---|---|
| [Chaitanya Giri](https://github.com/chaitanyagiri) / [Munder Difflin](https://github.com/chaitanyagiri/munder-difflin) ([HarnessMD/munder-difflin](https://github.com/HarnessMD/munder-difflin)) & [Contributors](./CONTRIBUTORS.md) | Desktop runtime foundation (`Munder Difflin Classic`, MIT), Swarm Office, Hive protocol, PTY/terminal orchestration, and multi-provider UI. |
| [NVIDIA Corporation](https://github.com/NVIDIA) / [SkillSpector](https://github.com/NVIDIA/SkillSpector) | Optional AI agent skill security scanner (`v2.14.0`, pinned commit `c41a67a6e4a1832d0af964e4880f3f930863f602`, Apache-2.0) invoked out-of-process for pre-install and on-demand skill analysis. |
| [Andrej Karpathy](https://github.com/karpathy) / [multica-ai Karpathy-inspired guidelines](https://github.com/multica-ai/andrej-karpathy-skills) | Inspiration for disciplined implementation, simplicity, surgical edits, and goal-driven verification (`karpathy-guidelines`). |
| [Dietrich Gebert](https://github.com/DietrichGebert) / [Ponytail](https://github.com/DietrichGebert/ponytail) | Inspiration for the simplicity-first decision ladder, review/audit structure, shortcut tracking, and measured-impact discipline (`ponytail` suite). |
| [Affaan Mustafa](https://github.com/affaan-m) / [Everything Claude Code (ECC)](https://github.com/affaan-m/ECC) | Official ECC integration target (`ecc-universal@2.2.3`). |
| [Damir Sokolovsky](https://github.com/heydamir) / [Unslop](https://github.com/heydamir/unslop) | Optional design-refinement skill (pinned to commit `620163eedb3529d9cd23a3994ed8d287d06f760d`, CC BY 4.0). |
| [Cloudflare](https://github.com/cloudflare) / [security-audit-skill](https://github.com/cloudflare/security-audit-skill) | Vendored `security-audit` skill (MIT, pinned to `c1c8a8c1471069fb0e188eeaff69b8e8db6564a8`). |
| [Truffle Security](https://github.com/trufflesecurity) / [TruffleHog](https://github.com/trufflesecurity/trufflehog) | External secret-scanning engine integration (AGPL-3.0, not vendored). |
| [Alibaba](https://github.com/alibaba) / [Open Code Review](https://github.com/alibaba/open-code-review) | External `ocr` CLI integration for `code-review-ocr` (Apache-2.0, not vendored). |
| [qybaihe](https://github.com/qybaihe) / [BLA](https://github.com/qybaihe/bla) | Optional release-hardening tool integration (MIT, not vendored). |
| [DeadInternetStudios](https://github.com/DeadInternetStudios) / [100x Engineer Skill](https://github.com/DeadInternetStudios/100x-engineer-skill) | Inspiration for small work blocks, six-property specs, hash-bound verification ledger, and evidence-backed completion reports (`verified-engineering`, MIT). |
| [LimeZu](https://limezu.itch.io/moderninteriors) | *Modern Interiors - RPG Tileset [16X16]* bundled pixel art (used under LimeZu Complete Version license; see [`LICENSE-ASSETS`](./LICENSE-ASSETS) and [`ATTRIBUTION.md`](./src/renderer/src/assets/ATTRIBUTION.md)). |
| [`shahar061/the-office`](https://github.com/shahar061/the-office) | Office tileset and map vendoring. |
| [Electron](https://www.electronjs.org/), [electron-vite](https://electron-vite.org/), [Pixi.js](https://pixijs.com/), [xterm.js](https://xtermjs.org/), [node-pty](https://github.com/microsoft/node-pty), [better-sqlite3](https://github.com/WiseLibs/better-sqlite3), [CodeMirror](https://codemirror.net/), [Monaco Editor](https://microsoft.github.io/monaco-editor/), [Zustand](https://github.com/pmndrs/zustand) | Core open-source desktop, canvas, terminal, database, editor, and state libraries. |
| Anthropic (Claude Code), OpenAI (Codex), Google (Gemini CLI & Antigravity), xAI (Grok), Moonshot (Kimi Code), Alibaba (Qwen), OpenCode, Charm (Crush), Pi, GitHub (Copilot), Cursor | Supported CLI engine teams and platforms. FAES is independently maintained and is not an official product of these platforms. |

---

## License

- **Source code:** [MIT License](./LICENSE)
- **Bundled pixel art assets:** Carved out of MIT under [`LICENSE-ASSETS`](./LICENSE-ASSETS) (LimeZu attribution required)
- **Third-party skills & tools:** Upstream licenses and attribution notices remain intact
