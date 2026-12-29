# FlerkenStudio FAES v4.3.0 — Security & Privacy Disclosure

## 1. Windows Code Signing Status

Windows installers and executables (`FlerkenStudio-0.6.0-win-x64-setup.exe`, `FlerkenStudio-0.6.0-win-x64-portable.exe`, and `FlerkenStudio.exe`) are currently **unsigned** (`NotSigned`). Windows SmartScreen or Defender may display an unknown-publisher warning until an Authenticode certificate is provisioned.

## 2. SkillSpector Scanner Scope & Limitations

- **Scanner, not a sandbox:** NVIDIA SkillSpector (`v2.14.0`, commit `c41a67a6e4a1832d0af964e4880f3f930863f602`, `Apache-2.0`) performs static and optional LLM analysis. A clean scan (`0/100`, `SAFE`) does not guarantee a third-party skill is harmless.
- **Never executes scanned skills:** Skill contents are never executed during scanning or `.installing/` staging.
- **Fail-closed behavior:** Unavailable, failed, incomplete, or cancelled scans are never reported as `SAFE`.
- **Optional runtime:** SkillSpector is not bundled inside the Windows installer; users provision an isolated Python 3.12 venv manually (or use WSL2).

## 3. Network & Data Transmission

- **Manual provisioning:** Running `pip install "skillspector==2.14.0"` contacts PyPI only when executed manually by the user.
- **Static-only mode (`--no-llm`):** Default mode. Never transmits skill file contents to an LLM. Dependency coordinate checks may contact `osv.dev` unless `Offline` mode is selected.
- **Enhanced LLM mode:** Disabled by default (`skillScanLlmOptIn: false`). Requires explicit opt-in in **Settings → FAES Security** and transmits eligible skill file contents to the user's configured `SKILLSPECTOR_PROVIDER`.

## 4. Secret Protection & IPC Boundaries

- All 7 SkillSpector IPC channels validate trusted senders (`checkTrustedIpcSender`), reject renderer-supplied executable paths, and authorize target directories through `PathAuthorizer` / `authorizeSkillScanTarget` (blocking traversal, UNC, device paths, and symlinks).
- `redactSkillScanText` scrubs API keys and tokens from scan errors, findings, and baseline reasons.
- Existing FAES **Secret Guard** and **Verification Ledger** remain opt-in (`false` by default) and unmodified.
