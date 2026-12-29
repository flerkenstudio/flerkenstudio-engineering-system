# FlerkenStudio (FAES v4.0.0 · App v0.6.0) — User Guide

## 1. Overview
FlerkenStudio combines the **Swarm Office** multi-agent desktop runtime with **FAES v4** security controls, **46 bundled skills** (`29` canonical FAES + `17` Munder Difflin), **Secret Guard**, and **Verification Ledger**.

## 2. Skills (`SkillsTab`)
- **46 Built-in Skills:** `29` FAES engineering skills (tagged with the `FAES` provenance badge) + `17` Munder Difflin skills.
- **Precedence:** `project` (`.claude/skills/` in repo) > `user` (`~/.claude/skills/`) > `bundled` (shipped `resources/skills/`).
- **Filtering:** Filter installed skills by `All`, `FAES`, `Bundled`, `User`, or `Project`.

## 3. Security Settings (`Settings` — Disabled by Default)
Both FAES enforcement integrations ship **disabled (`OFF`) by default** and are toggled independently in **Settings**:
- **FAES Secret Guard (`faesSecretGuard`):** When enabled, inspects staged Git changes (`faes-secret-guard.mjs --staged --json`) at `HookServer` `PreToolUse` before eligible `git commit` tool calls. Fails closed on detected secrets or ambiguous commit commands. *(Scope note: direct user terminal commands and non-`HookServer` providers do not pass through `PreToolUse`.)*
- **FAES Verification Ledger (`faesVerificationLedger`):** When enabled, unlocks the explicit **Verify Ledger** button in **GitTab**.

## 4. Verification Ledger (`GitTab`)
- Visible only when `faesVerificationLedger` is enabled in Settings.
- Click **Verify Ledger** on an authorized repository to run `verify-ledger.py` against `verification-ledger.tsv` or `evidence/verification-ledger.tsv` (requires Python 3). Never runs automatically in the background.

## 5. Swarm Office & Guard Events
- When **FAES Secret Guard** blocks a commit tool call, Swarm Office receives a bounded, deduplicated, redacted `faes:guardBlocked` event (no secret values or raw helper stdout are exposed).
- Guard event history is volatile and clears when the agent exits or starts a fresh session.

## 6. Troubleshooting
- **Missing Python 3 (`python-unavailable`):** Install Python 3 and ensure `py -3` or `python3` is on `PATH` if using Verification Ledger.
- **Windows Terminal (`terminal:openAtFolder`):** Launches `wt.exe -d <authorizedCwd>` and falls back to `cmd.exe` if Windows Terminal is not installed.
- **Unsigned SmartScreen Warning:** Verify SHA-256 against [FAES-V4-SHA256SUMS.txt](./FAES-V4-SHA256SUMS.txt) before running.
