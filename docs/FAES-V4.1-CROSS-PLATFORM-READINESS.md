# FAES v4.1 — Cross-Platform Readiness Assessment

| Platform | Status | Notes & Evidence |
|---|---|---|
| **Windows (x64)** | **READY WITH RISKS** | Built `FlerkenStudio-0.6.0-win-x64-setup.exe` and `FlerkenStudio-0.6.0-win-x64-portable.exe` (`electron-builder` 25.1.8, Electron `32.3.3`); `better-sqlite3` and `node-pty` rebuilt cleanly. Risks: binaries are **UNSIGNED**, and fresh NSIS install / Munder Difflin upgrade require a disposable Windows VM. |
| **macOS (Universal)** | **NOT TESTED** | `electron-builder.yml` configures `dmg` + `zip` universal targets with `hardenedRuntime: true` and `afterSign: build/notarize.cjs`, but no macOS build, signing, or notarization was executed on this Windows host. |
| **Linux (x64)** | **NOT TESTED** | `electron-builder.yml` configures `AppImage` (`x64`), but no Linux build or `node-pty` / terminal dispatch test was executed. |
| **Linux (ARM64)** | **NOT TESTED** | No ARM64 target configured or validated in `electron-builder.yml`. |
