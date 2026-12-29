import { useStore } from '@/store/store';
import { useTaskLedger } from '@/store/taskLedger';
import type { NavRoute } from './navConfig';

export interface StatusBarProps {
  skillsCount: number | null;
  onNavigate: (route: NavRoute) => void;
}

export function StatusBar({ skillsCount, onNavigate }: StatusBarProps) {
  const agents = useStore((s) => s.agents);
  const godStatus = useStore((s) => s.godStatus);
  const { tasks } = useTaskLedger(5000);
  const taskList = tasks ?? [];

  const liveAgents = agents.filter((a) => Boolean(a.ptyId));
  const activeAgents = liveAgents.filter(
    (a) => a.status === 'working' || a.status === 'thinking' || a.status === 'compacting'
  );
  const blockedAgents = agents.filter((a) => a.status === 'blocked' || a.status === 'looping');
  const runningTasks = taskList.filter((t) => t.status === 'doing');
  const appVersion = typeof window.cth?.version === 'string' ? window.cth.version : '4.1';

  const healthLabel = blockedAgents.length > 0
    ? `${blockedAgents.length} attention needed`
    : godStatus === 'booting'
      ? 'Booting orchestrator'
      : 'Healthy';

  const healthColor = blockedAgents.length > 0
    ? 'var(--faes-warning)'
    : godStatus === 'booting'
      ? 'var(--faes-blue)'
      : 'var(--faes-success)';

  const swarmStatus = liveAgents.length > 0
    ? `Swarm Active (${liveAgents.length} live)`
    : godStatus === 'booting'
      ? 'Swarm Booting'
      : 'Swarm Standby';

  return (
    <footer
      role="status"
      aria-label="Application status bar"
      style={{
        height: 26,
        minHeight: 26,
        background: 'var(--faes-sidebar)',
        borderTop: '1px solid var(--faes-border)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 14px',
        fontSize: 11,
        color: 'var(--faes-text-muted)',
        userSelect: 'none',
        gap: 16,
        overflow: 'hidden',
        whiteSpace: 'nowrap'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
        <span style={{ fontFamily: 'var(--cth-font-mono)', color: 'var(--faes-text)' }}>
          FAES v{appVersion}
        </span>
        <button
          type="button"
          onClick={() => onNavigate('swarm-office')}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            color: 'var(--faes-text-muted)',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 11
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: liveAgents.length > 0 ? 'var(--faes-success)' : 'var(--faes-text-muted)'
            }}
          />
          <span>{swarmStatus}</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('skills')}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            color: 'var(--faes-text-muted)',
            cursor: 'pointer',
            fontFamily: 'var(--cth-font-figures)',
            fontSize: 11
          }}
        >
          Skills: {skillsCount ?? '—'}
        </button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <button
          type="button"
          onClick={() => onNavigate('agents')}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            color: 'var(--faes-text-muted)',
            cursor: 'pointer',
            fontFamily: 'var(--cth-font-figures)',
            fontSize: 11
          }}
        >
          Active Agents: {activeAgents.length}/{agents.length}
        </button>
        <button
          type="button"
          onClick={() => onNavigate('workflows')}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            color: 'var(--faes-text-muted)',
            cursor: 'pointer',
            fontFamily: 'var(--cth-font-figures)',
            fontSize: 11
          }}
        >
          Running Tasks: {runningTasks.length}
        </button>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: healthColor, fontWeight: 500 }}>
          <span style={{ width: 7, height: 7, borderRadius: '50%', background: healthColor }} />
          <span>{healthLabel}</span>
        </span>
      </div>
    </footer>
  );
}
