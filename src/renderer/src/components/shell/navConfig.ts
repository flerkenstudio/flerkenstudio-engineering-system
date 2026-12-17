import type { NavIconName } from './NavIcons';

export type NavRoute =
  | 'dashboard'
  | 'swarm-office'
  | 'agents'
  | 'projects'
  | 'skills'
  | 'workflows'
  | 'terminal'
  | 'git'
  | 'security'
  | 'ledger'
  | 'logs'
  | 'settings';

export interface NavItemDef {
  id: NavRoute;
  label: string;
  icon: NavIconName;
  description: string;
  section: 'core' | 'engineering' | 'system';
}

export const NAV_ITEMS: readonly NavItemDef[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', description: 'Engineering Command Center overview', section: 'core' },
  { id: 'swarm-office', label: 'Swarm Office', icon: 'swarm', description: 'Interactive PixiJS virtual office & team rooms', section: 'core' },
  { id: 'agents', label: 'Agents', icon: 'agents', description: 'Configured, active, and offline agent roster', section: 'core' },
  { id: 'projects', label: 'Projects', icon: 'projects', description: 'Repositories, worktrees, tasks, and IDE', section: 'core' },
  { id: 'skills', label: 'Skills', icon: 'skills', description: '46 bundled FAES & Munder Difflin skills + catalog', section: 'engineering' },
  { id: 'workflows', label: 'Workflows', icon: 'workflows', description: 'Triggers, schedules, and task pipelines', section: 'engineering' },
  { id: 'terminal', label: 'Terminal', icon: 'terminal', description: 'Live agent PTY terminal sessions', section: 'engineering' },
  { id: 'git', label: 'Git', icon: 'git', description: 'Branch status, diffs, and commit graph', section: 'engineering' },
  { id: 'security', label: 'Security', icon: 'security', description: 'FAES Secret Guard & boundary posture', section: 'system' },
  { id: 'ledger', label: 'Verification Ledger', icon: 'ledger', description: 'Opt-in FAES verification ledger & evidence', section: 'system' },
  { id: 'logs', label: 'Logs', icon: 'logs', description: 'Structured live event & execution logs', section: 'system' },
  { id: 'settings', label: 'Settings', icon: 'settings', description: 'Preferences, engines, MCP, and integrations', section: 'system' }
];
