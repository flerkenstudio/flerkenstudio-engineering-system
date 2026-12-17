import { useMemo, useState } from 'react';
import { useStore } from '@/store/store';
import type { HarnessConfig } from '@/store/config';
import { SkillsTab } from '@/components/SkillsTab';
import { GitTab } from '@/components/GitTab';
import { TasksKanban } from '@/components/TasksKanban';
import { TriggersTab } from '@/components/triggers/TriggersTab';
import { TriggerHistoryTab } from '@/components/triggers/TriggerHistoryTab';
import { PtyTerminalView } from '@/components/PtyTerminalView';
import { usePtyParser } from '@/hooks/usePtyParser';
import { runVerifyLedgerAction, type NormalizedLedgerResult } from '@/components/git/verifyLedgerState';
import { DashboardCard, EmptyState } from '../ui/Primitives';
import { NavIcon } from '../shell/NavIcons';
import type { Section as SettingsSection } from '@/components/SettingsModal';

export function SkillsView() {
  const agents = useStore((s) => s.agents);
  const selectedId = useStore((s) => s.selectedId);
  const cwd = agents.find((a) => a.id === selectedId)?.cwd ?? agents[0]?.cwd;

  return (
    <div style={{ padding: 20, height: '100%', display: 'flex', flexDirection: 'column', gap: 14, overflow: 'hidden' }}>
      <div>
        <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--faes-text)' }}>Skills Registry</h1>
        <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--faes-text-muted)' }}>
          All 46 bundled skills (29 canonical FAES + 17 Munder Difflin), user/project skills, and curated catalog.
        </p>
      </div>
      <DashboardCard noPadding style={{ flex: 1, minHeight: 0, overflow: 'auto', padding: 14 }}>
        <SkillsTab agentCwd={cwd} />
      </DashboardCard>
    </div>
  );
}

export function WorkflowsView() {
  const [subTab, setSubTab] = useState<'tasks' | 'triggers' | 'history'>('tasks');
  return (
    <div style={{ padding: 20, height: '100%', display: 'flex', flexDirection: 'column', gap: 14, overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--faes-text)' }}>Workflows &amp; Automation</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--faes-text-muted)' }}>
            Manage task pipelines, scheduled triggers, webhooks, and execution history.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {(
            [
              { id: 'tasks', label: 'Task Board' },
              { id: 'triggers', label: 'Triggers & Schedules' },
              { id: 'history', label: 'Run History' }
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              style={{
                height: 32,
                padding: '0 12px',
                borderRadius: 'var(--faes-radius-sm)',
                border: subTab === t.id ? '1px solid rgba(155, 92, 255, 0.5)' : '1px solid var(--faes-border)',
                background: subTab === t.id ? 'var(--faes-purple-soft)' : 'var(--faes-panel)',
                color: subTab === t.id ? 'var(--faes-text)' : 'var(--faes-text-muted)',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <DashboardCard noPadding style={{ flex: 1, minHeight: 0, overflow: 'auto', padding: 14 }}>
        {subTab === 'tasks' && <TasksKanban />}
        {subTab === 'triggers' && <TriggersTab />}
        {subTab === 'history' && <TriggerHistoryTab />}
      </DashboardCard>
    </div>
  );
}

function TerminalTabBody({ agentId, ptyId }: { agentId: string; ptyId: string }) {
  const onPtyStream = usePtyParser(agentId);
  return <PtyTerminalView key={ptyId} ptyId={ptyId} onStreamData={onPtyStream} />;
}

export function TerminalView() {
  const agents = useStore((s) => s.agents);
  const fullscreenAgentId = useStore((s) => s.fullscreenAgentId);
  const setFullscreen = useStore((s) => s.setFullscreen);
  const liveAgents = agents.filter((a) => Boolean(a.ptyId));
  const [activeId, setActiveId] = useState<string | null>(liveAgents[0]?.id ?? null);

  const selected = liveAgents.find((a) => a.id === activeId) ?? liveAgents[0] ?? null;
  const isFullscreened = selected && fullscreenAgentId === selected.id;

  return (
    <div style={{ padding: 20, height: '100%', display: 'flex', flexDirection: 'column', gap: 14, overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--faes-text)' }}>Integrated Terminal</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--faes-text-muted)' }}>
            Multi-tab PTY terminal view bound to live agent sessions with existing terminal security intact.
          </p>
        </div>
        {selected && (
          <button
            type="button"
            onClick={() => setFullscreen(selected.id)}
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
            Focus Fullscreen
          </button>
        )}
      </div>

      {liveAgents.length === 0 ? (
        <DashboardCard>
          <EmptyState icon="terminal" title="No live agent terminals" description="Spawn an agent to attach to its PTY terminal session." />
        </DashboardCard>
      ) : (
        <DashboardCard noPadding style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', gap: 6, padding: '8px 12px', borderBottom: '1px solid var(--faes-border)', overflowX: 'auto' }}>
            {liveAgents.map((a) => {
              const active = selected?.id === a.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setActiveId(a.id)}
                  style={{
                    height: 30,
                    padding: '0 12px',
                    borderRadius: 'var(--faes-radius-sm)',
                    border: active ? '1px solid rgba(155, 92, 255, 0.5)' : '1px solid var(--faes-border)',
                    background: active ? 'var(--faes-purple-soft)' : 'var(--faes-elevated)',
                    color: active ? 'var(--faes-text)' : 'var(--faes-text-muted)',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {a.name}
                </button>
              );
            })}
          </div>
          <div style={{ flex: 1, minHeight: 0, padding: 8 }}>
            {selected && selected.ptyId ? (
              isFullscreened ? (
                <EmptyState icon="terminal" title="Terminal in Focus Mode" description="Exit fullscreen focus mode (Esc) to view this terminal inline." />
              ) : (
                <TerminalTabBody agentId={selected.id} ptyId={selected.ptyId} />
              )
            ) : null}
          </div>
        </DashboardCard>
      )}
    </div>
  );
}

export function GitView() {
  const agents = useStore((s) => s.agents);
  const cwds = useMemo(() => Array.from(new Set(agents.map((a) => a.cwd).filter(Boolean))), [agents]);
  const [selectedCwd, setSelectedCwd] = useState<string>(cwds[0] ?? '');
  const activeCwd = selectedCwd && cwds.includes(selectedCwd) ? selectedCwd : cwds[0] ?? '';

  return (
    <div style={{ padding: 20, height: '100%', display: 'flex', flexDirection: 'column', gap: 14, overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--faes-text)' }}>Git &amp; Source Control</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--faes-text-muted)' }}>
            Branch status, uncommitted changes, commit graph, and history.
          </p>
        </div>
        {cwds.length > 0 && (
          <select
            aria-label="Select repository"
            value={activeCwd}
            onChange={(e) => setSelectedCwd(e.target.value)}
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
            {cwds.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        )}
      </div>

      {!activeCwd ? (
        <DashboardCard>
          <EmptyState icon="git" title="No repository selected" description="Spawn an agent in a Git repository to inspect status and commit history." />
        </DashboardCard>
      ) : (
        <DashboardCard noPadding style={{ flex: 1, minHeight: 0, overflow: 'auto', padding: 14 }}>
          <GitTab cwd={activeCwd} />
        </DashboardCard>
      )}
    </div>
  );
}

export function SecurityView({ config }: { config: HarnessConfig }) {
  const agents = useStore((s) => s.agents);
  const guardEnabled = (config as HarnessConfig & { faesSecretGuard?: boolean }).faesSecretGuard !== false;

  const findings = useMemo(() => {
    const rows: Array<{ agentName: string; ts: number; toolName: string; reason: string }> = [];
    for (const a of agents) {
      for (const ev of a.faesGuardEvents ?? []) {
        rows.push({ agentName: a.name, ts: ev.timestamp, toolName: ev.operation, reason: ev.reason });
      }
    }
    return rows.sort((a, b) => b.ts - a.ts);
  }, [agents]);

  return (
    <div style={{ padding: 20, height: '100%', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--faes-text)' }}>Security &amp; Secret Guard</h1>
        <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--faes-text-muted)' }}>
          FAES Secret Guard PreToolUse enforcement, IPC boundary posture, and blocked secret exposures.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
        <DashboardCard title="FAES Secret Guard">
          <div style={{ fontSize: 18, fontWeight: 700, color: guardEnabled ? 'var(--faes-success)' : 'var(--faes-warning)' }}>
            {guardEnabled ? 'ACTIVE' : 'DISABLED'}
          </div>
          <div style={{ fontSize: 12, color: 'var(--faes-text-muted)', marginTop: 4 }}>
            Intercepts PreToolUse calls for secret leakage patterns.
          </div>
        </DashboardCard>
        <DashboardCard title="Blocked Events (Session)">
          <div style={{ fontFamily: 'var(--cth-font-figures)', fontSize: 22, fontWeight: 700, color: findings.length > 0 ? 'var(--faes-error)' : 'var(--faes-success)' }}>
            {findings.length}
          </div>
          <div style={{ fontSize: 12, color: 'var(--faes-text-muted)', marginTop: 4 }}>
            Real-time guard blocks across active agents.
          </div>
        </DashboardCard>
        <DashboardCard title="Electron &amp; IPC Hardening">
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--faes-text)' }}>Context Isolation + PathAuthorizer</div>
          <div style={{ fontSize: 12, color: 'var(--faes-text-muted)', marginTop: 4 }}>
            Write-only secret broker; secrets never cross IPC to renderer.
          </div>
        </DashboardCard>
      </div>

      <DashboardCard title="Secret Guard Findings" subtitle="Blocked tool invocations &amp; remediation guidance">
        {findings.length === 0 ? (
          <EmptyState
            icon="security"
            title="No secret exposures detected"
            description="FAES Secret Guard has not blocked any tool calls in this session."
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {findings.map((f, i) => (
              <div
                key={`${f.ts}:${i}`}
                style={{
                  padding: '10px 12px',
                  borderRadius: 'var(--faes-radius-sm)',
                  background: 'rgba(255, 100, 124, 0.10)',
                  border: '1px solid rgba(255, 100, 124, 0.35)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 600, color: 'var(--faes-error)' }}>
                  <span>{f.agentName} • {f.toolName}</span>
                  <span style={{ fontFamily: 'var(--cth-font-mono)' }}>{new Date(f.ts).toLocaleTimeString()}</span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--faes-text)', marginTop: 4 }}>{f.reason}</div>
                <div style={{ fontSize: 11, color: 'var(--faes-text-muted)', marginTop: 4 }}>
                  Remediation: Rotate any exposed credential and move secrets into environment variables or the write-only secret broker.
                </div>
              </div>
            ))}
          </div>
        )}
      </DashboardCard>
    </div>
  );
}

export function LedgerView({ config }: { config: HarnessConfig }) {
  const agents = useStore((s) => s.agents);
  const cwds = useMemo(() => Array.from(new Set(agents.map((a) => a.cwd).filter(Boolean))), [agents]);
  const [selectedCwd, setSelectedCwd] = useState(cwds[0] ?? '');
  const activeCwd = selectedCwd && cwds.includes(selectedCwd) ? selectedCwd : cwds[0] ?? '';

  const ledgerEnabled = (config as HarnessConfig & { faesVerificationLedger?: boolean }).faesVerificationLedger === true;
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<NormalizedLedgerResult | null>(null);

  const runVerify = async () => {
    if (!activeCwd || !ledgerEnabled || running) return;
    setRunning(true);
    try {
      const res = await runVerifyLedgerAction({
        cwd: activeCwd,
        isRunning: running,
        invokeVerify: (repoPath) => window.cth.verifyFaesLedger(repoPath)
      });
      if (res) setResult(res);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div style={{ padding: 20, height: '100%', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--faes-text)' }}>Verification Ledger</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--faes-text-muted)' }}>
            Opt-in FAES Verification Ledger (default OFF) for cryptographic/hash verification of repository artifacts.
          </p>
        </div>
        {cwds.length > 0 && (
          <select
            aria-label="Select repository for verification"
            value={activeCwd}
            onChange={(e) => setSelectedCwd(e.target.value)}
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
            {cwds.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        )}
      </div>

      <DashboardCard
        title="Ledger Status"
        subtitle={ledgerEnabled ? 'Opt-in enabled in config' : 'Opt-in disabled (default-off preserved)'}
        action={
          <button
            type="button"
            disabled={!ledgerEnabled || !activeCwd || running}
            onClick={() => void runVerify()}
            style={{
              height: 34,
              padding: '0 14px',
              borderRadius: 'var(--faes-radius-sm)',
              border: 'none',
              background: ledgerEnabled && activeCwd ? 'var(--faes-purple)' : 'var(--faes-elevated)',
              color: ledgerEnabled && activeCwd ? '#FFFFFF' : 'var(--faes-text-muted)',
              fontSize: 12,
              fontWeight: 600,
              cursor: ledgerEnabled && activeCwd ? 'pointer' : 'not-allowed'
            }}
          >
            {running ? 'Verifying…' : 'Verify Repository Ledger'}
          </button>
        }
      >
        {!ledgerEnabled ? (
          <EmptyState
            icon="ledger"
            title="Verification Ledger is disabled"
            description="FAES Verification Ledger is strictly opt-in and off by default. Enable `faesVerificationLedger` in Settings to run verification."
          />
        ) : result ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: result.status === 'passed' ? 'var(--faes-success)' : 'var(--faes-error)' }}>
              {result.status === 'passed' ? 'Verification Passed' : `Verification: ${result.status}`}
            </div>
            {result.summary && (
              <div style={{ fontSize: 12, color: 'var(--faes-text-muted)' }}>{result.summary}</div>
            )}
            <pre
              style={{
                margin: 0,
                padding: 12,
                borderRadius: 8,
                background: 'var(--faes-bg)',
                border: '1px solid var(--faes-border)',
                fontFamily: 'var(--cth-font-mono)',
                fontSize: 12,
                color: 'var(--faes-text)',
                overflowX: 'auto'
              }}
            >
              {result.lines.length > 0 ? result.lines.join('\n') : (result.detail ?? result.status)}
            </pre>
          </div>
        ) : (
          <EmptyState
            icon="ledger"
            title="Ready to verify"
            description="Click 'Verify Repository Ledger' to run the ledger check on the selected repository."
          />
        )}
      </DashboardCard>
    </div>
  );
}

export function LogsView() {
  const agents = useStore((s) => s.agents);
  const feeds = useStore((s) => s.feeds);
  const [query, setQuery] = useState('');
  const [severity, setSeverity] = useState<'all' | 'info' | 'warn' | 'error'>('all');

  const rows = useMemo(() => {
    const out: Array<{ id: string; ts: number; level: 'info' | 'warn' | 'error'; source: string; message: string }> = [];
    for (const [agentId, lines] of Object.entries(feeds)) {
      const a = agents.find((x) => x.id === agentId);
      const recent = lines.slice(-25);
      recent.forEach((line, idx) => {
        out.push({
          id: `feed:${agentId}:${lines.length - recent.length + idx}`,
          ts: a?.recentTextTs ?? Date.now() - (recent.length - idx) * 1000,
          level: 'info',
          source: a?.name ?? agentId,
          message: line
        });
      });
    }
    for (const a of agents) {
      if (a.exit && a.exit.verdict === 'crashed') {
        out.push({
          id: `exit:${a.id}:${a.exit.at}`,
          ts: a.exit.at,
          level: 'warn',
          source: a.name,
          message: `Process exited abnormally (${a.exit.exitCode ?? a.exit.signal ?? 'crashed'})`
        });
      }
      for (const ev of a.faesGuardEvents ?? []) {
        out.push({
          id: `sec:${a.id}:${ev.timestamp}`,
          ts: ev.timestamp,
          level: 'error',
          source: `${a.name} (Secret Guard)`,
          message: `${ev.operation}: ${ev.reason}`
        });
      }
    }
    const q = query.trim().toLowerCase();
    return out
      .filter((r) => severity === 'all' || r.level === severity)
      .filter((r) => !q || r.source.toLowerCase().includes(q) || r.message.toLowerCase().includes(q))
      .sort((a, b) => b.ts - a.ts);
  }, [agents, feeds, query, severity]);

  return (
    <div style={{ padding: 20, height: '100%', display: 'flex', flexDirection: 'column', gap: 14, overflow: 'hidden' }}>
      <div>
        <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--faes-text)' }}>Structured Logs</h1>
        <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--faes-text-muted)' }}>
          Real-time execution, agent feed, and security guard log stream.
        </p>
      </div>

      <div style={{ display: 'flex', gap: 10 }}>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search logs by agent or message…"
          style={{
            flex: 1,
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
          aria-label="Filter log severity"
          value={severity}
          onChange={(e) => setSeverity(e.target.value as typeof severity)}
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
          <option value="all">All Severities</option>
          <option value="info">Info</option>
          <option value="warn">Warning</option>
          <option value="error">Error</option>
        </select>
      </div>

      <DashboardCard noPadding style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 12 }}>
        {rows.length === 0 ? (
          <EmptyState icon="logs" title="No log entries" description="Live agent and system log events will appear here." />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontFamily: 'var(--cth-font-mono)', fontSize: 12 }}>
            {rows.map((r) => (
              <div
                key={r.id}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '84px 64px 160px 1fr',
                  gap: 10,
                  padding: '6px 10px',
                  borderRadius: 6,
                  background: 'var(--faes-elevated)',
                  alignItems: 'baseline'
                }}
              >
                <span style={{ color: 'var(--faes-text-muted)' }}>{new Date(r.ts).toLocaleTimeString()}</span>
                <span style={{ color: r.level === 'error' ? 'var(--faes-error)' : r.level === 'warn' ? 'var(--faes-warning)' : 'var(--faes-blue)', fontWeight: 700, textTransform: 'uppercase' }}>
                  {r.level}
                </span>
                <span style={{ color: 'var(--faes-purple)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.source}</span>
                <span style={{ color: 'var(--faes-text)', wordBreak: 'break-word' }}>{r.message}</span>
              </div>
            ))}
          </div>
        )}
      </DashboardCard>
    </div>
  );
}

const SETTINGS_SECTIONS: ReadonlyArray<{ id: SettingsSection; title: string; desc: string }> = [
  { id: 'General', title: 'General', desc: 'Theme, language, updates, notifications, and hive home folder' },
  { id: 'Prerequisites', title: 'Prerequisites', desc: 'CLI tool readiness, Node, Git, and environment checks' },
  { id: 'Agents & Models', title: 'Agents & Models', desc: 'Default providers, model selection, and response style' },
  { id: 'Autonomy & Budgets', title: 'Autonomy & Budgets', desc: 'Auto-mode, task hygiene, and usage caps' },
  { id: 'Integrations', title: 'Integrations', desc: 'Slack, webhooks, GitHub, and write-only API keys' },
  { id: 'MCP Servers', title: 'MCP Servers', desc: 'Model Context Protocol server defaults and per-agent grants' },
  { id: 'Voice', title: 'Voice', desc: 'Realtime voice orchestrator settings and audio devices' },
  { id: 'Memory & Knowledge', title: 'Memory & Knowledge', desc: 'Codex memory layers, reflection, and knowledge graph' }
];

export function SettingsView({ onOpenSection }: { onOpenSection: (section: SettingsSection) => void }) {
  const [query, setQuery] = useState('');
  const filtered = SETTINGS_SECTIONS.filter(
    (s) => s.title.toLowerCase().includes(query.toLowerCase()) || s.desc.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div style={{ padding: 20, height: '100%', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--faes-text)' }}>Settings</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--faes-text-muted)' }}>
            Organized configuration sections backed by the existing FAES SettingsModal &amp; draft store.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenSection('General')}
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
          <NavIcon name="settings" size={15} color="#FFFFFF" />
          <span>Open Full Settings</span>
        </button>
      </div>

      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search settings sections…"
        style={{
          maxWidth: 420,
          height: 36,
          padding: '0 12px',
          borderRadius: 'var(--faes-radius-sm)',
          border: '1px solid var(--faes-border)',
          background: 'var(--faes-panel)',
          color: 'var(--faes-text)',
          fontSize: 13
        }}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
        {filtered.map((sec) => (
          <button
            key={sec.id}
            type="button"
            onClick={() => onOpenSection(sec.id)}
            className="faes-card faes-nav-item"
            style={{
              padding: 16,
              textAlign: 'left',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              gap: 6
            }}
          >
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--faes-text)' }}>{sec.title}</div>
            <div style={{ fontSize: 12, color: 'var(--faes-text-muted)', lineHeight: '18px' }}>{sec.desc}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
