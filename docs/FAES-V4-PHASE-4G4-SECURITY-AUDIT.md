# FAES v4 — Phase 4G.4: Final Security Audit

**Audit Date:** 2026-12-14  
**Repository:** `D:\FAES-V4\munder-difflin`  
**Branch / HEAD:** `faes-v4-release-checkpoint` (`5b07fba204e19ea67cd6c2c8252681d70d21fd74`)  
**Upstream Baseline:** `2108cc7d71778a271b466b8ba57615445a145263`  
**Mode:** Strictly read-only security audit of packaged Windows x64 build (`dist\win-unpacked`) and integrated source.

---

## 1. Executive Summary

The packaged Windows x64 distribution (`dist\win-unpacked`, `Munder-Difflin-0.6.0-win-x64-setup.exe`, `Munder-Difflin-0.6.0-win-x64-portable.exe`) preserves all Phase 1–4F security controls: renderer sandboxing, navigation restrictions, IPC sender validation, `PathAuthorizer` containment, `terminal:openAtFolder` authorization, `skills:reveal` restriction, and opt-in `faes:verifyLedger` / secret-guard execution boundaries.

No **Critical** or **High** findings were identified. One **Medium** finding (unsigned Windows executables), two **Low** findings (`app:openExternal` missing `checkTrustedIpcSender` despite scheme/navigation guards; documented Windows TOCTOU/reparse-point residual risks), and three **Informational** observations are recorded below.

**Code Changes Required:** None for Phase 4G.4 (all findings are either release-signing operational items or low-risk hardening notes).

---

## 2. Scope & Evidence Inspected

- **Packaged Archive (`dist\win-unpacked\resources\app.asar`):** `11,381` entries listed via `@electron/asar`; `110` non-`node_modules` text/code entries extracted and scanned.
- **Packaged Unpacked Native Modules (`dist\win-unpacked\resources\app.asar.unpacked`):** Inspected full file tree (`better-sqlite3`, `node-pty`).
- **Packaged Resources (`dist\win-unpacked\resources\`):** `faes-scripts/` (`faes-secret-guard.mjs`, `verify-ledger.py`), `skills/` (`46` skill directories), `*.cjs`, `app-update.yml`, `elevate.exe`.
- **Source Security Boundaries:**
  - `src\main\index.ts` (BrowserWindow `webPreferences` L4266–4292, `web-contents-created` L4159–4165, `pty:spawn` L4599–4614, `terminal:openAtFolder` L5126–5128, `faes:verifyLedger` L5925–5942, `fs:*` & `git:*` L6140–6220, `skills:reveal` L6354–6362, `app:openExternal` L6603–6609)
  - `src\main\navigationGuard.ts` (L1–100)

---

## 3. Findings by Severity

### Medium

#### M-1: Windows Executables Are Unsigned (`NotSigned`)
- **Location:**
  - `dist\win-unpacked\Munder Difflin.exe`
  - `dist\Munder-Difflin-0.6.0-win-x64-setup.exe`
  - `dist\Munder-Difflin-0.6.0-win-x64-portable.exe`
- **Evidence:** `Get-AuthenticodeSignature` returned `SigStatus=NotSigned` on all three binaries.
- **Exploitability & Impact:** Cannot be exploited directly in-app, but external distribution triggers Windows SmartScreen warnings and prevents cryptographic publisher verification / tamper detection by end users.
- **Recommended Remediation:** Sign all distributed executables and installers using an Authenticode code-signing certificate and RFC 3161 timestamp server in the release signing phase (Phase 4G.9). No source code change required.

---

### Low

#### L-1: `app:openExternal` Does Not Call `checkTrustedIpcSender(evt)`
- **Location:** `src\main\index.ts` L6603–6609
- **Evidence:** `ipcMain.handle('app:openExternal', async (_evt, url: unknown) => ...)` validates `typeof url === 'string' && /^(x-apple\.systempreferences:|ms-settings:|https:\/\/)/.test(url)` before calling `shell.openExternal(url)`, but does not invoke `checkTrustedIpcSender(evt)`.
- **Exploitability & Impact:** Low. Top-frame navigation to untrusted origins is blocked by `navigationGuard.ts` (`will-navigate`, `will-redirect`, `setWindowOpenHandler`, `will-attach-webview`), `BrowserWindow` enforces `sandbox: true`, `contextIsolation: true`, and `nodeIntegration: false`, and `app:openExternal` restricts schemes to `x-apple.systempreferences:`, `ms-settings:`, and `https://`.
- **Recommended Remediation:** Optionally add `checkTrustedIpcSender(evt)` to `app:openExternal` in a future maintenance pass for uniform IPC sender enforcement. Not blocking for release.

#### L-2: Documented Windows TOCTOU & Non-Symlink Reparse-Point Residual Risks
- **Location:** `src\main\fs.ts`, `src\core\canonicalPath.ts`
- **Evidence:** Windows lacks POSIX `O_NOFOLLOW` open-time guarantees; `verifyOpenedHandle` performs post-open handle verification and `safeResolve` blocks traversal, symlinks, and directory junctions, while other exotic Windows reparse-point tags remain outside `lstat` detection.
- **Exploitability & Impact:** Low in normal desktop usage; requires local race/reparse-point manipulation within an already-authorized directory.
- **Recommended Remediation:** Retain documented residual risk disclosure in `docs\FAES-V4-SECURITY-SUMMARY.md`. No code change required.

---

### Informational

#### I-1: Secret, Source-Map, and Debug-Log Scan of Packaged Distribution Clean
- **Evidence:**
  - `app.asar` (`11,381` entries): `0` `.map` source maps, `0` `.log` files, and `0` `.env`, `.pem`, `.key`, `.p12`, `.pfx`, `.crt`, `.cer`, or `id_rsa` files. (Filename matches for `token`/`secret`/`credential` inside `node_modules/` are standard library modules such as `@lezer/*/tokens.js`, `monaco-editor`, and `prop-types/lib/ReactPropTypesSecret.js`.)
  - Content regex scan across all `110` non-`node_modules` entries in `app.asar` (`out/main/*`, `out/preload/*`, `out/renderer/*`) and `90` text/script/markdown/config files in `dist\win-unpacked\resources\` (`faes-scripts/`, `skills/`, `*.cjs`, `app-update.yml`) returned `0` matches for private key headers, AWS (`AKIA...`), GitHub (`ghp_...`), Slack (`xox...`), Anthropic (`sk-ant-...`), OpenAI (`sk-...`), Google (`AIza...`), or Bearer JWTs.
  - **Limitation:** Full-text regex scanning was not run across third-party `node_modules/` source files inside `app.asar`.

#### I-2: Core Electron & IPC Isolation Verified
- **Evidence:**
  - `BrowserWindow` (`src\main\index.ts` L4276–4292): `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`.
  - Navigation (`src\main\navigationGuard.ts` L84–100 + `src\main\index.ts` L4159–4165): `guardNavigation` attached to every `web-contents-created`, restricting top-frame loads to `index.html` and denying `window.open` while forwarding credential-free `http://`/`https://` URLs to `shell.openExternal`.
  - Privileged IPCs (`pty:spawn`, `fs:*`, `git:*`, `terminal:openAtFolder`, `skills:reveal`, `faes:verifyLedger`) enforce `checkTrustedIpcSender(evt)` and `PathAuthorizer` canonical containment.

#### I-3: Unpacked `node-pty` Build Artifacts
- **Location:** `dist\win-unpacked\resources\app.asar.unpacked\node_modules\node-pty\`
- **Evidence:** Upstream `node-pty` unpacked tree includes `prebuilds\darwin-*`, `.vcxproj`, and `node-addon-api\Release\obj\*` artifacts from `npm ci` + `electron-rebuild`. No security impact; minor footprint overhead only.

---

## 4. Phase 4G.4 Status & Next Step

- **Phase Status:** **PASS (Read-Only Security Audit Complete)**
- **Required User Approval:** Confirm readiness to proceed to **Phase 4G.5 — Interactive Windows GUI Verification** (testing the desktop UI in an interactive Windows session).
