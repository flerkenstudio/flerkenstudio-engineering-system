# FlerkenStudio FAES v4.1 — GUI & Swarm Office Architecture Audit

**Date:** 2026-12-17  
**Repository:** `D:\FAES-V4\munder-difflin`  
**Branch / HEAD:** `faes-v4-release-checkpoint` (`b95b13f45 docs(readme): rewrite FAES v4 README without screenshots and credit all contributors`)  
**Backup Verified:** `D:\FAES-V4\munder-difflin-backup-20261214-151800` (present)  
**Remotes:** `faes` (`https://github.com/flerkenstudio/flerkenstudio-engineering-system.git`), `origin` (`https://github.com/HarnessMD/munder-difflin.git` — never push)  

---

## 1. Baseline Verification Summary

- `npm run typecheck` (`typecheck:node` + `typecheck:web`): **PASS** (exit code 0).
- `npm run check:links`: **PASS** (`✓ release links consistent at v0.6.0`).
- `node tools/validate-faes-packaging.cjs`: **FAIL** in this workspace because it checks for sibling repo `D:\FAES-V4\flerkenstudio-engineering-system\skills\accessibility-review\SKILL.md`.
- `npm run test:focused`: Executed `test/*.test.cjs`; pre-existing environment/Windows failures observed in `worktree-deps.test.cjs` (Windows symlink `EPERM`), `agent-provider.test.cjs` (`copilot` `-i` vs `-p`), `slack-stop-persist.test.cjs`, and agent-cap/arabic tests.
- Uncommitted working-tree state preserved: 7 dead component/hook files (`BlockedBanner.tsx`, `CodeEditor.tsx`, `CommandBar.tsx`, `FilesTab.tsx`, `RecentText.tsx`, `TerminalView.tsx`, `useTypewriter.ts`), 3 docs, 1 test marked `D` in `git status`; 8 untracked `FAES-V4.1-PHASE-16*` reports.
- Note on Git branch creation: `git checkout -b` failed with `.git/refs/heads/*.lock: Permission denied` in the sandboxed environment; work proceeds directly on `faes-v4-release-checkpoint` without discarding any existing changes.

---

## 2. Existing UI Architecture

### Entry & Shell (`src/renderer/src/App.tsx`, `src/renderer/src/main.tsx`)
- **Single-page root** (`App.tsx`): Gates behind `BootHold` → `OnboardingWizard` → `HivePicker`, then renders a single flat layout:
  1. **Top window bar** (36px): `WindowMenuButton`, brand logo, `UpdateBadge`, `autoMode` label, `LimitsChip`, theme toggle (`☀`/`☾`), Settings gear button, Tutorial `?` button, and Focus mode toggle.
  2. **Main split area**: Left/center `OfficeFloor` (lazy-loaded PixiJS canvas + `MemoryPanel` + `MichaelBooting` / empty-floor overlay) + `SidebarSplitter` + right sidebar (`CommandCenterPanel` when `agent.isGod`, else `AgentDetailPanel`).
  3. **Bottom dock**: `AgentStrip` (horizontal scrollable roster cards with drag-to-reorder, note popover, and restore-team menu).
  4. **Overlays**: `AddAgentModal`, `SettingsModal`, `QuitWarningModal`, `FullscreenTerminal`, `IdePanel` (`IdeShortcut`), `TaskDetailOverlay`, `NewFloorPicker`, `OnboardingTutorial`, and `AppOverlaySlot` (`ToastHost`, `CompletionToast`, `DegradedToast`, `UpdateToast`).
- **Routing / Navigation**: No router library; navigation is modal/tab-based inside `CommandCenterPanel` (11 tabs: `terminal`, `floor`, `tasks`, `human`, `triggers`, `trigger-history`, `memory`, `graph`, `activity`, `skills`, `workers`), `AgentDetailPanel`, `IdePanel`, and `SettingsModal` (8 sections: `General`, `Prerequisites`, `Agents & Models`, `Autonomy & Budgets`, `Integrations`, `MCP Servers`, `Voice`, `Memory & Knowledge`).

### Styling & Design System (`src/renderer/src/design/`)
- **CSS Custom Properties** (`tokens.css`) + **TS Mirror** (`tokens.ts`): `--cth-*` token system with `light` (warm cream `#FFFDF5` / `#1A1320` ink) and `dark` (`#17171B` / `#DEDBD6` ink) themes controlled by `data-cth-theme` on `<html>` (`design/theme.ts`).
- **Typography**: `Inter` (`--cth-font-ui`), `JetBrains Mono` (`--cth-font-mono` / `--cth-font-figures`), and `Press Start 2P` (`--cth-font-display`).
- **No external UI library or icon library**: All components use inline styles + CSS variables (`global.css`, `tokens.css`), and `Icon.tsx` provides 16×16 pixel-grid SVG icons.

---

## 3. Existing Reusable Components

| Component | Location | Role |
|---|---|---|
| `PixelPanel` | `src/renderer/src/components/PixelPanel.tsx` | Base card/panel container (`default`, `inset`, `active`, `terminal`, `dialog`) |
| `PixelButton` | `src/renderer/src/components/PixelButton.tsx` | Button (`primary`, `secondary`, `ghost`, `destructive`; `sm`/`md`/`lg`) |
| `PixelBadge` | `src/renderer/src/components/PixelBadge.tsx` | Status badge (`idle`, `thinking`, `working`, `waiting`, `blocked`, `success`, `ghost`, `compacting`, `looping`, `typing`, `sleeping`) |
| `Icon` | `src/renderer/src/components/Icon.tsx` | 16×16 pixel-art SVG icon set (23 icons) |
| `SpritePortrait` | `src/renderer/src/components/SpritePortrait.tsx` | Agent character portrait renderer |
| `PtyTerminalView` | `src/renderer/src/components/PtyTerminalView.tsx` | xterm.js terminal bound to `terminalPool.ts` |
| `CommandCenterPanel` | `src/renderer/src/components/CommandCenterPanel.tsx` | God-agent multi-tab control surface |
| `AgentDetailPanel` | `src/renderer/src/components/AgentDetailPanel.tsx` | Worker agent terminal, history, threads, tool waterfall, git |
| `AgentStrip` / `AgentCard` | `src/renderer/src/components/AgentStrip.tsx`, `AgentCard.tsx` | Bottom agent roster dock |
| `TasksKanban` | `src/renderer/src/components/TasksKanban.tsx` | Task board (`todo`, `doing`, `done`, `blocked`, etc.) |
| `SkillsTab` | `src/renderer/src/components/SkillsTab.tsx` | Installed skills (46 bundled + user/project) & catalog browser |
| `GitTab` | `src/renderer/src/components/GitTab.tsx` | Repo status, branches, commit graph, and FAES Verification Ledger trigger |
| `IdePanel` | `src/renderer/src/ide/IdePanel.tsx` | Full Monaco-based IDE overlay with Explorer, Search, Source Control |
| `SettingsModal` | `src/renderer/src/components/SettingsModal.tsx` | 8-section configuration modal with `draftStore` |

---

## 4. Existing Backend Integration Points & State

- **Zustand Store** (`src/renderer/src/store/store.ts`): Holds `agents`, `archivedAgents`, `restorableAgents`, `selectedId`, `queues`, `feed`, `degraded`, `ccTabRequest`, `dispatchSeedRequest`, `ideOpen`, `fullscreenAgentId`, `sidebarWidth`, `webhookTriggers`, `faesGuardEvents` (per-agent bounded array), etc.
- **Task Ledger** (`src/renderer/src/store/taskLedger.ts`): Shared polling hook `useTaskLedger(5000)` reading `window.cth.hiveTasks()`.
- **Main Process Managers** (`src/main/`):
  - `HiveManager` (`src/main/hive.ts`): Agent registry, inter-agent messages (`hive:messages`), tasks (`hive:tasks`), human QA queue.
  - `HookServer` (`src/core/hookServer.ts`) & `hookSink.ts`: Real-time Claude/Codex/Gemini/Grok hook events (`PreToolUse`, `PostToolUse`, `Stop`, `PreCompact`, `PostCompact`).
  - `PtyManager` (`src/main/pty.ts`): PTY lifecycle, spawn, resize, write, kill, `listPtys`.
  - `MemoryManager` (`src/main/memory.ts`) & `KnowledgeManager` (`src/main/knowledge.ts`): Per-agent memory & knowledge graph.
  - `skills.ts` (`src/main/skills.ts`): Local skills discovery (including `CANONICAL_FAES_SKILLS` 29 skills + 17 Munder Difflin skills = 46 bundled skills) and catalog loading.
  - `faesHelpers.ts` (`src/main/faesHelpers.ts`): FAES Secret Guard (`PreToolUse` hook) and Verification Ledger (`verifyFaesLedger`, opt-in via `faesVerificationLedger === true`, default `false`).
  - `git.ts` (`src/main/git.ts`): `gitIsRepo`, `gitBranch`, `gitStatus`, `gitLog`, `gitBranches`, `gitAheadBehind`, `gitDiff`, worktrees.
- **Preload Bridge** (`src/preload/index.ts`): Exposes `window.cth` via `contextBridge` with `validateIpcSender` and `PathAuthorizer` in main. **Must remain strictly intact.**

---

## 5. Current Swarm Office Architecture (`src/renderer/src/scene/office/`)

- **Renderer**: `OfficeFloor.tsx` (2002 lines) manages a PixiJS v8 `Application` (`pixi.js/unsafe-eval`), `TiledMapRenderer` (`office.tmj` 32×32 tiles), `Camera` (pan/zoom/fitRect), `Character` + `CharacterSprite` + `ThoughtBubble` + `ToolBubble`, `DeskScreen`, `MessageEnvelope`, `SeasonDecor`, and `glRecovery.ts` / `floorPause.ts`.
- **Behavior**: Agents claim desks (`primarySeatNames`), walk via BFS (`pathfinding.ts`), show tool/thought bubbles from real `useHive` hook events, send `MessageEnvelope` animations on real `hive:message` events, and take idle café breaks/errands when idle.
- **Limitation**: No distinct visual team-zone overlays (Development, Testing, Security, Research, Review), no interactive HUD/toolbar for zone filtering, reduced-motion toggle, live activity stream, or team room breakdown directly integrated into a unified Swarm Office workspace.

---

## 6. Design Inconsistencies & UI Limitations

1. **No Unified Engineering Command Center Shell**: The app opens straight into the floor + right sidebar; there is no collapsible left navigation rail, no dedicated Dashboard home view, no global `Ctrl+K` Command Palette, no unified Notification Center, and no bottom Status Bar.
2. **Legacy Aesthetic**: Current dark mode (`#17171B` / `#DEDBD6`) and `PixelPanel` sharp-cornered boxes with `Press Start 2P` headers feel like a retro game rather than a modern commercial AI engineering platform.
3. **Discoverability**: Skills, Git, Logs, Security (Secret Guard), Verification Ledger, Triggers/Workflows, and Projects are buried inside tabs of `CommandCenterPanel`, `AgentDetailPanel`, or `SettingsModal` rather than first-class navigation destinations.
4. **Swarm Office Isolation**: `OfficeFloor` has no zone labels/overlays, no team-room grouping view, and no integrated task/communication/activity monitoring pane alongside it.

---

## 7. Proposed Component Structure

All new UI components will layer cleanly **on top of** existing `useStore`, `useTaskLedger`, `useHive`, `window.cth`, and `OfficeFloor` without duplicating any backend manager or store:

- **Design Tokens (`src/renderer/src/design/tokens.css`, `tokens.ts`, `global.css`)**: Update dark theme palette to FlerkenStudio Engineering Command Center tokens (`#0B0D18` main ground, `#111426` sidebar, `#171B2B` panel, `#20253A` elevated, `#9B5CFF` primary purple, `#438CFF` secondary blue, `#35D99A` success, `#F4B860` warning, `#FF647C` error, `#F4F5FF` main text, `#A5ABC1` secondary text) while preserving `--cth-*` CSS variable names for backward compatibility across all 100+ existing components!
- **App Shell (`src/renderer/src/components/shell/`)**:
  - `AppShell.tsx` (outer frame, keyboard shortcut `Ctrl+K` listener, active route state)
  - `Sidebar.tsx` (collapsible left navigation with all 12 destinations + tooltips when collapsed)
  - `Header.tsx` (FlerkenStudio FAES branding, version badge, `Ctrl+K` trigger, Notifications bell, quick Swarm Office button, theme/settings/focus controls)
  - `StatusBar.tsx` (live bottom bar: FAES version, skills count, Swarm Office status, active agents, running tasks, system health)
  - `CommandPalette.tsx` (`Ctrl+K` modal: modules, agents, projects, skills, workflows, actions)
  - `NotificationCenter.tsx` (slide-over/popover driven by real store `feed`, `degraded`, `faesGuardEvents`, `exit` errors, and `blocked` agents)
  - `NavIcons.tsx` (clean Lucide-style SVG icons without adding npm dependencies)
- **Reusable UI Primitives (`src/renderer/src/components/ui/`)**:
  - `DashboardCard.tsx`, `MetricCard.tsx`, `QuickAction.tsx`, `ActivityTimeline.tsx`, `EmptyState.tsx`, `LoadingState.tsx`, `ErrorState.tsx`
- **Views (`src/renderer/src/components/views/`)**:
  - `DashboardView.tsx` (metrics, live Swarm Office preview/jump, Recent Activity, Quick Actions, Projects/Tasks/Skills summary)
  - `SwarmOfficeView.tsx` (hosts the existing `OfficeFloor` + Zone overlay/filter, Team Rooms tab, Live Activity tab, Task Monitoring tab, Agent Communication tab, and right-hand `AgentDetailPanel` / `CommandCenterPanel`)
  - `AgentsView.tsx` (configured/available/executing/offline agents, role, skills, project, history, supported controls)
  - `ProjectsView.tsx` (project workspace overview, git branch/status, tasks, agents, quick open IDE/Terminal/Git)
  - `SkillsView.tsx` (wraps/enhances `SkillsTab` in the new Command Center frame, preserving all 46 skills)
  - `WorkflowsView.tsx` (hosts `TriggersTab` + `TriggerHistoryTab` + `TasksKanban` workflow view)
  - `TerminalView.tsx` (multi-tab terminal host using `acquireTerminal` + `PtyTerminalView` for live PTY agents)
  - `GitView.tsx` (hosts `GitTab` across selected project/agent CWD)
  - `SecurityView.tsx` (FAES Secret Guard status, real `faesGuardEvents` findings, remediation guidance, security boundaries)
  - `LedgerView.tsx` (FAES Verification Ledger opt-in status, repo verification runner via `window.cth.verifyFaesLedger`, evidence display)
  - `LogsView.tsx` (searchable, filterable real-time feed/event/agent logs from store & `window.cth`)
  - `SettingsView.tsx` (hosts `SettingsModal` content inline or opens `SettingsModal`)

---

## 8. Implementation Risks & Untouched Contracts

- **Risk 1: PixiJS WebGL Context Eviction**: `OfficeFloor.tsx` owns the single WebGL context. Unmounting/remounting `OfficeFloor` repeatedly on route switches could trigger WebGL context churn. **Mitigation**: Keep `OfficeFloor` mounted or use `floorPause` when navigating away, or mount `OfficeFloor` cleanly in `SwarmOfficeView` with `glRecovery.ts` intact.
- **Risk 2: Dual `PtyTerminalView` on Same PTY**: Two mounted xterms for one `ptyId` corrupt cols/rows. **Mitigation**: Only render `PtyTerminalView` in one active place at a time (e.g., `FullscreenTerminal` > `TerminalView` > `AgentDetailPanel`).
- **Risk 3: Internal Compatibility Contracts**: Must NOT alter `appId` (`in.munderdiffl.app`), `package.json` `name` (`munder-difflin`), `munderdiffl://` protocol, `~/.codex/*/munder-difflin`, `window.cth` bridge, `src/main/*` security checks, or `CANONICAL_FAES_SKILLS`.
- **Files that must remain untouched**: `package.json` identity fields, `electron-builder.yml` appId, `src/preload/index.ts`, `src/main/openExternal.ts`, `src/main/pathAuth.ts`, `src/main/faesHelpers.ts`, `src/main/skills.ts`, `src/core/hookServer.ts`, `src/main/hive.ts`, `src/main/pty.ts`.
