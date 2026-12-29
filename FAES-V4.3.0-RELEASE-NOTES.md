# FAES v4.3.0 — Desktop Software & Skills Collection

**Release Tag:** `v4.3.0`
**Target Branch:** `v4/main` (Integration commit `eae1d4f30e3a51cfc1a7d8040931dc6599423006`)
**Desktop Binary Version:** `0.6.0` (`ProductName: FlerkenStudio`, `name: munder-difflin`, `appId: in.munderdiffl.app`)
**Platform:** Windows 11 x64

---

## Two Products, One Ecosystem

### 1. FAES Desktop Software
The FlerkenStudio desktop application (`FlerkenStudio`), combining Munder Difflin's Swarm Office, multi-provider AI agent runtime, Terminal, Git, Secret Guard, Verification Ledger, and **NVIDIA SkillSpector (`v2.14.0`)** skill security scanning:
- `FAES-Desktop-v4.3.0-Windows-x64-Setup.exe` (`134,634,783` bytes)
- `FAES-Desktop-v4.3.0-Windows-x64-Portable.exe` (`134,424,264` bytes)

### 2. FAES Skills Collection
A separately downloadable archive of **46 reusable skills** (`29` canonical FAES skills + `17` Munder Difflin skills) and **2 helper scripts** (`faes-secret-guard.mjs`, `verify-ledger.py`), packaged with `MANIFEST.json`, `SKILLS-INVENTORY.md`, `SKILLS-INSTALLATION-GUIDE.md`, and third-party license notices:
- `FAES-Skills-Collection-v4.3.0.zip` (`1,588,843` bytes)

---

## Security & NVIDIA SkillSpector Integration

- **Pre-activation gate:** Imported third-party skills are staged and scanned in `--no-llm` static mode by default (`required-for-imports`).
- **Fail-closed:** Unavailable, failed, incomplete, or cancelled scans are never treated as `SAFE`.
- **Optional runtime:** SkillSpector (`v2.14.0`, commit `c41a67a6e4a1832d0af964e4880f3f930863f602`, `Apache-2.0`) is not bundled in the installer or skills ZIP; users provision an isolated Python 3.12 venv or WSL2 fallback manually.
- **Network disclosures:** Static scans may query `osv.dev` with dependency coordinates unless `Offline` mode is selected. Enhanced LLM scanning is off by default (`skillScanLlmOptIn: false`).

---

## Testing Summary

- **Focused FAES + SkillSpector + Security + Provider + Terminal Suite:** **98/98 passed**
- **Full Repository Suite (`test/*.test.cjs`):** `932/1023` passed (`80` pre-existing upstream Munder Difflin failures verified against `v4/main` baseline `55caa1f98` with `0` new failures; `11` skipped)
- **Skills Collection Audit:** `46` skills + `2` helpers verified; `0` secrets, `0` developer paths, `0` broken local links, clean ZIP extraction verified.
- **Windows Build & Smoke Test:** `electron-vite build` + `electron-builder --win --x64` + isolated `FlerkenStudio.exe` startup/shutdown + silent NSIS install/uninstall passed.

---

## Checksums (SHA-256)

Verify all downloads against `FAES-V4.3.0-SHA256SUMS.txt` (`Get-FileHash <file> -Algorithm SHA256`):
- `FAES-Desktop-v4.3.0-Windows-x64-Setup.exe`: `1F83C0693A1BF3CF279388A91D880A2E8F66FB352C7EB419DDFA1732179CA77D`
- `FAES-Desktop-v4.3.0-Windows-x64-Portable.exe`: `ADD20674BE0FFFA716732991CB2EA4B75FF28C29226656983814CE1F927200E2`
- `FAES-Skills-Collection-v4.3.0.zip`: `E516E386C095ADD7E624B13669926EBAABCC8D753433953C6694A9AED9671B8C`

---

## Known Limitations

- **Unsigned Windows binaries:** Windows installers and executables are currently `NotSigned`; SmartScreen/Defender may warn on download or launch.
- **Optional SkillSpector setup:** Active scanning requires manual provisioning of an isolated Python 3.12 virtual environment (or WSL2 fallback).
- **Pre-existing full-suite failures:** `80` pre-existing upstream Munder Difflin test failures remain (`0` introduced by FAES v4.3).
- **Deferred scope:** macOS/Linux runtime verification and live AI CLI execution remain deferred.
