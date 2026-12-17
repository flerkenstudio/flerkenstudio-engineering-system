import { useEffect, useState } from 'react';
import { useStore } from '@/store/store';
import type { HarnessConfig } from '@/store/config';
import type { LocalSkill } from '../../../../preload';
import type { Section as SettingsSection } from '@/components/SettingsModal';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { StatusBar } from './StatusBar';
import { CommandPalette } from './CommandPalette';
import { NotificationCenter, useAppNotifications } from './NotificationCenter';
import type { NavRoute } from './navConfig';
import { DashboardView } from '../views/DashboardView';
import { SwarmOfficeView } from '../views/SwarmOfficeView';
import { AgentsView } from '../views/AgentsView';
import { ProjectsView } from '../views/ProjectsView';
import {
  GitView,
  LedgerView,
  LogsView,
  SecurityView,
  SettingsView,
  SkillsView,
  TerminalView,
  WorkflowsView
} from '../views/ModuleViews';

export interface AppShellProps {
  config: HarnessConfig;
  bootingGodName: string;
  vpWidth: number;
  appTheme: 'light' | 'dark';
  onToggleTheme: () => void;
  onReplayTutorial: () => void;
  fullscreenActive: boolean;
  onToggleFocusMode: () => void;
  onOpenNewFloor: () => void;
  onOpenSettings: (section?: SettingsSection) => void;
}

export function AppShell({
  config,
  bootingGodName,
  vpWidth,
  appTheme,
  onToggleTheme,
  onReplayTutorial,
  fullscreenActive,
  onToggleFocusMode,
  onOpenNewFloor,
  onOpenSettings
}: AppShellProps) {
  const [activeRoute, setActiveRoute] = useState<NavRoute>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => window.innerWidth < 1024);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set());
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => new Set());
  const [skills, setSkills] = useState<LocalSkill[]>([]);

  const agents = useStore((s) => s.agents);
  const blockedCount = agents.filter((a) => a.status === 'blocked' || a.status === 'looping').length;

  const { notifications, unreadCount } = useAppNotifications(dismissedIds, readIds);

  // Load installed skills count once for Dashboard, StatusBar, and Command Palette
  useEffect(() => {
    let alive = true;
    window.cth.skillsLocal?.()
      .then((list) => { if (alive && Array.isArray(list)) setSkills(list); })
      .catch(() => { /* keep empty */ });
    return () => { alive = false; };
  }, []);

  // Global Ctrl+K / Cmd+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Auto-collapse sidebar on narrow viewports
  useEffect(() => {
    if (vpWidth < 960) setSidebarCollapsed(true);
  }, [vpWidth]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, width: '100%' }}>
      <Header
        activeRoute={activeRoute}
        onNavigate={setActiveRoute}
        onOpenCommandPalette={() => setPaletteOpen(true)}
        onToggleNotifications={() => setNotificationsOpen((o) => !o)}
        unreadNotifications={unreadCount}
        appTheme={appTheme}
        onToggleTheme={onToggleTheme}
        onReplayTutorial={onReplayTutorial}
        fullscreenActive={fullscreenActive}
        onToggleFocusMode={onToggleFocusMode}
        autoMode={Boolean(config.autoMode)}
      />

      <div style={{ flex: 1, minHeight: 0, display: 'flex', overflow: 'hidden' }}>
        <Sidebar
          activeRoute={activeRoute}
          onNavigate={setActiveRoute}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          badges={{
            agents: agents.length || undefined,
            security: blockedCount || undefined,
            skills: skills.length || undefined
          }}
        />

        <main style={{ flex: 1, minWidth: 0, minHeight: 0, background: 'var(--faes-bg)', overflow: 'hidden', position: 'relative' }}>
          {/* Keep SwarmOfficeView mounted so PixiJS WebGL context stays warm */}
          <SwarmOfficeView
            config={config}
            bootingGodName={bootingGodName}
            vpWidth={vpWidth}
            visible={activeRoute === 'swarm-office'}
          />

          {activeRoute === 'dashboard' && (
            <DashboardView
              skills={skills}
              onNavigate={setActiveRoute}
              onOpenNewFloor={onOpenNewFloor}
            />
          )}
          {activeRoute === 'agents' && <AgentsView config={config} onNavigate={setActiveRoute} />}
          {activeRoute === 'projects' && <ProjectsView onNavigate={setActiveRoute} onOpenNewFloor={onOpenNewFloor} />}
          {activeRoute === 'skills' && <SkillsView />}
          {activeRoute === 'workflows' && <WorkflowsView />}
          {activeRoute === 'terminal' && <TerminalView />}
          {activeRoute === 'git' && <GitView />}
          {activeRoute === 'security' && <SecurityView config={config} />}
          {activeRoute === 'ledger' && <LedgerView config={config} />}
          {activeRoute === 'logs' && <LogsView />}
          {activeRoute === 'settings' && <SettingsView onOpenSection={onOpenSettings} />}
        </main>
      </div>

      <StatusBar skillsCount={skills.length} onNavigate={setActiveRoute} />

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={setActiveRoute}
        skills={skills}
      />

      <NotificationCenter
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        notifications={notifications}
        readIds={readIds}
        onMarkRead={(id) => setReadIds((prev) => new Set(prev).add(id))}
        onMarkAllRead={() => setReadIds(new Set(notifications.map((n) => n.id)))}
        onDismiss={(id) => setDismissedIds((prev) => new Set(prev).add(id))}
        onClearAll={() => setDismissedIds((prev) => {
          const next = new Set(prev);
          for (const n of notifications) next.add(n.id);
          return next;
        })}
        onNavigate={setActiveRoute}
      />
    </div>
  );
}
