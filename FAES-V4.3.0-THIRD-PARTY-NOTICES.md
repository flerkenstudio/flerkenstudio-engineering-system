# FAES v4.3.0 — Third-Party Notices & Attribution

FlerkenStudio Engineering System (FAES) v4.3.0 and its **FAES Desktop Software** and **FAES Skills Collection** deliverables include or integrate with third-party open-source projects. FlerkenStudio does not claim ownership of any third-party code.

1. **Munder Difflin (Desktop Runtime Foundation)** — https://github.com/HarnessMD/munder-difflin
   - Copyright (c) 2026 Chaitanya Giri. Licensed under the MIT License (`LICENSE`).
   - Provides the Electron 32 / React 18 / PixiJS 8.5.1 desktop application foundation and 17 bundled skills.

2. **NVIDIA SkillSpector** — https://github.com/NVIDIA/SkillSpector.git
   - Licensed under the Apache License 2.0.
   - Optional security-scanning subsystem integrated at pinned version `2.14.0` (commit `c41a67a6e4a1832d0af964e4880f3f930863f602`).
   - Not vendored or bundled into the Windows installer or Skills Collection ZIP; users provision an isolated Python 3.12 virtual environment (or WSL2 fallback) separately.

3. **Unslop** — https://github.com/heydamir/unslop
   - Created by Damir Sokolovsky. Licensed under Creative Commons Attribution 4.0 International (CC BY 4.0).
   - Pinned to commit `620163eedb3529d9cd23a3994ed8d287d06f760d`; attribution preserved in `skills/faes/unslop/SKILL.md`.

4. **Cloudflare `security-audit` skill** — https://github.com/cloudflare/security-audit-skill
   - Copyright (c) 2025–2026 Cloudflare, Inc. Licensed under the MIT License.
   - Vendored unmodified in `skills/faes/security-audit/` (`LICENSE-UPSTREAM`, `UPSTREAM.md`), pinned to commit `c1c8a8c1471069fb0e188eeaff69b8e8db6564a8`.

5. **Karpathy-inspired Guidelines, Ponytail, Everything Claude Code (ECC), TruffleHog (AGPL-3.0, external only, not vendored), Open Code Review (Apache-2.0, external only, not vendored), BLA (MIT, external only, not vendored), and 100x Engineer Skill (conceptual adaptation)**
   - Full notices preserved in `FAES-Skills-Collection-v4.3.0/THIRD-PARTY-NOTICES.md`.
