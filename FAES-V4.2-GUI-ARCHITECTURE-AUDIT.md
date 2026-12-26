# FAES v4.2 — Stage 1 Complete GUI Architecture Audit

**Date:** 2026-12-26  
**Repository:** `D:\FAES-V4\munder-difflin`  
**Branch:** `feature/faes-v4.1-gui-swarm-redesign` (`e9e1ec8739eb79285ce8772c908aea36f3da39dd`)  

---

## 1. Root & Shell Hierarchy

1. **Bootstrap (`src/renderer/src/main.tsx`):**
   - Calls `holdBootSplash()`, installs `RootBoundary`, `startWindowControls()`, `WindowDragStrip`, `RecoveryNotice`, `IntegrityBanner`, and `HalloweenLayer`.
2. **Application Root (`src/renderer/src/App.tsx`):**
   - Gates behind `BootHold`, `OnboardingWizard`, or `HivePicker` until `config.onboardingComplete` and `hiveOpened` are true.
   - Renders `AppShell` inside a `100vw × 100vh` flex column (`overflow: hidden`), alongside app-level modals/overlays (`AddAgentModal`, `SettingsModal`, `QuitWarningModal`, `FullscreenTerminal`, `IdePanel`, `TaskDetailOverlay`, `AppOverlaySlot`, `NewFloorPicker`, `OnboardingTutorial`).
3. **FAES v4.1 Shell (`src/renderer/src/components/shell/AppShell.tsx`):**
   - **Header (`Header.tsx`):** 44px fixed-height drag bar (`cth-window-bar`), `WindowMenuButton`, brand title + version pill, quick-navigation / command palette / notifications / theme toggle / focus mode / limits chip.
   - **Sidebar (`Sidebar.tsx`):** Collapsible left navigation rail (`228px` expanded / `64px` collapsed; auto-collapses below `vpWidth < 960`), grouped into `COMMAND`, `ENGINEERING`, and `SYSTEM` routes (`navConfig.ts`).
   - **Main Workspace (`<main>`):** Hosts persistent `SwarmOfficeView` (`display: visible ? 'flex' : 'none'` to keep PixiJS WebGL context warm) plus route-switched views (`DashboardView`, `AgentsView`, `ProjectsView`, `SkillsView`, `WorkflowsView`, `TerminalView`, `GitView`, `SecurityView`, `LedgerView`, `LogsView`, `SettingsView`).
   - **StatusBar (`StatusBar.tsx`):** Bottom status strip with skills count and navigation shortcuts.
   - **Overlays:** `CommandPalette.tsx` (`Ctrl/Cmd+K`) and `NotificationCenter.tsx`.

---

## 2. Swarm Office & Pixel-Art Scene Architecture

- **Container (`src/renderer/src/components/views/SwarmOfficeView.tsx`):**
  - Top Sub-Navigation HUD with 4 tabs (`Virtual Office`, `Team Rooms`, `Task Monitor`, `Live Activity & Comms`) and `Zones: ON/OFF` + `Motion: Full/Reduced` toggles.
  - Main Split Area: Left flex pane (`OfficeFloor` / `Team Rooms` / `Task Monitor` / `Live Activity`) + `SidebarSplitter` (`min: 320`, `max: 1200`, `viewportWidth - 360` clamp) + Right Detail Panel (`width: sidebarWidth`, rendering `CommandCenterPanel` for the orchestrator or `AgentDetailPanel` for workers).
  - Bottom `AgentStrip` (rendered when `tab === 'floor'`).
- **PixiJS Canvas (`src/renderer/src/scene/office/OfficeFloor.tsx`):**
  - Renders `TiledMapRenderer` (`assets/maps/office.tmj`, tilesets `office-tileset.png`, `a5-office-floors-walls.png`, `interiors.png`), `Camera.ts`, `Character.ts`, `DeskScreen.ts`, `ThoughtBubble.ts`, `ToolBubble.ts`, `MessageEnvelope.ts`, `SeasonDecor.ts`.
  - Overlays `MemoryPanel` and empty-floor / booting overlays inside the floor container.

---

## 3. Agent Management & Modals

- **`AddAgentModal.tsx`:** 4-section modal (`engine`, `identity`, `workspace`, `briefing`) with provider presets (`AGENT_PROVIDER_PRESETS`), `cli:probeProvider` availability/auth check, `CliMissingCard` guidance, model selection, avatar/character picker, and spawn configuration.
- **`AgentDetailPanel.tsx` & `CommandCenterPanel.tsx`:**
  - `AgentDetailPanel` uses a `ResizeObserver` at `< 440px` (`compactHeader`) to collapse header button text to icons; embeds `SidebarTabs` (`terminal`, `history`, `git`, `messages`, `traces`) and `PtyTerminalView` / `MessageQueueComposer`.
  - `CommandCenterPanel` renders 10–11 tabs (`terminal`, `floor`, `tasks`, `human`, `triggers`, optional `trigger-history`, `memory`, `graph`, `activity`, `skills`, `workers`) inside `.cth-tabbar`.

---

## 4. Other Application Sections & Design Tokens

- **Settings (`SettingsModal.tsx` + `settings/classicChrome.ts`):** Sectioned modal (`General`, `Prerequisites`, `Agents & Models`, `Autonomy & Budgets`, `Integrations`, `MCP Servers`, `Voice`, `Memory & Knowledge`), plus `SettingsView` wrapper in `ModuleViews.tsx`.
- **Skills (`SkillsTab.tsx` + `SkillsView`):** Local/FAES/bundled/user/project filtering, search, and curated catalog browser.
- **Git (`GitTab.tsx` + `git/CommitGraph.tsx` + `git/verifyLedgerState.ts`):** Branch/ahead-behind status, working tree status, commit graph, and explicit Verification Ledger action.
- **Terminal (`PtyTerminalView.tsx`, `FullscreenTerminal.tsx`, `terminalPool.ts`):** Pooled `@xterm/xterm` instances with `ResizeObserver` + `PtyResizeCoalescer` and `xtermTheme` from `surfaceTheme.ts`.
- **Design System (`tokens.css`, `tokens.ts`, `global.css`, `ui/Primitives.tsx`):**
  - Dual token sets: legacy `--cth-*` tokens (light cream + dark overrides) and `--faes-*` semantic tokens (`#0B0D18` bg, `#9B5CFF` purple, `#438CFF` blue, `#35D99A` success, `#F4B860` warning, `#FF647C` error).
  - Global `html, body, #root { overflow: hidden; height: 100%; }`, `.cth-tabbar` hiding scrollbars, `.cth-scroll-hidden` hiding scrollbars.

---

## 5. Architectural Observations Leading into Stage 2

1. **Right Detail Panel Width & `SidebarTabs` / `CommandCenterPanel` Overflow:** `SidebarTabs` uses `flex: 1` with `fontFamily: var(--cth-font-display)` (wide pixel font) and `padding: 0 10px` across 5 tabs (`terminal`, `history`, `git`, `messages`, `traces`) inside a `320px–420px` sidebar, which can overflow or clip tab labels at narrow widths.
2. **Legacy `--cth-*` vs `--faes-*` Token Mixing:** Components like `AgentDetailPanel`, `CommandCenterPanel`, `SidebarTabs`, `SkillsTab`, and `GitTab` still mix `--cth-*` styling and `Press Start 2P` headers inside `--faes-*` `DashboardCard` containers.
3. **Swarm Office Floor + Right Panel + Overlays:** `SwarmOfficeView` places `OfficeFloor` on the left, `SidebarSplitter` + right detail panel on the right, and `AgentStrip` at the bottom, while `MemoryPanel` and PixiJS zone labels/bubbles render directly over the canvas; we will inspect the actual screenshots in Stage 2 to verify every visual collision, clipping, and overflow defect.
