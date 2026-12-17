import { useMemo, useState } from 'react';
import { useStore, type Agent } from '@/store/store';
import type { HarnessConfig } from '@/store/config';
import type { NavRoute } from '../shell/navConfig';
import { DashboardCard, EmptyState } from '../ui/Primitives';
import { NavIcon } from '../shell/NavIcons';

export interface AgentsViewProps {
  config: HarnessConfig;
  onNavigate: (route: NavRoute) => void;
}

type AgentFilter = 'all' | 'executing' | 'configured' | 'offline';

export function AgentsView({ config, onNavigate }: AgentsViewProps) {
  const agents = useStore((s) => s.agents);
  const archivedAgents = useStore((s) => s.archivedAgents);
  const restorableAgents = useStore((s) => s.restorableAgents);
  const selectAgent = useStore((s) => s.select);
  const setAddAgentOpen = useStore((s) => s.setAddAgentOpen);
  const [filter, setFilter] = useState<AgentFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(agents[0]?.id ?? null);

  const combined = useMemo(() => {
    const live = agents.map((a) => ({ agent: a, kind: a.ptyId ? 'executing' : 'configured' as const }));
    const off = [...restorableAgents, ...archivedAgents].map((a) => ({ agent: a, kind: 'offline' as const }));
    const all = [...live, ...off];
    if (filter === 'all') return all;
    return all.filter((item) => item.kind === filter);
  }, [agents, archivedAgents, restorableAgents, filter]);

  const activeEntry = combined.find((c) => c.agent.id === selectedId) ?? combined[0] ?? null;
  const activeAgent: Agent | null = activeEntry?.agent ?? null;
  const disabledSkills = activeAgent ? (config.agentSkillsOff?.[activeAgent.id] ?? []) : [];

  return (
    <div style={{ padding: 20, height: '100%', display: 'flex', flexDirection: 'column', gap: 16, overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--faes-text)' }}>Agent Management Center</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--faes-text-muted)' }}>
            Inspect configured, executing, and offline agents using the unified HiveManager &amp; PTY architecture.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAddAgentOpen(true)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            height: 36,
            padding: '0 14px',
            borderRadius: 'var(--faes-radius-sm)',
            border: 'none',
            background: 'var(--faes-purple)',
            color: '#FFFFFF',
            fontSize: 13,
            fontWeight: 600,
            cursor: 'pointer'
          }}
        >
          <NavIcon name="plus" size={15} color="#FFFFFF" />
          <span>Add Agent</span>
        </button>
      </div>

      {/* Filter Pills */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {(
          [
            { id: 'all', label: `All (${agents.length + archivedAgents.length + restorableAgents.length})` },
            { id: 'executing', label: `Executing (${agents.filter((a) => Boolean(a.ptyId)).length})` },
            { id: 'configured', label: `Configured (${agents.filter((a) => !a.ptyId).length})` },
            { id: 'offline', label: `Offline / Archived (${archivedAgents.length + restorableAgents.length})` }
          ] as const
        ).map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              style={{
                height: 30,
                padding: '0 12px',
                borderRadius: 999,
                border: active ? '1px solid rgba(155, 92, 255, 0.6)' : '1px solid var(--faes-border)',
                background: active ? 'var(--faes-purple-soft)' : 'var(--faes-panel)',
                color: active ? 'var(--faes-text)' : 'var(--faes-text-muted)',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'minmax(280px, 1fr) minmax(320px, 1.3fr)', gap: 16 }}>
        {/* Agent Roster List */}
        <DashboardCard title="Agents" subtitle="Select an agent to inspect details" style={{ minHeight: 0 }}>
          <div style={{ height: '100%', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {combined.length === 0 ? (
              <EmptyState icon="agents" title="No agents in this category" description="Spawn an agent or switch filter to view other agents." />
            ) : (
              combined.map(({ agent, kind }) => {
                const selected = activeAgent?.id === agent.id;
                return (
                  <button
                    key={`${kind}:${agent.id}`}
                    type="button"
                    onClick={() => setSelectedId(agent.id)}
                    className="faes-nav-item"
                    style={{
                      padding: '10px 12px',
                      borderRadius: 'var(--faes-radius-sm)',
                      border: selected ? '1px solid rgba(155, 92, 255, 0.6)' : '1px solid var(--faes-border)',
                      background: selected ? 'var(--faes-purple-soft)' : 'var(--faes-elevated)',
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      width: '100%'
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--faes-text)' }}>{agent.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--faes-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {agent.description || agent.cwd || 'No role description'}
                      </div>
                    </div>
                    <span style={{ fontFamily: 'var(--cth-font-mono)', fontSize: 10, color: kind === 'executing' ? 'var(--faes-success)' : 'var(--faes-text-muted)', textTransform: 'uppercase' }}>
                      {kind === 'offline' ? 'offline' : agent.status}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </DashboardCard>

        {/* Agent Details */}
        <DashboardCard title={activeAgent ? activeAgent.name : 'Agent Details'} subtitle={activeAgent?.description ?? 'Select an agent from the list'} style={{ minHeight: 0 }}>
          {!activeAgent ? (
            <EmptyState icon="agents" title="No agent selected" description="Choose an agent on the left to view configuration, project association, and controls." />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, overflowY: 'auto', height: '100%' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
                <div style={{ padding: 10, borderRadius: 8, background: 'var(--faes-elevated)', border: '1px solid var(--faes-border)' }}>
                  <div style={{ fontSize: 11, color: 'var(--faes-text-muted)' }}>Execution State</div>
                  <div style={{ fontFamily: 'var(--cth-font-mono)', fontSize: 13, fontWeight: 600, color: 'var(--faes-text)', marginTop: 2 }}>
                    {activeAgent.ptyId ? `${activeAgent.status} (Live PTY)` : activeAgent.archived ? 'Archived' : 'Standby'}
                  </div>
                </div>
                <div style={{ padding: 10, borderRadius: 8, background: 'var(--faes-elevated)', border: '1px solid var(--faes-border)' }}>
                  <div style={{ fontSize: 11, color: 'var(--faes-text-muted)' }}>Provider / Model</div>
                  <div style={{ fontFamily: 'var(--cth-font-mono)', fontSize: 13, fontWeight: 600, color: 'var(--faes-text)', marginTop: 2 }}>
                    {activeAgent.provider ?? 'claude'} / {activeAgent.model ?? 'default'}
                  </div>
                </div>
              </div>

              <div style={{ padding: 12, borderRadius: 8, background: 'var(--faes-elevated)', border: '1px solid var(--faes-border)' }}>
                <div style={{ fontSize: 11, color: 'var(--faes-text-muted)' }}>Project Workspace (CWD)</div>
                <div style={{ fontFamily: 'var(--cth-font-mono)', fontSize: 12, color: 'var(--faes-text)', marginTop: 4, wordBreak: 'break-all' }}>
                  {activeAgent.worktreePath ?? activeAgent.cwd ?? 'Not assigned'}
                </div>
              </div>

              <div style={{ padding: 12, borderRadius: 8, background: 'var(--faes-elevated)', border: '1px solid var(--faes-border)' }}>
                <div style={{ fontSize: 11, color: 'var(--faes-text-muted)' }}>Skills &amp; Overrides</div>
                <div style={{ fontSize: 12, color: 'var(--faes-text)', marginTop: 4 }}>
                  {disabledSkills.length === 0
                    ? 'All installed skills enabled for this agent.'
                    : `${disabledSkills.length} skill(s) disabled: ${disabledSkills.join(', ')}`}
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => {
                    selectAgent(activeAgent.id);
                    onNavigate('swarm-office');
                  }}
                  style={{
                    height: 32,
                    padding: '0 12px',
                    borderRadius: 'var(--faes-radius-sm)',
                    border: 'none',
                    background: 'var(--faes-purple)',
                    color: '#FFFFFF',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Inspect in Swarm Office
                </button>
                {activeAgent.ptyId && (
                  <button
                    type="button"
                    onClick={() => {
                      selectAgent(activeAgent.id);
                      onNavigate('terminal');
                    }}
                    style={{
                      height: 32,
                      padding: '0 12px',
                      borderRadius: 'var(--faes-radius-sm)',
                      border: '1px solid var(--faes-border-strong)',
                      background: 'var(--faes-elevated)',
                      color: 'var(--faes-text)',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    Open Terminal
                  </button>
                )}
                {activeAgent.ptyId && (
                  <button
                    type="button"
                    onClick={() => void window.cth.killPty(activeAgent.ptyId!)}
                    style={{
                      height: 32,
                      padding: '0 12px',
                      borderRadius: 'var(--faes-radius-sm)',
                      border: '1px solid rgba(255, 100, 124, 0.45)',
                      background: 'rgba(255, 100, 124, 0.14)',
                      color: 'var(--faes-error)',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    Stop PTY
                  </button>
                )}
              </div>
            </div>
          )}
        </DashboardCard>
      </div>
    </div>
  );
}
