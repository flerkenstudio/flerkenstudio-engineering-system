# FAES v4 — Release Preparation Checklist

## Pre-Build Verification (Completed)
- [x] Phase 1–3 PathAuthorizer, IPC sender validation, and filesystem TOCTOU hardening implemented and verified.
- [x] Phase 4D canonical skills (`29` FAES + `17` Munder Difflin = `46`), `faes-secret-guard.mjs`, and `verify-ledger.py` integrated and runtime-verified in isolated temp repos.
- [x] Phase 4E Swarm Office guard event sync, skill provenance UI, opt-in settings toggles, and `GitTab` Verify Ledger action implemented.
- [x] Phase 4F.1 `en.json` ↔ `zh-CN.json` parity (`i18n-god-name.test.cjs`: `9/9`) and `dist*` preflight integration (`node tools/validate-faes-packaging.cjs`) verified.
- [x] `faesSecretGuard` and `faesVerificationLedger` remain disabled (`false`/unset) by default.
- [x] `npm run typecheck`, `npm run check:links`, `git diff --check`, and `package-lock.json` (`0` changes) verified.

## Build & Distribution Prerequisites (Requires Explicit Authorization)
- [ ] Run `npm ci` (with Visual Studio Build Tools on `PATH` on Windows) so `electron-rebuild`, `ensure-pty-perms.cjs`, and `patch-node-pty-conpty.cjs` compile native `node-pty` and `better-sqlite3`.
- [ ] Ensure sibling `../flerkenstudio-engineering-system` checkout is present (validated automatically by `node tools/validate-faes-packaging.cjs` at the start of `npm run dist`, `dist:win`, `dist:mac`, `dist:linux`).
- [ ] Run `npm run dist:win` / `dist:mac` / `dist:linux` on target build hosts and smoke-test the packaged app (verifying 46 bundled skills, `faes-scripts/`, `skills:reveal`, and opt-in toggles).
- [ ] Run full suite on macOS and Linux CI runners (covering POSIX symlink/TOCTOU tests and `fs-path-containment.test.cjs` POSIX shell shim).
