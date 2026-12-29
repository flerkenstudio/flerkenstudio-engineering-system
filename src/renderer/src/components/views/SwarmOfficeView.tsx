import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useStore, selectedAgent, type Agent } from '@/store/store';
import { useTaskLedger } from '@/store/taskLedger';
import type { HarnessConfig } from '@/store/config';
import type { VoiceMessage } from '../../../../preload';
import { MemoryPanel } from '@/components/MemoryPanel';
import { MichaelBooting } from '@/components/MichaelBooting';
import { AgentStrip } from '@/components/AgentStrip';
import { SidebarSplitter } from '@/components/SidebarSplitter';
import { CommandCenterPanel } from '@/components/CommandCenterPanel';
import { AgentDetailPanel } from '@/components/AgentDetailPanel';
import { PixelPanel } from '@/components/PixelPanel';
import { PixelButton } from '@/components/PixelButton';
import { Icon } from '@/components/Icon';
import { NavIcon } from '../shell/NavIcons';
import { DashboardCard, EmptyState, ActivityTimeline } from '../ui/Primitives';

const OfficeFloor = lazy(async () => ({
  default: (await import('@/scene/office/OfficeFloor')).OfficeFloor
}));

type OfficeTab = 'floor' | 'teams' | 'tasks' | 'activity';

type TeamId = 'development' | 'testing' | 'security' | 'research' | 'review';

const TEAMS: ReadonlyArray<{ id: TeamId; label: string; color: string; keywords: RegExp }> = [
  { id: 'development', label: 'Development Team', color: 'var(--faes-purple)', keywords: /dev|build|impl|code|front|back|eng|architect|god|orchestrat/i },
  { id: 'testing', label: 'Testing Team', color: 'var(--faes-success)', keywords: /test|qa|e2e|spec|verify|check/i },
  { id: 'security', label: 'Security Team', color: 'var(--faes-error)', keywords: /sec|audit|guard|secret|vuln|auth/i },
  { id: 'research', label: 'Research Team', color: 'var(--faes-blue)', keywords: /research|explore|doc|onboard|analy/i },
  { id: 'review', label: 'Review Team', color: 'var(--faes-warning)', keywords: /review|pr|lint|design|unslop|ponytail/i }
];

function assignAgentTeam(agent: Agent): TeamId {
  const hay = `${agent.name} ${agent.description} ${agent.goal ?? ''}`;
  for (const team of TEAMS) {
    if (team.keywords.test(hay)) return team.id;
  }
  return 'development';
}

export interface SwarmOfficeViewProps {
  config: HarnessConfig;
  bootingGodName: string;
  vpWidth: number;
  visible: boolean;
}

export function SwarmOfficeView({ config, bootingGodName, vpWidth, visible }: SwarmOfficeViewProps) {
  const [tab, setTab] = useState<OfficeTab>('floor');
  const [showZones, setShowZones] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const splitRef = useRef<HTMLDivElement | null>(null);
  const [splitWidth, setSplitWidth] = useState<number>(vpWidth);
  const [reducedMotion, setReducedMotion] = useState(() => {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const el = splitRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      if (w > 0) setSplitWidth(w);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [visible]);

  const [taskSearch, setTaskSearch] = useState('');
  const [taskStatusFilter, setTaskStatusFilter] = useState<string>('all');
  const [messages, setMessages] = useState<VoiceMessage[] | null>(null);
  const [messagesUnavailable, setMessagesUnavailable] = useState(false);

  const agent = useStore(selectedAgent);
  const agents = useStore((s) => s.agents);
  const feeds = useStore((s) => s.feeds);
  const godStatus = useStore((s) => s.godStatus);
  const setAddAgentOpen = useStore((s) => s.setAddAgentOpen);
  const selectAgent = useStore((s) => s.select);
  const openTaskDetail = useStore((s) => s.openTaskDetail);
  const sidebarWidth = useStore((s) => s.sidebarWidth);
  const setSidebarWidth = useStore((s) => s.setSidebarWidth);

  const { tasks } = useTaskLedger(5000);
  const taskList = tasks ?? [];

  useEffect(() => {
    if (!visible || tab !== 'activity') return;
    let alive = true;
    const fetchMsgs = async () => {
      try {
        if (!window.cth.hiveMessages) {
          if (alive) setMessagesUnavailable(true);
          return;
        }
        const res = await window.cth.hiveMessages({ limit: 40 });
        if (alive) {
          setMessages(Array.isArray(res) ? res : []);
          setMessagesUnavailable(false);
        }
      } catch {
        if (alive) setMessagesUnavailable(true);
      }
    };
    void fetchMsgs();
    return () => { alive = false; };
  }, [visible, tab]);

  const filteredTasks = useMemo(() => {
    const q = taskSearch.trim().toLowerCase();
    return taskList.filter((t) => {
      if (taskStatusFilter !== 'all' && t.status !== taskStatusFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        (t.assignee ?? '').toLowerCase().includes(q) ||
        (t.description ?? '').toLowerCase().includes(q)
      );
    });
  }, [taskList, taskSearch, taskStatusFilter]);

  const liveActivityEvents = useMemo(() => {
    const out: Array<{ id: string; title: string; detail: string; ts: number; tone: 'info' }> = [];
    for (const [agentId, lines] of Object.entries(feeds)) {
      const a = agents.find((x) => x.id === agentId);
      const recent = lines.slice(-6);
      recent.forEach((text, idx) => {
        out.push({
          id: `${agentId}:${lines.length - recent.length + idx}`,
          title: a?.name ?? agentId,
          detail: text,
          ts: a?.recentTextTs ?? Date.now() - (recent.length - idx) * 1000,
          tone: 'info'
        });
      });
    }
    return out.sort((a, b) => b.ts - a.ts).slice(0, 30);
  }, [feeds, agents]);

  return (
    <div
      style={{
        display: visible ? 'flex' : 'none',
        flexDirection: 'column',
        height: '100%',
        width: '100%',
        minHeight: 0
      }}
    >
      {/* Swarm Office Sub-Navigation HUD */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 16px',
          background: 'var(--faes-panel)',
          borderBottom: '1px solid var(--faes-border)',
          gap: 12,
          flexWrap: 'wrap'
        }}
      >
        <div role="tablist" aria-label="Swarm Office views" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {(
            [
              { id: 'floor', label: 'Virtual Office', icon: 'swarm' },
              { id: 'teams', label: 'Team Rooms', icon: 'users' },
              { id: 'tasks', label: `Task Monitor (${taskList.length})`, icon: 'workflows' },
              { id: 'activity', label: 'Live Activity & Comms', icon: 'activity' }
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  height: 30,
                  padding: '0 10px',
                  borderRadius: 'var(--faes-radius-sm)',
                  border: active ? '1px solid rgba(155, 92, 255, 0.5)' : '1px solid transparent',
                  background: active ? 'var(--faes-purple-soft)' : 'transparent',
                  color: active ? 'var(--faes-text)' : 'var(--faes-text-muted)',
                  fontSize: 12,
                  fontWeight: active ? 600 : 500,
                  cursor: 'pointer'
                }}
              >
                <NavIcon name={item.icon} size={14} color={active ? 'var(--faes-purple)' : 'currentColor'} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {tab === 'floor' && (
            <>
              <button
                type="button"
                aria-pressed={showZones}
                onClick={() => setShowZones((z) => !z)}
                style={{
                  height: 28,
                  padding: '0 10px',
                  borderRadius: 'var(--faes-radius-sm)',
                  border: '1px solid var(--faes-border)',
                  background: showZones ? 'var(--faes-blue-soft)' : 'var(--faes-elevated)',
                  color: 'var(--faes-text)',
                  fontSize: 11,
                  fontWeight: 500,
                  cursor: 'pointer'
                }}
              >
                {showZones ? 'Zones: ON' : 'Zones: OFF'}
              </button>
              <button
                type="button"
                aria-pressed={reducedMotion}
                onClick={() => setReducedMotion((r) => !r)}
                style={{
                  height: 28,
                  padding: '0 10px',
                  borderRadius: 'var(--faes-radius-sm)',
                  border: '1px solid var(--faes-border)',
                  background: reducedMotion ? 'var(--faes-purple-soft)' : 'var(--faes-elevated)',
                  color: 'var(--faes-text)',
                  fontSize: 11,
                  fontWeight: 500,
                  cursor: 'pointer'
                }}
              >
                {reducedMotion ? 'Reduced Motion: ON' : 'Motion: Full'}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setInspectorOpen((o) => !o)}
            aria-pressed={inspectorOpen}
            title={inspectorOpen ? 'Hide agent terminal & inspector panel' : 'Show agent terminal & inspector panel'}
            style={{
              height: 28,
              padding: '0 10px',
              borderRadius: 'var(--faes-radius-sm)',
              border: '1px solid var(--faes-border)',
              background: inspectorOpen ? 'var(--faes-purple-soft)' : 'var(--faes-elevated)',
              color: 'var(--faes-text)',
              fontSize: 11,
              fontWeight: 500,
              cursor: 'pointer'
            }}
          >
            {inspectorOpen ? 'Inspector: ON' : 'Inspector: OFF'}
          </button>
        </div>
      </div>

      {/* Main Split Area: Office/Rooms/Tasks/Activity + Right Detail Panel */}
      <div ref={splitRef} style={{ flex: 1, minHeight: 0, display: 'flex', padding: 12, gap: 0 }}>
        <div style={{ flex: 1, minHeight: 0, minWidth: 0, position: 'relative', display: 'flex', flexDirection: 'column' }}>
          {/* Keep OfficeFloor mounted inside the Swarm Office view so WebGL context is preserved */}
          <div
            data-tutorial-target="swarm-office"
            style={{
              flex: 1,
              minHeight: 0,
              minWidth: 0,
              position: 'relative',
              display: tab === 'floor' ? 'block' : 'none',
              borderRadius: 'var(--faes-radius-md)',
              overflow: 'hidden',
              border: '1px solid var(--faes-border)'
            }}
          >
            <Suspense fallback={<div style={{ width: '100%', height: '100%', background: 'var(--faes-bg)' }} />}>
              <OfficeFloor showZones={showZones} reducedMotion={reducedMotion} visible={visible && tab === 'floor'} />
            </Suspense>
            <MemoryPanel />
            {agents.length === 0 && godStatus === 'booting' && <MichaelBooting />}
            {agents.length === 0 && godStatus !== 'booting' && (
              <div
                style={{
                  position: 'absolute',
                  left: 16,
                  right: 16,
                  bottom: 14,
                  display: 'flex',
                  justifyContent: 'center',
                  pointerEvents: 'none'
                }}
              >
                <div
                  style={{
                    pointerEvents: 'auto',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    padding: '10px 16px',
                    borderRadius: 'var(--faes-radius-md)',
                    background: 'var(--faes-panel)',
                    border: '1px solid var(--faes-border-strong)',
                    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
                    maxWidth: 460
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--faes-text)' }}>
                      Empty Floor
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--faes-text-muted)', marginTop: 2 }}>
                      Spawn an agent to see live movement and output on the map.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAddAgentOpen(true)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      height: 32,
                      padding: '0 12px',
                      borderRadius: 'var(--faes-radius-sm)',
                      border: '1px solid rgba(155, 92, 255, 0.5)',
                      background: 'var(--faes-purple)',
                      color: '#FFFFFF',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      flexShrink: 0
                    }}
                  >
                    <Icon name="plus" /> Add Agent
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Team Rooms View */}
          {tab === 'teams' && (
            <div style={{ flex: 1, overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12, alignContent: 'start' }}>
              {TEAMS.map((team) => {
                const members = agents.filter((a) => assignAgentTeam(a) === team.id);
                const teamTasks = taskList.filter((t) =>
                  members.some((m) => m.id === t.assignee || m.name === t.assignee)
                );
                const activeCount = members.filter((m) => m.status === 'working' || m.status === 'thinking').length;
                const doneCount = teamTasks.filter((t) => t.status === 'done').length;

                return (
                  <DashboardCard
                    key={team.id}
                    title={team.label}
                    subtitle={`${members.length} member(s) • ${activeCount} active • ${doneCount} done`}
                    action={
                      <span style={{ width: 10, height: 10, borderRadius: '50%', background: team.color, display: 'inline-block' }} />
                    }
                  >
                    {members.length === 0 ? (
                      <div style={{ fontSize: 12, color: 'var(--faes-text-muted)' }}>
                        No agents currently assigned to {team.label}.
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {members.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => selectAgent(m.id)}
                            className="faes-card-elevated faes-nav-item"
                            style={{
                              padding: '8px 10px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 8,
                              width: '100%',
                              textAlign: 'left',
                              cursor: 'pointer'
                            }}
                          >
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--faes-text)' }}>{m.name}</div>
                              <div style={{ fontSize: 11, color: 'var(--faes-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {m.action || m.description || 'Idle'}
                              </div>
                            </div>
                            <span style={{ fontFamily: 'var(--cth-font-mono)', fontSize: 11, color: team.color }}>
                              {m.status}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </DashboardCard>
                );
              })}
            </div>
          )}

          {/* Task Monitoring View */}
          {tab === 'tasks' && (
            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <input
                  type="text"
                  value={taskSearch}
                  onChange={(e) => setTaskSearch(e.target.value)}
                  placeholder="Search tasks by title, assignee, or description…"
                  style={{
                    flex: 1,
                    minWidth: 220,
                    height: 34,
                    padding: '0 12px',
                    borderRadius: 'var(--faes-radius-sm)',
                    border: '1px solid var(--faes-border)',
                    background: 'var(--faes-panel)',
                    color: 'var(--faes-text)',
                    fontSize: 13
                  }}
                />
                <select
                  aria-label="Filter task status"
                  value={taskStatusFilter}
                  onChange={(e) => setTaskStatusFilter(e.target.value)}
                  style={{
                    height: 34,
                    padding: '0 10px',
                    borderRadius: 'var(--faes-radius-sm)',
                    border: '1px solid var(--faes-border)',
                    background: 'var(--faes-panel)',
                    color: 'var(--faes-text)',
                    fontSize: 12
                  }}
                >
                  <option value="all">All Statuses</option>
                  <option value="todo">Pending</option>
                  <option value="doing">Running</option>
                  <option value="done">Completed</option>
                  <option value="blocked">Blocked</option>
                  <option value="failed">Failed</option>
                </select>
              </div>

              {filteredTasks.length === 0 ? (
                <DashboardCard>
                  <EmptyState icon="workflows" title="No matching tasks" description="Tasks from the hive task ledger will appear here." />
                </DashboardCard>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {filteredTasks.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => openTaskDetail(t.id)}
                      className="faes-card faes-nav-item"
                      style={{
                        padding: '12px 14px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        textAlign: 'left',
                        cursor: 'pointer',
                        width: '100%'
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--faes-text)' }}>{t.title}</div>
                        <div style={{ fontSize: 12, color: 'var(--faes-text-muted)', marginTop: 2 }}>
                          Assignee: {t.assignee ?? 'Unassigned'}
                        </div>
                      </div>
                      <span
                        style={{
                          fontFamily: 'var(--cth-font-mono)',
                          fontSize: 11,
                          padding: '3px 8px',
                          borderRadius: 999,
                          background: 'var(--faes-elevated)',
                          color: t.status === 'done' ? 'var(--faes-success)' : t.status === 'blocked' ? 'var(--faes-error)' : 'var(--faes-blue)',
                          textTransform: 'uppercase'
                        }}
                      >
                        {t.status}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Live Activity & Agent Communication View */}
          {tab === 'activity' && (
            <div style={{ flex: 1, overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 14, alignContent: 'start' }}>
              <DashboardCard title="Live Agent Activity" subtitle="Real-time execution stream">
                <ActivityTimeline events={liveActivityEvents} emptyMessage="No agent activity events recorded yet." />
              </DashboardCard>

              <DashboardCard title="Agent Communication & Handoffs" subtitle="Inter-agent messages from HiveManager">
                {messagesUnavailable ? (
                  <EmptyState
                    icon="message"
                    title="Communication stream unavailable"
                    description="The current session does not expose inter-agent message history."
                  />
                ) : messages === null ? (
                  <div style={{ fontSize: 12, color: 'var(--faes-text-muted)' }}>Loading hive messages…</div>
                ) : messages.length === 0 ? (
                  <EmptyState
                    icon="message"
                    title="No agent-to-agent messages yet"
                    description="Task handoffs and messages between agents will appear here as they occur."
                  />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {messages.slice(0, 20).map((m) => (
                      <div
                        key={m.id}
                        style={{
                          padding: '10px 12px',
                          borderRadius: 'var(--faes-radius-sm)',
                          background: 'var(--faes-elevated)',
                          border: '1px solid var(--faes-border)'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--faes-purple)', fontWeight: 600 }}>
                          <span>{m.from} → {m.to} ({m.act})</span>
                          <span style={{ fontFamily: 'var(--cth-font-mono)', color: 'var(--faes-text-muted)' }}>
                            {new Date(m.created_at).toLocaleTimeString()}
                          </span>
                        </div>
                        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--faes-text)', marginTop: 4 }}>{m.subject}</div>
                        <div style={{ fontSize: 12, color: 'var(--faes-text-muted)', marginTop: 2 }}>{m.body}</div>
                      </div>
                    ))}
                  </div>
                )}
              </DashboardCard>
            </div>
          )}
        </div>

        {inspectorOpen && (
          <>
            <SidebarSplitter width={sidebarWidth} onChange={setSidebarWidth} viewportWidth={splitWidth} />

            <div
              data-tutorial-target="sidebar-panel"
              style={{
                width: Math.min(sidebarWidth, Math.max(320, splitWidth - 360)),
                flexShrink: 0,
                minHeight: 0,
                minWidth: 0,
                display: 'flex',
                flexDirection: 'column'
              }}
            >
          {agent ? (
            agent.isGod ? <CommandCenterPanel agent={agent} /> : <AgentDetailPanel agent={agent} />
          ) : godStatus === 'booting' ? (
            <PixelPanel
              variant="default"
              noPadding
              style={{
                padding: 16,
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                gap: 12
              }}
            >
              <div style={{ fontFamily: 'var(--cth-font-display)', fontSize: 10, lineHeight: '14px', color: 'var(--cth-ink-500)' }}>
                WAKING THE FLOOR
              </div>
              <p style={{ margin: 0, fontSize: 13, textAlign: 'center', color: 'var(--cth-ink-700)' }}>
                {bootingGodName} is clocking in.<br />
                The terminal will land here once seated.
              </p>
            </PixelPanel>
          ) : (
            <PixelPanel
              variant="default"
              noPadding
              style={{
                padding: 16,
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                gap: 12
              }}
            >
              <div style={{ fontFamily: 'var(--cth-font-display)', fontSize: 10, lineHeight: '14px', color: 'var(--cth-ink-500)' }}>
                NO AGENT SELECTED
              </div>
              <p style={{ margin: 0, fontSize: 13, textAlign: 'center', color: 'var(--cth-ink-700)' }}>
                Spawn or click an agent to inspect its terminal, logs, and controls.
              </p>
                <PixelButton variant="secondary" size="md" onClick={() => setAddAgentOpen(true)}>
                  <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                    <Icon name="plus" /> add agent
                  </span>
                </PixelButton>
              </PixelPanel>
            )}
          </div>
          </>
        )}
      </div>

      {tab === 'floor' && <AgentStrip config={config} />}
    </div>
  );
}
