# FAES v4.2 — Stage 2 Screenshot-Based Bug Inventory

**Date:** 2026-12-26  
**Sources Inspected:**
- Rendered screenshots: `artifacts/faes-v4.1-final-gui-acceptance/02-collapsed-sidebar.png`, `05-swarm-office.png`, `07-swarm-task-monitor.png`, `08-swarm-live-activity.png`, `09-agents.png`, `11-skills.png`, `13-terminal.png`, `14-git.png`, `18-settings.png`
- Source components & CSS: `SidebarTabs.tsx`, `AgentDetailPanel.tsx`, `CommandCenterPanel.tsx`, `Header.tsx`, `Sidebar.tsx`, `SidebarSplitter.tsx`, `SwarmOfficeView.tsx`, `OfficeFloor.tsx`, `FloorEdge.tsx`, `SkillsTab.tsx`, `tokens.css`, `global.css`

---

## Defect Inventory

### BUG-01 — `SidebarTabs` Horizontal Overflow & Label Clipping in Narrow Panel
- **Reference:** Narrow application panel (`320px–420px` right detail panel)
- **Affected Component:** `src/renderer/src/components/SidebarTabs.tsx`
- **Root Cause:** All 5 tabs (`TERMINAL`, `HISTORY`, `GIT`, `MESSAGES`, `TRACES`) use `fontFamily: 'var(--cth-font-display)'` (`Press Start 2P`, wide glyph advance) at `fontSize: 10`, `padding: '0 10px'`, `gap: 6`, and `flex: 1` inside a non-scrolling, non-wrapping flex row (`minWidth` unset). Combined natural width exceeds `~500px`, overflowing or clipping inside a `320px–420px` panel.
- **Severity:** **Critical**
- **Proposed Fix:** Allow horizontal scrolling (`overflowX: 'auto'`, `.cth-tabbar`), `whiteSpace: 'nowrap'`, `flex: '1 0 auto'`, `minWidth: 0`, switch tab label font to `var(--cth-font-ui)` (`12px`, `fontWeight: 600`) with compact `padding: '0 10px'`, and proper `aria-selected` / `role="tab"` semantics.
- **Verification:** Typecheck, UI tests, and narrow-width (`320px` / `1024×768`) inspection.

### BUG-02 — `Header` Toolbar Overflow & Control Cramping on Narrow Windows
- **Reference:** Narrow window (`1024×768` and smaller)
- **Affected Component:** `src/renderer/src/components/shell/Header.tsx`
- **Root Cause:** Left brand/badges (`FlerkenStudio FAES`, `v4.1`, `UpdateBadge`, `Auto OFF`), center Command Palette button (`minWidth: 160`), and right action cluster (`LimitsChip`, `Swarm Office`, 4 icon buttons) sit in a single `nowrap` flex row with no `minWidth: 0` / responsive hiding of secondary labels. Below ~1100px, controls crowd or overflow horizontally.
- **Severity:** **Critical**
- **Proposed Fix:** Add `minWidth: 0` and `overflow: hidden` safety on left/center containers, allow the Command Palette trigger to shrink cleanly (`minWidth: 100`), hide non-essential text labels (e.g. `Swarm Office` text or `Auto` badge text) via responsive CSS/media rules or compact thresholds when narrow, while keeping all icon buttons (`24×24px+` / `30×30px`) accessible.
- **Verification:** Inspect header at `1024×768`, `1280×720`, and `1920×1080`.

### BUG-03 — `SidebarSplitter` Clamps Against `window.innerWidth` Instead of Available Workspace Width
- **Reference:** Narrow window (`1024×768`) in Swarm Office
- **Affected Component:** `src/renderer/src/components/SidebarSplitter.tsx`, `src/renderer/src/components/views/SwarmOfficeView.tsx`
- **Root Cause:** `SidebarSplitter` receives `viewportWidth={vpWidth}` (`window.innerWidth`) and clamps `max = Math.min(max, Math.max(min, viewportWidth - 360))`, ignoring the left navigation `Sidebar` (`228px` expanded / `64px` collapsed). On a `1024px` window with `228px` sidebar, the right detail panel can expand up to `664px`, crushing the Office Floor to `< 110px`.
- **Severity:** **Critical**
- **Proposed Fix:** Compute available workspace width (subtracting left sidebar width or measuring the split container via `ResizeObserver`) so the Office Floor always retains a usable minimum width (e.g. `>= 360px` or collapsing/stacking cleanly at very narrow widths).
- **Verification:** Resize window to `1024×768` and drag splitter; confirm office map never collapses below minimum usable width.

### BUG-04 — Swarm Office Zone Labels Overlap Map Walls, Clocks, and Monitors & Pill Width Clips Text
- **Reference:** `05-swarm-office.png` (Swarm Office)
- **Affected Component:** `src/renderer/src/scene/office/OfficeFloor.tsx` (lines 375–408)
- **Root Cause:**
  1. `DEVELOPMENT` pill (`zx + 8, zy + 6`) overlaps the top-left wall clock and desk; `RESEARCH` pill overlaps a monitor/desk.
  2. Pill width formula `z.name.length * 7 + 14` underestimates `Inter` uppercase with `letterSpacing: 1`, causing the `T` in `DEVELOPMENT` to overflow the right edge of its pill (`05-swarm-office.png`).
  3. Zone rectangles (`ZONES`) cut across walls and furniture instead of aligning cleanly to room bounds, and `SECURITY` overlaps the central corridor.
- **Severity:** **High**
- **Proposed Fix:** Measure actual `Text.width` (`Math.ceil(label.width) + 16`) for pill sizing instead of `z.name.length * 7 + 14`, refine `ZONES` coordinates to align cleanly with the rooms in `office.tmj` without overlapping desks/clocks, and position zone badges in clear corner/header regions with high-contrast backgrounds.
- **Verification:** Inspect `OfficeFloor` screenshot with `Zones: ON` and confirm zero text-pill clipping and zero overlap with desks/monitors/clocks.

### BUG-05 — Swarm Office `FloorEdge` Paints Bright White Frame Around Map in Dark Mode
- **Reference:** `05-swarm-office.png`
- **Affected Component:** `src/renderer/src/scene/office/FloorEdge.tsx`, `src/renderer/src/scene/office/framing.ts`
- **Root Cause:** `FloorEdge` hardcodes `OFFICE_EDGE.bandColour` (white/cream) and `OFFICE_EDGE.lineColour` regardless of light/dark theme, creating a stark white border inside the `#0B0D18` dark workspace.
- **Severity:** **High**
- **Proposed Fix:** Use theme-aware CSS variables (`var(--faes-panel)` / `var(--faes-border-strong)`) or subtle dark-compatible framing in `FloorEdge.tsx` so the pixel-art office blends naturally into both light and dark themes.
- **Verification:** Visual inspection in both dark and light themes.

### BUG-06 — `CommandCenterPanel` Tab Bar Wraps Into Multiple Rows & Mixes Legacy/Dark Contrast
- **Reference:** Narrow application panel (`CommandCenterPanel.tsx` lines 240–277)
- **Affected Component:** `src/renderer/src/components/CommandCenterPanel.tsx`
- **Root Cause:** In docked mode (`!fullscreen`), `.cth-tabbar` sets `flexWrap: 'wrap'` for 10–11 tabs, wrapping into 3–4 rows and consuming vertical space above the terminal; tab buttons also use `--cth-cream-100`/`--cth-cream-200` and legacy `boxShadow` styling.
- **Severity:** **High**
- **Proposed Fix:** Use a clean single-row scrollable `.cth-tabbar` (or compact two-tier / scroll-affordance strip with subtle fade/scroll buttons) with `flexShrink: 0`, consistent `--faes-*` / `--cth-*` tokens, and `minHeight: 0` on the body container.
- **Verification:** Inspect `CommandCenterPanel` at `320px–420px` width.

### BUG-07 — Swarm Office Right Detail Panel Always Occupied / Obstructs Map on Narrow Viewports & Duplicate `+ add agent` CTAs
- **Reference:** `05-swarm-office.png` & `SwarmOfficeView.tsx`
- **Affected Component:** `src/renderer/src/components/views/SwarmOfficeView.tsx`
- **Root Cause:**
  1. Right detail panel (`AgentDetailPanel` / `CommandCenterPanel`) is permanently shown even when no agent is selected (`NO AGENT SELECTED` + `+ add agent`), while `EMPTY FLOOR` (`PixelPanel` dialog) also renders `+ add agent` in the middle of the map and `AgentStrip` renders `+ add agent` at the bottom — three competing CTAs.
  2. There is no toggle to collapse/hide the right detail/terminal panel in Swarm Office so the user can view the office map unobstructed during execution, nor a responsive layout fallback on narrow screens.
- **Severity:** **High**
- **Proposed Fix:** Add a clean panel toggle (`Inspector / Terminal` show/hide button in Swarm Office HUD, auto-collapsing or stacking cleanly on narrow screens) so the office map remains 100% unobstructed when desired, and consolidate the empty-state CTA so `EMPTY FLOOR` doesn't clash with dark-mode styling or duplicate buttons unnecessarily.
- **Verification:** Toggle inspector open/closed in Swarm Office; verify terminal functionality is preserved and office map is unobstructed.

### BUG-08 — `AgentDetailPanel` Header Button & Name Compression Below `320px` / Mixed Legacy Chrome
- **Reference:** Narrow application panel (`AgentDetailPanel.tsx` lines 135–220)
- **Affected Component:** `src/renderer/src/components/AgentDetailPanel.tsx`
- **Root Cause:** Header uses fixed `padding: '6px 8px'`, `gap: 8`, `Press Start 2P` name at `10px`, and 4 action buttons without `minWidth: 0` or `flexWrap` fallback if container `< 320px`, and mixes `--cth-cream-100` / `--cth-ink-700` chrome inside the `--faes-*` shell.
- **Severity:** **Medium**
- **Proposed Fix:** Ensure `minWidth: 0` on header containers, refine compact button sizing (`>= 24×24px` WCAG AA target), and harmonize surface/border tokens with `--faes-*` while preserving `compactHeader` behavior.
- **Verification:** Inspect `AgentDetailPanel` at `320px` and `420px` widths.

### BUG-09 — `SkillsTab` Toolbar Wrapping & Mixed Legacy Button/Chip Styling
- **Reference:** `11-skills.png`
- **Affected Component:** `src/renderer/src/components/SkillsTab.tsx`
- **Root Cause:** Top filter/search toolbar (`Installed`, `Browse`, search input, `all sources` select, `refresh` button) can cramp on narrow widths; `Installed` and `open folder` use `Press Start 2P` / legacy `--cth-*` styling inside the `--faes-*` `SkillsView` card.
- **Severity:** **Medium**
- **Proposed Fix:** Ensure toolbar wraps gracefully (`flexWrap: 'wrap'`, `minWidth: 180px` on search input) and harmonize typography/borders with `--faes-*` design tokens.
- **Verification:** Inspect `SkillsView` at `1024×768` and `1920×1080`.

### BUG-10 — `MemoryPanel` Floating Button Overlaps Bottom-Left Map Wall
- **Reference:** `05-swarm-office.png`
- **Affected Component:** `src/renderer/src/components/MemoryPanel.tsx`, `src/renderer/src/components/views/SwarmOfficeView.tsx`
- **Root Cause:** `MemoryPanel` positions a floating `memory` button inside the `OfficeFloor` container (`position: absolute`), overlapping the lower-left wall/corner of the office map.
- **Severity:** **Low**
- **Proposed Fix:** Move or style the Memory trigger cleanly in the Swarm Office HUD or corner inset with proper theme styling so it doesn't collide with the map border.
- **Verification:** Inspect Swarm Office bottom-left corner.
