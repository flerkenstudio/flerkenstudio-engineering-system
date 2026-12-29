# FlerkenStudio FAES v4.3.0 — Launch Announcement & Social Copy

> Prepared for GitHub Release, FlerkenStudio website, X / Twitter, LinkedIn, and Reddit. Do not post externally to social platforms without separate authorization.

---

## Official Release Announcement (GitHub / Website)

**FlerkenStudio FAES v4.3.0 — AI Skill Security Integration**

FlerkenStudio Engineering System (FAES) is a Windows desktop engineering environment and Swarm Office built for multi-agent AI coding workflows, preserving 29 canonical FAES skills and 17 Munder Difflin skills (46 total) alongside Secret Guard and Verification Ledger.

**What's New in v4.3.0**
FAES v4.3.0 integrates **NVIDIA SkillSpector (`v2.14.0`, Apache-2.0)** directly into FlerkenStudio's Skills and Security architecture:
- **Pre-activation security gate:** Imported third-party skills are staged and scanned before activation.
- **Fail-closed policy:** Unavailable, incomplete, or failed scans are never treated as `SAFE`.
- **Static analysis & risk scoring:** Inspect 0–100 risk scores, rule IDs, file/line evidence, and remediation guidance, with JSON, Markdown, and SARIF export.
- **Auditable baseline exceptions:** Mark findings reviewed or create reversible baseline overrides.
- **Explicit LLM opt-in:** Static-only (`--no-llm`) by default; optional semantic LLM review requires explicit user consent in Settings.

**Windows Distribution & Important Notes**
- Available for Windows 11 x64 (`FlerkenStudio-0.6.0-win-x64-setup.exe` and `FlerkenStudio-0.6.0-win-x64-portable.exe`) with SHA-256 checksums in `FAES-V4.3.0-SHA256SUMS.txt`.
- Windows installers are currently unsigned (`NotSigned`), so SmartScreen may warn on first launch.
- Active SkillSpector scanning requires provisioning an isolated Python 3.12 virtual environment (or WSL2 fallback); scanning complements, rather than replaces, sandboxing and code review.
- Repository: https://github.com/flerkenstudio/flerkenstudio-engineering-system

---

## X / Twitter

FlerkenStudio FAES v4.3.0 is out on Windows x64!

New: **NVIDIA SkillSpector v2.14.0** integration for AI skill security scanning before activation — static analysis, 0–100 risk scoring, SARIF/JSON/MD exports, and a fail-closed import gate (`--no-llm` by default).

Note: Windows binaries are unsigned; Python 3.12 venv setup is optional & manual.
https://github.com/flerkenstudio/flerkenstudio-engineering-system/releases/tag/v4.3.0

---

## LinkedIn

We are releasing **FlerkenStudio FAES v4.3.0**, adding **NVIDIA SkillSpector (`v2.14.0`, Apache-2.0)** security scanning to the FlerkenStudio Engineering System desktop app on Windows x64.

Key additions:
- Pre-activation static security scanning for imported AI agent skills
- Fail-closed gate behavior (incomplete or unavailable scans are never treated as `SAFE`)
- 0–100 risk scoring, finding review, reversible baseline exceptions, and JSON/Markdown/SARIF exports
- Isolated Python 3.12 runtime discovery (plus WSL2 fallback) with clear setup guidance in Settings

Important disclosures: Windows installers are currently unsigned, macOS/Linux runtime verification is deferred, and static scanning does not replace sandboxing or human review.

Release & checksums: https://github.com/flerkenstudio/flerkenstudio-engineering-system/releases/tag/v4.3.0

---

## Reddit (`r/LocalLLaMA` / `r/MachineLearning` / `r/devtools`)

**FlerkenStudio FAES v4.3.0 — Integrated NVIDIA SkillSpector v2.14.0 for AI Skill Security Scanning (Windows x64)**

We just published **FAES v4.3.0** (`v4/main`) for FlerkenStudio, integrating **NVIDIA SkillSpector (`v2.14.0`, Apache-2.0)** into the existing Skills workflow without duplicating the 46-skill inventory or agent runtime.

**How it works:**
- Third-party skills are staged in `.installing/` and scanned with `skillspector --no-llm` before activation.
- The gate is fail-closed (`required-for-imports` by default): failed, incomplete, or unavailable scans never pass as `SAFE`.
- Findings show 0–100 risk scores, file/line evidence, and export to JSON, Markdown, or SARIF.
- Optional enhanced LLM scanning is off by default and requires explicit opt-in in Settings.

**Limitations to know upfront:**
- Windows installers (`0.6.0` app binary version) are currently unsigned (SmartScreen warning expected).
- Active scanning requires manually provisioning an isolated Python 3.12 venv (or WSL2 fallback) — nothing is downloaded automatically.
- macOS/Linux runtime testing is still deferred.

Repo & release: https://github.com/flerkenstudio/flerkenstudio-engineering-system/releases/tag/v4.3.0
