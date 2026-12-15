# FAES v4.1 — Phase 8: Windows x64 Branded Rebuild Report

**Date:** 2026-12-15  
**Repository:** `D:\FAES-V4\munder-difflin` (`faes-v4-release-checkpoint`, `HEAD` `6b554eee874bfa0326cc9a635415f045627fd351`)  
**Verdict:** **CONDITIONAL PASS** (unsigned binaries; acceptance runs in Phase 10)

## 1. Build Execution
- **Environment:** Node `v22.24.0`, npm `10.9.9`, VS 2019 `16.11.49` (`vcvars64.bat`), `GOMAXPROCS=1`, `NODE_OPTIONS=--max-old-space-size=2048`, `TEMP`/`TMP` on `D:` (`63.6 GB` free). *(Note: an initial `GOMAXPROCS=2` attempt hit `errno=1455` virtual-memory commit exhaustion on `ts.worker.js`; `GOMAXPROCS=1` + `--max-old-space-size=2048` resolved it cleanly.)*
- **Command:** `npm run dist:win`
- **Exit Code:** `0` (`Duration: 4m27s`)
- **Output:** `out/main/index.js` (`1,774.50 kB`), `out/preload/index.js` (`66.03 kB`), renderer (`2810` modules), `better-sqlite3` & `node-pty` rebuilt/checked (`electron=32.3.3 arch=x64`), `nsis` + `portable` targets built (`NotSigned`).

## 2. Generated Artifacts & SHA-256 Hashes
| Artifact | Size (bytes) | SHA-256 | PE `ProductName` |
|---|---:|---|---|
| `dist\FlerkenStudio-0.6.0-win-x64-setup.exe` | `134,598,633` | `64288EAEC0251DF4312920B4C5F0206862CE619F71D66015B82B9521EE72E436` | `FlerkenStudio` |
| `dist\FlerkenStudio-0.6.0-win-x64-setup.exe.blockmap` | `139,931` | `44763A1545E363ACE932A6957F9BFA29E7BCC699C30E8D6504EFA9E90F0E264D` | — |
| `dist\FlerkenStudio-0.6.0-win-x64-portable.exe` | `134,388,119` | `299CA00BA09840C9D2FC0E2AF57556C5F798BFE55EF6AE0589D9434232EE1392` | `FlerkenStudio` |
| `dist\win-unpacked\FlerkenStudio.exe` | `186,298,880` | `58CE693DF36965C215D47D7B3A1DE08ECCB3D7AA152F8E9DB0D856299B84D672` | `FlerkenStudio` |
