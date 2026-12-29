# FlerkenStudio FAES v4.1 — GUI Design System

## 1. Color Tokens

The dark theme (`data-cth-theme="dark"`, default on launch) implements the FlerkenStudio Engineering Command Center palette while preserving all `--cth-*` CSS custom properties for existing components:

| Role | Token | Value | Usage |
|---|---|---|---|
| Main Background | `--faes-bg` / `--cth-cream-50` | `#0B0D18` | App canvas and viewport ground |
| Sidebar Surface | `--faes-sidebar` / `--cth-cream-100` | `#111426` | Left navigation rail, top bar, status bar |
| Panel Background | `--faes-panel` / `--cth-cream-200` | `#171B2B` | Cards, panels, terminals (`--cth-paper-100`) |
| Elevated Cards | `--faes-elevated` / `--cth-cream-300` | `#20253A` | Hover states, nested cards, popovers |
| Primary Purple | `--faes-purple` / `--cth-accent` | `#9B5CFF` | Active navigation, primary CTAs, focus highlights |
| Secondary Blue | `--faes-blue` / `--cth-sky` | `#438CFF` | Thinking status, secondary actions, links |
| Success | `--faes-success` / `--cth-mint` | `#35D99A` | Working/healthy status, passing checks |
| Warning | `--faes-warning` / `--cth-lemon` | `#F4B860` | Pending/looping/warning indicators |
| Error | `--faes-error` / `--cth-coral` | `#FF647C` | Blocked/failed/security alert indicators |
| Main Text | `--faes-text` / `--cth-ink-900` | `#F4F5FF` | Primary headings, labels, values |
| Secondary Text | `--faes-text-muted` / `--cth-ink-500` | `#A5ABC1` | Metadata, descriptions, timestamps |
| Subtle Border | `--faes-border` | `rgba(165, 171, 193, 0.14)` | Card and panel outlines |

## 2. Typography

- **UI Sans**: `--cth-font-ui` (`Inter`, system fallbacks) — 13px/14px body, 16px–20px section headings.
- **Monospace / Figures**: `--cth-font-mono` / `--cth-font-figures` (`JetBrains Mono`) — all numeric counters, timestamps, commit SHAs, file paths, and terminal text.
- **Display**: `--cth-font-display` (`Press Start 2P`) — retained for retro Swarm Office badges/labels where appropriate.

## 3. Radii, Borders & Elevation

- `--faes-radius-sm`: `6px` (chips, buttons, inputs)
- `--faes-radius-md`: `10px` (dashboard cards, panels, modals)
- `--faes-radius-lg`: `14px` (command palette, hero containers)
- Transitions: `120ms–140ms ease` for hover/active states; `prefers-reduced-motion` and explicit Swarm Office reduced-motion toggle respected.

## 4. Reusable Component Primitives (`src/renderer/src/components/ui/` & `shell/`)

- **Shell**: `AppShell`, `Sidebar`, `Header`, `StatusBar`, `CommandPalette`, `NotificationCenter`, `NavIcons`
- **Primitives**: `DashboardCard`, `MetricCard`, `QuickAction`, `ActivityTimeline`, `EmptyState`, `LoadingState`, `ErrorState`
- **Accessibility**: Minimum `24×24px` (AA SC 2.5.8) / `44×44px` preferred interactive targets, keyboard-navigable `Ctrl+K` Command Palette (`Escape` / `Enter` / Arrow keys), clear `:focus-visible` outlines, ARIA roles/labels on navigation, dialogs, and status regions.
