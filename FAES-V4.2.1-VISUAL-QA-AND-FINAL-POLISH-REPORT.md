# FAES v4.2.1 — Visual QA & Final Polish Report

**Date:** 2026-12-26  
**Repository:** `D:\FAES-V4\munder-difflin`  
**Branch:** `feature/faes-v4.1-gui-swarm-redesign`  
**HEAD:** `e9e1ec8739eb79285ce8772c908aea36f3da39dd`  
**Final GUI Acceptance Classification:** **CONDITIONALLY READY**  

---

## 1. Phase 1 — Implementation Verification

Confirmed all FAES v4.2 GUI changes from Stages 3–9 are present in:
- `src/renderer/src/components/SidebarTabs.tsx`
- `src/renderer/src/components/CommandCenterPanel.tsx`
- `src/renderer/src/components/shell/Header.tsx`
- `src/renderer/src/components/shell/StatusBar.tsx`
- `src/renderer/src/components/views/SwarmOfficeView.tsx`
- `src/renderer/src/scene/office/OfficeFloor.tsx`
- `src/renderer/src/scene/office/FloorEdge.tsx`
- `src/renderer/src/components/views/DashboardView.tsx`
- `src/renderer/src/components/views/AgentsView.tsx`
- `src/renderer/src/design/global.css`

Updated `dist\win-unpacked\FlerkenStudio.exe` via `npx electron-builder --win dir --x64` (`exit 0`, `1m 22s`) so the unpacked Windows binary includes the latest FAES v4.2 renderer and main bundles.

---

## 2. Phase 2 & 3 — Live Application Launch & Screenshot Verification

Launched `dist\win-unpacked\FlerkenStudio.exe --user-data-dir="D:\FAES-V4\test-data\faes-v42-visual-qa"`:
- Process started cleanly (`MainWindowHandle != 0`, `Title=Main Office`), rendered without crash, and closed cleanly via `CloseMainWindow()`.
- Note on resolution clamping: `BrowserWindow` enforces `minWidth: MIN_WIN.width` / `minHeight: MIN_WIN.height` (`1280×800` logical, `1600×1000` physical at 125% Windows DPI scaling), so `1024×768` and `1280×720` resizes clamped to `1280×800` (`1600×1000` physical).

**Captured & Visually Inspected Screenshots (`artifacts/faes-v4.2-visual-qa/`):**
- `01-main-office-1280x800.png` (`1600×1000`) — Main Office Dashboard at minimum window size: clean layout, no header overflow, no clipped cards, clean StatusBar.
- `04-main-office-1920x1080.png` (`1920×1080`) — Main Office Dashboard at full HD: balanced 6-card metric row and 2-column overview/actions grid.
- `05-swarm-office-inspector-on.png` (`1600×1000`) — Swarm Office (`Inspector: ON`): 5 zones (`DEVELOPMENT`, `TESTING`, `SECURITY`, `RESEARCH`, `REVIEW`) visible; `DEVELOPMENT` pill centered without text clipping; dark-mode `FloorEdge` frame blends cleanly into `#0B0D18`; bottom `Empty Floor` banner does not obscure the center of the map; right panel cleanly separated.
- `06-swarm-office-inspector-off.png` (`1600×1000`) — Swarm Office (`Inspector: OFF`): right detail/terminal panel collapses cleanly, leaving the full pixel-art office unobstructed.
- `07-skills-1440x900.png` (`1600×1000`) — Skills Registry: all 47 skills (`46` bundled + `1` local/test) and toolbar render cleanly without overflow.
- `08-settings-1440x900.png` (`1600×1000`) — Settings view: all 8 configuration cards aligned cleanly.
- `10-agents-1440x900.png` (`1600×1000`) — Agent Management Center: two-column roster + details card renders cleanly.

**Views Not Captured / Still Requiring Manual Check:**
- `AddAgentModal`, `Command Center` tabs (live orchestrator), `Agent Detail Panel` (live worker), `Git` (with active repo), `Terminal` (live PTY), `Collapsed Sidebar` state, and `Light theme` toggle.

---

## 3. Phase 4 — Remaining Visual Observations

- `05-swarm-office-inspector-on.png` & `06-swarm-office-inspector-off.png` confirm all Critical/High defects from Stage 2 (`DEVELOPMENT` pill text clipping, glaring white `FloorEdge` border in dark mode, centered `EMPTY FLOOR` dialog obscuring the map, and inability to collapse the right inspector panel) are **resolved**.
- Minor remaining cosmetic note (Low): the `RESEARCH` zone pill sits near the top monitor of the middle-left desk in `office.tmj`; all text remains legible and within zone bounds.

---

## 4. Phase 5 — Investigation of the Three Test Failures

`git diff HEAD -- src/shared/agentProvider.ts src/shared/toolCatalog.ts src/shared/engineAvailability.ts src/renderer/src/i18n/` returned empty, confirming all three failures predated the FAES v4.2 GUI changes:

1. **`test/agent-provider.test.cjs`**
   - **Failing assertion:** `copilot preset builds the documented non-interactive print-mode shape` expected `initialPromptFlag === '-p'` and `autoModeFlag === '-s --allow-all-tools --no-ask-user'`.
   - **Root cause:** `src/shared/agentProvider.ts` (lines 556–584) intentionally switched Copilot CLI to interactive mode (`initialPromptFlag: '-i'`, `autoModeFlag: '--allow-all-tools --no-ask-user'`) in v0.5.3 because print mode (`-p -s`) printed nothing until exit; the test was stale.
   - **Fix:** Updated the test in `test/agent-provider.test.cjs` to assert the documented interactive `-i` preset shape without altering provider behavior. Re-run: **12/12 PASS**.

2. **`test/engine-availability.test.cjs`**
   - **Failing assertion:** `the repro: grok, antigravity and qwen are offered by the wizard but cannot install` expected `'not-installable'` for `grok`, `antigravity`, and `qwen`.
   - **Root cause:** `src/shared/agentProvider.ts` later added `nativeInstallCommand` / `installCommand` for `grok`, `antigravity`, and `qwen` (verified by `cli-install-ladder.test.cjs`), so `toolCatalog()` populates `installCommand` and `classifyEngineAvailability` returns `'installs-on-first-run'`.
   - **Fix:** Updated the test in `test/engine-availability.test.cjs` to pass synthetic `installCommand: ''` rows (`engine:grok`, `engine:antigravity`, `engine:qwen`) so the `'not-installable'` onboarding-block regression remains covered without contradicting `cli-install-ladder.test.cjs`. Re-run: **5/5 PASS**.

3. **`test/arabic-ui.test.cjs`**
   - **Failing assertions (5):**
     1. `content direction in components is gated, never content-sniffed`: expected `>= 17` gated `dir` sites, found `16`.
     2. `every locale has exactly the same key tree`: `ar.json` is missing 24 FAES v4.1 keys (`settings.faes.*`, `gitTab.ledger.*`, `skillsTab.*`).
     3. `no Arabic string is left as its English source`: 11 keys match English (`github`, `linear`, `telegram`, `pro.limits.resetShortOn`, `avatars.picker.cast`).
     4. `every interpolation variable survives translation`: `ar integrations.hub.in.noEvents` has `[app]` vs `[app,app]`.
     5. `inline markup and array shapes are preserved`: `TypeError` on missing/undefined `ar` keys.
   - **Root cause:** Pre-existing `ar.json` localization parity debt predating FAES v4.2. Left untouched rather than fabricating machine translations or weakening the test assertions.

---

## 5. Phase 6 — Final Regression Results

| Check | Result | Notes |
|---|---|---|
| `npm run typecheck:node` | **PASS** | Zero errors |
| `npm run typecheck:web` (`NODE_OPTIONS=--max-old-space-size=4096`) | **PASS** | Zero errors |
| `npm run check:links` | **PASS** | `✓ release links consistent at v0.6.0` |
| `node tools/validate-faes-packaging.cjs` (`BypassSandbox`) | **PASS** | `17` Munder Difflin + `29` FAES skills (`46` total), `2` helper scripts |
| `git diff --check` | **PASS** | Clean |
| `phase4d-faes-skills.test.cjs` + `phase4e-ui-layer.test.cjs` (`BypassSandbox`) | **PASS** | `11/11` passed |
| 17-suite regression run (`faes-v41-gui-shell`, `phase4e-ledger-ui`, `window-show-guard`, `agent-provider`, `engine-availability`, `cli-install-ladder`, `win-cmd-shim`, `windows-command-fallback`, `terminal-*`, `phase1–4f` security suites) | **PASS (4 skipped)** | `111` passed, `0` failed, `4` skipped (`Windows symlink creation unavailable (EPERM)`) |
| `arabic-ui.test.cjs` | **FAIL (pre-existing)** | `9` passed, `5` failed (pre-existing `ar.json` parity debt) |

---

## 6. Remaining Manual Tasks & Classification

- **Remaining manual visual checks:** Visually inspect `AddAgentModal`, `Command Center` tabs, `Agent Detail Panel` with an active agent, `Git` with an active repository, `Terminal` with a live PTY session, `Collapsed Sidebar`, and `Light theme` in the packaged app.
- **Pre-existing non-GUI debt:** Complete Arabic (`ar.json`) translations for the 24 FAES v4.1 keys if Arabic locale parity is required for release.
- **Final Classification:** **CONDITIONALLY READY**
