import { useMemo } from 'react';
import { useStore } from '@/store/store';
import { NavIcon } from './NavIcons';
import type { NavRoute } from './navConfig';

export interface AppNotification {
  id: string;
  category: 'Agent' | 'Security' | 'Approval' | 'System';
  title: string;
  detail: string;
  ts: number;
  tone: 'info' | 'success' | 'warning' | 'error';
  route: NavRoute;
}

export function useAppNotifications(dismissedIds: Set<string>, readIds: Set<string>) {
  const agents = useStore((s) => s.agents);
  const feeds = useStore((s) => s.feeds);

  const notifications = useMemo<AppNotification[]>(() => {
    const list: AppNotification[] = [];

    for (const agent of agents) {
      if (agent.status === 'blocked') {
        list.push({
          id: `approval:${agent.id}:${agent.blockReason?.summary ?? 'blocked'}`,
          category: 'Approval',
          title: `${agent.name} needs approval`,
          detail: agent.blockReason?.summary ?? 'Waiting on human decision',
          ts: agent.recentTextTs ?? Date.now(),
          tone: 'warning',
          route: 'swarm-office'
        });
      }
      if (agent.exit && agent.exit.verdict === 'crashed') {
        list.push({
          id: `exit:${agent.id}:${agent.exit.at}`,
          category: 'Agent',
          title: `${agent.name} exited (${agent.exit.exitCode ?? agent.exit.signal ?? 'crashed'})`,
          detail: 'Open agent logs or restart session.',
          ts: agent.exit.at,
          tone: 'error',
          route: 'agents'
        });
      }
      for (const ev of agent.faesGuardEvents ?? []) {
        list.push({
          id: `sec:${agent.id}:${ev.timestamp}:${ev.operation}`,
          category: 'Security',
          title: `FAES Secret Guard blocked ${ev.operation}`,
          detail: `${agent.name}: ${ev.reason}`,
          ts: ev.timestamp,
          tone: 'error',
          route: 'security'
        });
      }
    }

    for (const [agentId, lines] of Object.entries(feeds)) {
      const a = agents.find((x) => x.id === agentId);
      const recent = lines.slice(-3);
      recent.forEach((text, idx) => {
        list.push({
          id: `feed:${agentId}:${lines.length - recent.length + idx}`,
          category: 'Agent',
          title: `${a?.name ?? agentId}`,
          detail: text,
          ts: a?.recentTextTs ?? Date.now() - (recent.length - idx) * 1000,
          tone: 'info',
          route: 'logs'
        });
      });
    }

    return list
      .filter((n) => !dismissedIds.has(n.id))
      .sort((a, b) => b.ts - a.ts);
  }, [agents, feeds, dismissedIds]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !readIds.has(n.id)).length,
    [notifications, readIds]
  );

  return { notifications, unreadCount };
}

export function NotificationCenter({
  open,
  onClose,
  notifications,
  readIds,
  onMarkRead,
  onMarkAllRead,
  onDismiss,
  onClearAll,
  onNavigate
}: {
  open: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  readIds: Set<string>;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onDismiss: (id: string) => void;
  onClearAll: () => void;
  onNavigate: (route: NavRoute) => void;
}) {
  if (!open) return null;

  const toneColor: Record<AppNotification['tone'], string> = {
    info: 'var(--faes-blue)',
    success: 'var(--faes-success)',
    warning: 'var(--faes-warning)',
    error: 'var(--faes-error)'
  };

  return (
    <aside
      role="dialog"
      aria-label="Notifications Center"
      style={{
        position: 'fixed',
        top: 52,
        right: 16,
        width: 'min(400px, calc(100vw - 32px))',
        maxHeight: 'calc(100vh - 96px)',
        zIndex: 1100,
        background: 'var(--faes-panel)',
        border: '1px solid var(--faes-border-strong)',
        borderRadius: 'var(--faes-radius-lg)',
        boxShadow: '0 20px 48px rgba(0, 0, 0, 0.55)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 16px',
          borderBottom: '1px solid var(--faes-border)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <NavIcon name="bell" size={16} color="var(--faes-purple)" />
          <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--faes-text)' }}>Notifications</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {notifications.length > 0 && (
            <>
              <button
                type="button"
                onClick={onMarkAllRead}
                style={{ background: 'none', border: 'none', color: 'var(--faes-blue)', fontSize: 11, cursor: 'pointer' }}
              >
                Mark all read
              </button>
              <button
                type="button"
                onClick={onClearAll}
                style={{ background: 'none', border: 'none', color: 'var(--faes-text-muted)', fontSize: 11, cursor: 'pointer' }}
              >
                Clear
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            style={{ background: 'none', border: 'none', color: 'var(--faes-text-muted)', cursor: 'pointer', padding: 2 }}
          >
            <NavIcon name="x" size={15} />
          </button>
        </div>
      </div>

      <div style={{ overflowY: 'auto', padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {notifications.length === 0 ? (
          <div style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--faes-text-muted)', fontSize: 13 }}>
            All caught up. Real-time agent, security, and system events will appear here.
          </div>
        ) : (
          notifications.map((n) => {
            const unread = !readIds.has(n.id);
            return (
              <div
                key={n.id}
                style={{
                  padding: '10px 12px',
                  borderRadius: 'var(--faes-radius-sm)',
                  background: unread ? 'var(--faes-elevated)' : 'var(--faes-bg)',
                  border: unread ? '1px solid rgba(155, 92, 255, 0.35)' : '1px solid var(--faes-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 600, color: toneColor[n.tone] }}>
                    <span style={{ width: 6, height: 6, borderRadius: '50%', background: toneColor[n.tone] }} />
                    {n.category}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontFamily: 'var(--cth-font-mono)', fontSize: 10, color: 'var(--faes-text-muted)' }}>
                      {new Date(n.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDismiss(n.id)}
                      aria-label="Dismiss notification"
                      style={{ background: 'none', border: 'none', color: 'var(--faes-text-muted)', cursor: 'pointer', padding: 0 }}
                    >
                      <NavIcon name="x" size={12} />
                    </button>
                  </div>
                </div>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--faes-text)' }}>{n.title}</div>
                <div style={{ fontSize: 12, color: 'var(--faes-text-muted)', wordBreak: 'break-word' }}>{n.detail}</div>
                <div style={{ display: 'flex', gap: 10, marginTop: 2 }}>
                  <button
                    type="button"
                    onClick={() => {
                      onMarkRead(n.id);
                      onClose();
                      onNavigate(n.route);
                    }}
                    style={{ background: 'none', border: 'none', padding: 0, color: 'var(--faes-purple)', fontSize: 11, fontWeight: 600, cursor: 'pointer' }}
                  >
                    Open {n.route} →
                  </button>
                  {unread && (
                    <button
                      type="button"
                      onClick={() => onMarkRead(n.id)}
                      style={{ background: 'none', border: 'none', padding: 0, color: 'var(--faes-text-muted)', fontSize: 11, cursor: 'pointer' }}
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
