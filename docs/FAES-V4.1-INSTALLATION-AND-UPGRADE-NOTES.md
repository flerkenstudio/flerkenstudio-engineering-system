# FlerkenStudio — FAES v4.1 Installation & Upgrade Notes

- **Baseline Compatibility Preserved:** `package.json` `"name": "munder-difflin"` (`0.6.0`), `appId: in.munderdiffl.app`, `%APPDATA%\munder-difflin` `userData`, `munderdifflin://`, and all `46` skills + `2` FAES helper scripts remain unchanged.
- **No New Dependencies:** FAES v4.1 uses existing installed packages and `npm 10.9.9`'s built-in `npm sbom --package-lock-only --sbom-format cyclonedx` (reproducible via `cmd /c "npm sbom --package-lock-only --sbom-format cyclonedx > docs\FAES-V4.1-SBOM.cdx.json"`).
- **Binary Rebuild Note:** The existing `dist\` Windows installers (`FlerkenStudio-0.6.0-win-x64-setup.exe`, `FlerkenStudio-0.6.0-win-x64-portable.exe`) were built at v4.0.0 (`9b5f58af`); rebuild with `npm run dist:win` when preparing signed v4.1.0 distribution binaries containing the `S-01` `app:openExternal` fix.
- **Unchanged Release Blockers:** Windows Authenticode signing, interactive desktop GUI walkthrough, Munder Difflin → FlerkenStudio Upgrade Test B, and native macOS/Linux builds/tests remain required before public distribution.
