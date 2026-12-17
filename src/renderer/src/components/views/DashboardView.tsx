import { useEffect, useMemo, useState } from 'react';
import { useStore } from '@/store/store';
import { useTaskLedger } from '@/store/taskLedger';
import type { LocalSkill } from '../../../../preload';
import type { NavRoute } from '../shell/navConfig';
import {
  ActivityTimeline,
  DashboardCard,
  EmptyState,
  MetricCard,
  QuickAction,
  type TimelineEvent
} from '../ui/Primitives';
import { NavIcon } from '../shell/NavIcons';

export interface DashboardViewProps {
  skills: LocalSkill[];
  onNavigate: (route: NavRoute) => void;
  onOpenNewFloor: () => void;
}

export function DashboardView({ skills, onNavigate, onOpenNewFloor }: DashboardViewProps) {
  const agents = useStore((s) => s.agents);
  const feeds = useStore((s) => s.feeds);
  const godStatus = useStore((s) => s.godStatus);
  const setAddAgentOpen = useStore((s) => s.setAddAgentOpen);
  const selectAgent = useStore((s) => s.select);
  const { tasks } = useTaskLedger(5000);
  const taskList = tasks ?? [];

  const [activityFilter, setActivityFilter] = useState<'all' | 'agent' | 'security' | 'task'>('all');
  const [gitSummary, setGitSummary] = useState<{ branch: string; dirty: number } | 'unavailable' | null>(null);

  const projectCwds = useMemo(
    () => Array.from(new Set(agents.map((a) => a.cwd).filter(Boolean))),
    [agents]
  );
  const primaryCwd = projectCwds[0];

  useEffect(() => {
    let alive = true;
    if (!primaryCwd) {
      setGitSummary('unavailable');
      return;
    }
    (async () => {
      try {
        const isRepo = await window.cth.gitIsRepo(primaryCwd);
        if (!alive) return;
        if (!isRepo) {
          setGitSummary('unavailable');
          return;
        }
        const [br, st] = await Promise.all([
          window.cth.gitBranch(primaryCwd),
          window.cth.gitStatus(primaryCwd)
        ]);
        if (!alive) return;
        const branch = 'current' in br ? (br.current ?? 'detached') : 'detached';
        const dirty = 'staged' in st ? st.staged.length + st.unstaged.length + st.untracked.length : 0;
        setGitSummary({ branch, dirty });
      } catch {
        if (alive) setGitSummary('unavailable');
      }
    })();
    return () => { alive = false; };
  }, [primaryCwd]);

  const liveAgents = agents.filter((a) => Boolean(a.ptyId));
  const runningAgents = liveAgents.filter(
    (a) => a.status === 'working' || a.status === 'thinking' || a.status === 'compacting'
  );
  const blockedAgents = agents.filter((a) => a.status === 'blocked' || a.status === 'looping');
  const runningTasks = taskList.filter((t) => t.status === 'doing');
  const doneTasks = taskList.filter((t) => t.status === 'done');

  const timelineEvents = useMemo<TimelineEvent[]>(() => {
    const events: TimelineEvent[] = [];

    for (const [agentId, lines] of Object.entries(feeds)) {
      const a = agents.find((x) => x.id === agentId);
      const recent = lines.slice(-5);
      recent.forEach((text, idx) => {
        events.push({
          id: `feed:${agentId}:${lines.length - recent.length + idx}`,
          title: `${a?.name ?? agentId}`,
          detail: text,
          ts: a?.recentTextTs ?? Date.now() - (recent.length - idx) * 1000,
          tone: 'info',
          category: 'agent'
        });
      });
    }

    for (const a of agents) {
      for (const ev of a.faesGuardEvents ?? []) {
        events.push({
          id: `guard:${a.id}:${ev.timestamp}:${ev.operation}`,
          title: `Secret Guard blocked ${ev.operation}`,
          detail: `${a.name}: ${ev.reason}`,
          ts: ev.timestamp,
          tone: 'error',
          category: 'security'
        });
      }
    }

    for (const t of taskList.slice(-10)) {
      const ts = t.updatedAt ?? t.createdAt ?? Date.now();
      events.push({
        id: `task:${t.id}`,
        title: t.title || `Task #${t.id}`,
        detail: `Status: ${t.status}${t.assignee ? ` • ${t.assignee}` : ''}`,
        ts: typeof ts === 'number' ? ts : Date.parse(String(ts)) || Date.now(),
        tone: t.status === 'done' ? 'success' : t.status === 'blocked' ? 'warning' : 'info',
        category: 'task'
      });
    }

    return events
      .filter((e) => activityFilter === 'all' || e.category === activityFilter)
      .sort((a, b) => b.ts - a.ts)
      .slice(0, 12);
  }, [feeds, agents, taskList, activityFilter]);

  const faesSkillCount = skills.filter((s) => s.provenance === 'faes').length;
  const bundledSkillCount = skills.filter((s) => s.provenance === 'bundled').length;

  return (
    <div style={{ padding: 20, overflowY: 'auto', height: '100%', display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Hero Banner */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--faes-text)', letterSpacing: '-0.02em' }}>
            Engineering Command Center
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--faes-text-muted)' }}>
            Unified workspace for agent orchestration, Swarm Office telemetry, security posture, and verification.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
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
              border: '1px solid rgba(155, 92, 255, 0.6)',
              background: 'var(--faes-purple)',
              color: '#FFFFFF',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <NavIcon name="plus" size={15} color="#FFFFFF" />
            <span>Start Agent</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('swarm-office')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              height: 36,
              padding: '0 14px',
              borderRadius: 'var(--faes-radius-sm)',
              border: '1px solid var(--faes-border-strong)',
              background: 'var(--faes-elevated)',
              color: 'var(--faes-text)',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <NavIcon name="swarm" size={15} color="var(--faes-blue)" />
            <span>Open Swarm Office</span>
          </button>
        </div>
      </div>

      {/* 6 Metric Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: 12
        }}
      >
        <MetricCard
          label="Active Projects"
          value={projectCwds.length}
          sublabel={primaryCwd ? primaryCwd.split(/[\\/]/).pop() : 'No project CWD'}
          icon="projects"
          tone="blue"
          onClick={() => onNavigate('projects')}
        />
        <MetricCard
          label="Running Agents"
          value={`${runningAgents.length} / ${liveAgents.length}`}
          sublabel={`${agents.length} total on floor`}
          icon="agents"
          tone="purple"
          onClick={() => onNavigate('agents')}
        />
        <MetricCard
          label="Tasks"
          value={taskList.length}
          sublabel={`${runningTasks.length} running • ${doneTasks.length} done`}
          icon="workflows"
          tone={runningTasks.length > 0 ? 'success' : 'muted'}
          onClick={() => onNavigate('workflows')}
        />
        <MetricCard
          label="Installed Skills"
          value={skills.length}
          sublabel={`${faesSkillCount} FAES • ${bundledSkillCount} bundled`}
          icon="skills"
          tone="purple"
          onClick={() => onNavigate('skills')}
        />
        <MetricCard
          label="Git Status"
          value={gitSummary === 'unavailable' ? 'Unavailable' : gitSummary ? gitSummary.branch : '…'}
          sublabel={
            gitSummary === 'unavailable'
              ? 'No git repo in primary CWD'
              : gitSummary
                ? `${gitSummary.dirty} uncommitted changes`
                : 'Checking repository…'
          }
          icon="git"
          tone={gitSummary === 'unavailable' ? 'muted' : gitSummary && gitSummary.dirty > 0 ? 'warning' : 'success'}
          onClick={() => onNavigate('git')}
        />
        <MetricCard
          label="System Health"
          value={blockedAgents.length > 0 ? 'Attention' : 'Healthy'}
          sublabel={
            blockedAgents.length > 0
              ? `${blockedAgents.length} agent(s) blocked`
              : `Orchestrator: ${godStatus}`
          }
          icon="security"
          tone={blockedAgents.length > 0 ? 'warning' : 'success'}
          onClick={() => onNavigate(blockedAgents.length > 0 ? 'logs' : 'security')}
        />
      </div>

      {/* Main Grid: Swarm Office Preview + Right Panel (Quick Actions & Recent Activity) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.45fr) minmax(300px, 1fr)',
          gap: 16,
          alignItems: 'start'
        }}
      >
        <DashboardCard
          title="Swarm Office Live Overview"
          subtitle="Real-time agent floor roster & execution telemetry"
          action={
            <button
              type="button"
              onClick={() => onNavigate('swarm-office')}
              style={{
                padding: '6px 12px',
                borderRadius: 'var(--faes-radius-sm)',
                border: '1px solid rgba(67, 140, 255, 0.45)',
                background: 'var(--faes-blue-soft)',
                color: 'var(--faes-text)',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              Launch Interactive Floor →
            </button>
          }
        >
          {agents.length === 0 ? (
            <EmptyState
              icon="swarm"
              title="No agents on the floor"
              description="Spawn your first agent or wait for the orchestrator to boot."
              action={
                <button
                  type="button"
                  onClick={() => setAddAgentOpen(true)}
                  style={{
                    padding: '7px 14px',
                    borderRadius: 'var(--faes-radius-sm)',
                    border: 'none',
                    background: 'var(--faes-purple)',
                    color: '#FFFFFF',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  + Add Agent
                </button>
              }
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {agents.map((a) => {
                const statusColor =
                  a.status === 'working' || a.status === 'success'
                    ? 'var(--faes-success)'
                    : a.status === 'thinking'
                      ? 'var(--faes-blue)'
                      : a.status === 'blocked' || a.status === 'looping'
                        ? 'var(--faes-error)'
                        : 'var(--faes-text-muted)';
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      selectAgent(a.id);
                      onNavigate('swarm-office');
                    }}
                    className="faes-card-elevated faes-nav-item"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      padding: '10px 12px',
                      width: '100%',
                      textAlign: 'left',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: statusColor, flexShrink: 0 }} />
                        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--faes-text)' }}>{a.name}</span>
                        {a.isGod && (
                          <span style={{ fontSize: 10, padding: '1px 6px', borderRadius: 999, background: 'var(--faes-purple-soft)', color: 'var(--faes-purple)', fontWeight: 600 }}>
                            ORCHESTRATOR
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--faes-text-muted)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {a.action || a.description || 'Standby'}
                      </div>
                    </div>
                    <span
                      style={{
                        fontFamily: 'var(--cth-font-mono)',
                        fontSize: 11,
                        padding: '3px 8px',
                        borderRadius: 999,
                        background: 'var(--faes-panel)',
                        border: '1px solid var(--faes-border)',
                        color: statusColor,
                        textTransform: 'uppercase',
                        flexShrink: 0
                      }}
                    >
                      {a.status}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </DashboardCard>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <DashboardCard title="Quick Actions" subtitle="Direct access to core workflows">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
              <QuickAction label="New Project" description="Open or create hive" icon="projects" onClick={onOpenNewFloor} />
              <QuickAction label="Start Agent" description="Spawn CLI agent" icon="plus" onClick={() => setAddAgentOpen(true)} />
              <QuickAction label="Run Workflow" description="Triggers & tasks" icon="workflows" onClick={() => onNavigate('workflows')} />
              <QuickAction label="Security Scan" description="FAES Secret Guard" icon="security" onClick={() => onNavigate('security')} />
              <QuickAction label="Open Terminal" description="Live PTY sessions" icon="terminal" onClick={() => onNavigate('terminal')} />
              <QuickAction label="Verify Ledger" description="Evidence & checks" icon="ledger" onClick={() => onNavigate('ledger')} />
            </div>
          </DashboardCard>

          <DashboardCard
            title="Recent Activity"
            subtitle="Live events across agents, tasks, and security"
            action={
              <select
                aria-label="Filter recent activity"
                value={activityFilter}
                onChange={(e) => setActivityFilter(e.target.value as typeof activityFilter)}
                style={{
                  fontSize: 11,
                  padding: '4px 8px',
                  borderRadius: 'var(--faes-radius-sm)',
                  border: '1px solid var(--faes-border)',
                  background: 'var(--faes-elevated)',
                  color: 'var(--faes-text)'
                }}
              >
                <option value="all">All</option>
                <option value="agent">Agents</option>
                <option value="task">Tasks</option>
                <option value="security">Security</option>
              </select>
            }
          >
            <ActivityTimeline events={timelineEvents} />
          </DashboardCard>
        </div>
      </div>

      {/* Bottom Area: Projects, Task Overview, Skill Usage */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: 16
        }}
      >
        <DashboardCard
          title="Projects"
          subtitle={`${projectCwds.length} active workspace paths`}
          action={
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              style={{ background: 'none', border: 'none', color: 'var(--faes-purple)', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
            >
              View all →
            </button>
          }
        >
          {projectCwds.length === 0 ? (
            <EmptyState icon="projects" title="No active projects" description="Projects appear automatically from agent working directories." />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {projectCwds.slice(0, 4).map((cwd) => (
                <div
                  key={cwd}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 'var(--faes-radius-sm)',
                    background: 'var(--faes-elevated)',
                    border: '1px solid var(--faes-border)'
                  }}
                >
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--faes-text)' }}>
                    {cwd.split(/[\\/]/).filter(Boolean).pop() ?? cwd}
                  </div>
                  <div style={{ fontFamily: 'var(--cth-font-mono)', fontSize: 11, color: 'var(--faes-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {cwd}
                  </div>
                </div>
              ))}
            </div>
          )}
        </DashboardCard>

        <DashboardCard
          title="Task Overview"
          subtitle="Hive task ledger summary"
          action={
            <button
              type="button"
              onClick={() => onNavigate('workflows')}
              style={{ background: 'none', border: 'none', color: 'var(--faes-purple)', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
            >
              Board →
            </button>
          }
        >
          {taskList.length === 0 ? (
            <EmptyState icon="workflows" title="No tasks in ledger" description="Tasks created by agents or workflows will appear here." />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {taskList.slice(0, 4).map((t) => (
                <div
                  key={t.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '8px 10px',
                    borderRadius: 'var(--faes-radius-sm)',
                    background: 'var(--faes-elevated)',
                    border: '1px solid var(--faes-border)'
                  }}
                >
                  <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--faes-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {t.title}
                  </span>
                  <span style={{ fontFamily: 'var(--cth-font-mono)', fontSize: 11, color: 'var(--faes-blue)', flexShrink: 0 }}>
                    {t.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </DashboardCard>

        <DashboardCard
          title="Skill Coverage"
          subtitle={`${skills.length} installed skills`}
          action={
            <button
              type="button"
              onClick={() => onNavigate('skills')}
              style={{ background: 'none', border: 'none', color: 'var(--faes-purple)', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
            >
              Explore →
            </button>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '6px 10px', borderRadius: 6, background: 'var(--faes-elevated)' }}>
              <span style={{ color: 'var(--faes-text-muted)' }}>Canonical FAES Skills</span>
              <span style={{ fontFamily: 'var(--cth-font-figures)', fontWeight: 700, color: 'var(--faes-purple)' }}>{faesSkillCount}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '6px 10px', borderRadius: 6, background: 'var(--faes-elevated)' }}>
              <span style={{ color: 'var(--faes-text-muted)' }}>Bundled Munder Difflin Skills</span>
              <span style={{ fontFamily: 'var(--cth-font-figures)', fontWeight: 700, color: 'var(--faes-blue)' }}>{bundledSkillCount}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '6px 10px', borderRadius: 6, background: 'var(--faes-elevated)' }}>
              <span style={{ color: 'var(--faes-text-muted)' }}>User / Project Skills</span>
              <span style={{ fontFamily: 'var(--cth-font-figures)', fontWeight: 700, color: 'var(--faes-success)' }}>
                {Math.max(0, skills.length - faesSkillCount - bundledSkillCount)}
              </span>
            </div>
          </div>
        </DashboardCard>
      </div>
    </div>
  );
}
