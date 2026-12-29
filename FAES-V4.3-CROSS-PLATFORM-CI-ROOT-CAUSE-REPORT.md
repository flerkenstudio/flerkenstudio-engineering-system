# FAES v4.3 — Cross-Platform CI Root-Cause Report

**Workflow:** `Cross-Platform Build & Verify` (`.github/workflows/cross-platform-build.yml`)
**Repository:** `https://github.com/flerkenstudio/flerkenstudio-engineering-system` (`faes`, `v4/main`)
**Analyzed Failed Runs:**
- Run #2 (`52452088520`, commit `eae1d4f30e3a51cfc1a7d8040931dc6599423006`)
- Run #3 (`52452723643`, commit `4d0c808987025dfbb398af3b05b1c05f485b3811`)
- Run #4 (`52455639490`, commit `f3422e5ceb7411e9b6d33aaddc04d8bb2404993b`)

---

## 1. Confirmed Root Causes (Identical Across Runs #2, #3, and #4)

### Root Cause A — `Build (windows-latest)` fails in `Install dependencies from lockfile` (`npm ci`)
- **Failed Step:** `npm ci` (invoking `package.json` `postinstall`: `electron-rebuild -f && node tools/ensure-pty-perms.cjs && node tools/patch-node-pty-conpty.cjs`)
- **Exact Error:**
  - `gyp verb find VS unknown version "undefined" found at "C:\Program Files\Microsoft Visual Studio\18\Enterprise"`
  - `gyp ERR! find VS Failure details: RangeError [ERR_CHILD_PROCESS_STDIO_MAXBUFFER]`
  - `Error: Could not find any Visual Studio installation to use`
  - `node-gyp failed to rebuild '...node_modules\node-pty'`
- **Explanation:** GitHub's `windows-latest` runner now provisions Visual Studio 2026 (`18\Enterprise`), which `@electron/node-gyp` in the locked `@electron/rebuild` does not recognize, causing `postinstall`'s `electron-rebuild -f` to fail before tests or packaging even start. Meanwhile, `electron-builder --win` uses `buildFromSource=false` prebuilds during packaging.

### Root Cause B — `Build (ubuntu-latest)` and `Build (macos-latest)` fail 2/60 tests in `Focused security & provider tests`
- **Failed Step:** `node --test --test-concurrency=2 test/phase1-path-auth.test.cjs test/phase2-ipc-auth.test.cjs ...` (`# tests 60, # pass 58, # fail 2`)
- **Exact Failing Tests:**
  1. `test/phase1-path-auth.test.cjs:466:1` (`UNC dialog-grant policy: descendants of user-selected UNC folder allowed for agent CWD & statAbs, denied for fs/git/other windows`) — `Expected false === true` at line 498
  2. `test/phase2-ipc-auth.test.cjs:151:1` (`git getDiff and getFileAtRev deny unregistered UNC and device paths by default, while PathAuthorizer permits registered UNC`) — `Expected false === true` at line 175
- **Explanation:** Both tests construct `DialogGrantStore('win32', ...)` and `PathAuthorizer({ platform: 'win32', ... })` to test Windows UNC path policy deterministically on any host. However, `src/main/pathAuth.ts` imported host-dependent `isAbsolute` and `resolve` from `node:path`. On Linux and macOS, `path.posix.isAbsolute('\\\\fileserver\\...')` returns `false`, causing Win32 UNC roots and grants to be rejected during `platform: 'win32'` tests on POSIX runners.

### Note on SkillSpector Tests in Cross-Platform CI
- `cross-platform-build.yml` did not yet run `test/skill-spector-integration.test.cjs` or `test/skill-spector-security-hardening.test.cjs`. Both tests are pure Node + mockable `execFileFn` (with live `SkillSpector` scan gracefully skipped when Python 3.12 venv is absent, or runnable when provisioned), so adding them to the focused CI test command strengthens CI coverage without requiring global Python dependencies.

---

## 2. Platform Compatibility Matrix

| Platform | Runner | Node | Checks & Packaging Scope | Notes |
|---|---|---|---|---|
| **Windows x64** | `windows-latest` | `22.24.0` | `npm ci --ignore-scripts` + `ensure-pty-perms` + `patch-node-pty-conpty`, `validate-faes-packaging`, `typecheck`, `check:links`, focused security/Windows/SkillSpector tests, `npm run build`, `npx electron-builder --win --publish never`, Authenticode check | Unsigned unless signing secrets provided; avoids `electron-rebuild -f` VS 2026 failure |
| **Ubuntu Linux x64** | `ubuntu-latest` | `22.24.0` | `npm ci`, `validate-faes-packaging`, `typecheck`, `check:links`, focused security/SkillSpector tests, `npm run build`, `npx electron-builder --linux --publish never` (`AppImage`) | Requires `pathAuth.ts` `win32`/`posix` `isAbsolute`/`resolve` fix for UNC unit tests |
| **macOS (ARM64/x64)** | `macos-latest` | `22.24.0` | `npm ci`, `validate-faes-packaging`, `typecheck`, `check:links`, focused security/SkillSpector tests, `npm run build`, `npx electron-builder --mac --publish never` (`.dmg`/`.zip`, unsigned) | Requires `pathAuth.ts` `win32`/`posix` `isAbsolute`/`resolve` fix for UNC unit tests |
