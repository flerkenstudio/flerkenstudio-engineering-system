import { useEffect, useMemo, useState } from 'react';
import { useStore } from '@/store/store';
import { useTaskLedger } from '@/store/taskLedger';
import type { NavRoute } from '../shell/navConfig';
import { DashboardCard, EmptyState } from '../ui/Primitives';
import { NavIcon } from '../shell/NavIcons';

interface ProjectGitInfo {
  isRepo: boolean;
  branch?: string;
  dirtyCount?: number;
}

export function ProjectsView({
  onNavigate,
  onOpenNewFloor
}: {
  onNavigate: (route: NavRoute) => void;
  onOpenNewFloor: () => void;
}) {
  const agents = useStore((s) => s.agents);
  const setIdeOpen = useStore((s) => s.setIdeOpen);
  const { tasks } = useTaskLedger(5000);
  const taskList = tasks ?? [];

  const cwds = useMemo(
    () => Array.from(new Set(agents.map((a) => a.cwd).filter(Boolean))),
    [agents]
  );

  const [selectedCwd, setSelectedCwd] = useState<string | null>(cwds[0] ?? null);
  const [gitInfo, setGitInfo] = useState<Record<string, ProjectGitInfo>>({});

  useEffect(() => {
    if (!selectedCwd && cwds.length > 0) setSelectedCwd(cwds[0]);
  }, [cwds, selectedCwd]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const next: Record<string, ProjectGitInfo> = {};
      for (const cwd of cwds) {
        try {
          const isRepo = await window.cth.gitIsRepo(cwd);
          if (!isRepo) {
            next[cwd] = { isRepo: false };
            continue;
          }
          const [br, st] = await Promise.all([window.cth.gitBranch(cwd), window.cth.gitStatus(cwd)]);
          next[cwd] = {
            isRepo: true,
            branch: 'current' in br ? (br.current ?? undefined) : 'detached',
            dirtyCount: 'staged' in st ? st.staged.length + st.unstaged.length + st.untracked.length : 0
          };
        } catch {
          next[cwd] = { isRepo: false };
        }
      }
      if (alive) setGitInfo(next);
    })();
    return () => { alive = false; };
  }, [cwds]);

  const activeCwd = selectedCwd && cwds.includes(selectedCwd) ? selectedCwd : cwds[0] ?? null;
  const projectAgents = agents.filter((a) => a.cwd === activeCwd);
  const activeGit = activeCwd ? gitInfo[activeCwd] : undefined;

  return (
    <div style={{ padding: 20, height: '100%', display: 'flex', flexDirection: 'column', gap: 16, overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--faes-text)' }}>Projects &amp; Workspaces</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--faes-text-muted)' }}>
            Repository status, associated agents, task board, and quick access to IDE &amp; Terminal.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenNewFloor}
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
          <span>New Project / Hive</span>
        </button>
      </div>

      {cwds.length === 0 ? (
        <DashboardCard>
          <EmptyState
            icon="projects"
            title="No active project workspaces"
            description="Spawn an agent or open a hive to associate a repository workspace."
          />
        </DashboardCard>
      ) : (
        <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'minmax(240px, 0.9fr) minmax(320px, 1.5fr)', gap: 16 }}>
          <DashboardCard title="Repositories" subtitle={`${cwds.length} detected`}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {cwds.map((cwd) => {
                const name = cwd.split(/[\\/]/).filter(Boolean).pop() ?? cwd;
                const info = gitInfo[cwd];
                const selected = cwd === activeCwd;
                return (
                  <button
                    key={cwd}
                    type="button"
                    onClick={() => setSelectedCwd(cwd)}
                    className="faes-nav-item"
                    style={{
                      padding: '10px 12px',
                      borderRadius: 'var(--faes-radius-sm)',
                      border: selected ? '1px solid rgba(155, 92, 255, 0.6)' : '1px solid var(--faes-border)',
                      background: selected ? 'var(--faes-purple-soft)' : 'var(--faes-elevated)',
                      textAlign: 'left',
                      cursor: 'pointer',
                      width: '100%'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--faes-text)' }}>{name}</span>
                      {info?.isRepo && (
                        <span style={{ fontFamily: 'var(--cth-font-mono)', fontSize: 10, color: 'var(--faes-blue)' }}>
                          {info.branch}
                        </span>
                      )}
                    </div>
                    <div style={{ fontFamily: 'var(--cth-font-mono)', fontSize: 11, color: 'var(--faes-text-muted)', marginTop: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {cwd}
                    </div>
                  </button>
                );
              })}
            </div>
          </DashboardCard>

          <DashboardCard
            title={activeCwd ? activeCwd.split(/[\\/]/).filter(Boolean).pop() : 'Project Overview'}
            subtitle={activeCwd ?? undefined}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
                <div style={{ padding: 10, borderRadius: 8, background: 'var(--faes-elevated)', border: '1px solid var(--faes-border)' }}>
                  <div style={{ fontSize: 11, color: 'var(--faes-text-muted)' }}>Git Branch</div>
                  <div style={{ fontFamily: 'var(--cth-font-mono)', fontSize: 13, fontWeight: 600, color: 'var(--faes-text)', marginTop: 2 }}>
                    {activeGit?.isRepo ? activeGit.branch : 'Not a Git repo'}
                  </div>
                </div>
                <div style={{ padding: 10, borderRadius: 8, background: 'var(--faes-elevated)', border: '1px solid var(--faes-border)' }}>
                  <div style={{ fontSize: 11, color: 'var(--faes-text-muted)' }}>Changed Files</div>
                  <div style={{ fontFamily: 'var(--cth-font-figures)', fontSize: 13, fontWeight: 600, color: 'var(--faes-text)', marginTop: 2 }}>
                    {activeGit?.isRepo ? activeGit.dirtyCount ?? 0 : '—'}
                  </div>
                </div>
                <div style={{ padding: 10, borderRadius: 8, background: 'var(--faes-elevated)', border: '1px solid var(--faes-border)' }}>
                  <div style={{ fontSize: 11, color: 'var(--faes-text-muted)' }}>Assigned Agents</div>
                  <div style={{ fontFamily: 'var(--cth-font-figures)', fontSize: 13, fontWeight: 600, color: 'var(--faes-purple)', marginTop: 2 }}>
                    {projectAgents.length}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setIdeOpen(true)}
                  style={{
                    height: 34,
                    padding: '0 14px',
                    borderRadius: 'var(--faes-radius-sm)',
                    border: 'none',
                    background: 'var(--faes-purple)',
                    color: '#FFFFFF',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Open File Explorer &amp; IDE
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('git')}
                  style={{
                    height: 34,
                    padding: '0 14px',
                    borderRadius: 'var(--faes-radius-sm)',
                    border: '1px solid var(--faes-border-strong)',
                    background: 'var(--faes-elevated)',
                    color: 'var(--faes-text)',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Git Changes &amp; History
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('terminal')}
                  style={{
                    height: 34,
                    padding: '0 14px',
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
                {activeCwd && (
                  <button
                    type="button"
                    onClick={() => void window.cth.openTerminalAt(activeCwd)}
                    style={{
                      height: 34,
                      padding: '0 14px',
                      borderRadius: 'var(--faes-radius-sm)',
                      border: '1px solid var(--faes-border-strong)',
                      background: 'var(--faes-elevated)',
                      color: 'var(--faes-text)',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    Launch OS Terminal
                  </button>
                )}
              </div>

              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--faes-text)', marginBottom: 8 }}>
                  Project Tasks ({taskList.length})
                </div>
                {taskList.length === 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--faes-text-muted)' }}>No tasks recorded in the hive ledger.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {taskList.slice(0, 6).map((t) => (
                      <div
                        key={t.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          padding: '7px 10px',
                          borderRadius: 6,
                          background: 'var(--faes-elevated)',
                          fontSize: 12
                        }}
                      >
                        <span style={{ color: 'var(--faes-text)' }}>{t.title}</span>
                        <span style={{ fontFamily: 'var(--cth-font-mono)', color: 'var(--faes-blue)' }}>{t.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </DashboardCard>
        </div>
      )}
    </div>
  );
}
