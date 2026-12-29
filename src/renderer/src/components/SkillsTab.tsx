/**
 * SKILLS — what the coding agents here can already do, and 1,200 more they could.
 *
 * Two modes behind one toggle rather than two tabs: "installed" answers "why did
 * my agent just do that?", "browse" answers "what else is out there?", and they
 * share the same search box because the user's question is usually just a word.
 *
 * Nothing here installs anything. A skill is instructions that run inside an
 * agent holding the user's tools and keys, so adding one is a decision, not a
 * click — the catalog links out and the user chooses.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { skillInstallError } from './skillInstallError';
import { PixelButton } from './PixelButton';
import type { LocalSkill, CatalogSkill } from '../../../preload';
import type { SkillScanMode, SkillScanReport, SkillSpectorRuntimeStatus } from '@shared/skillScan';
import { ContextualTip } from './ContextualTip';

type Mode = 'installed' | 'browse';
type SourceFilter = 'all' | 'faes' | 'bundled' | 'user' | 'project';

const PROVIDER_LABEL: Record<LocalSkill['provider'], string> = {
  claude: 'Claude Code',
  opencode: 'OpenCode',
  codex: 'Codex'
};

function Chip({ text, tone = 'quiet' }: { text: string; tone?: 'quiet' | 'accent' }) {
  return (
    <span style={{
      fontSize: 10, fontFamily: 'var(--cth-font-display)', letterSpacing: 0.4,
      padding: '2px 6px', flexShrink: 0, textTransform: 'uppercase',
      color: 'var(--cth-ink-900)',
      background: tone === 'accent' ? 'var(--cth-mint-light)' : 'var(--cth-cream-200)',
      boxShadow: `inset 0 0 0 1px ${tone === 'accent' ? 'var(--cth-mint)' : 'var(--cth-ink-300)'}`
    }}>{text}</span>
  );
}

export function SkillsTab({ agentCwd }: { agentCwd?: string }) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>('installed');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [query, setQuery] = useState('');
  const [local, setLocal] = useState<LocalSkill[] | null>(null);
  const [catalog, setCatalog] = useState<CatalogSkill[] | null>(null);
  const [catalogMeta, setCatalogMeta] = useState<{ stale: boolean; error?: string; fetchedAt: number } | null>(null);
  const [owner, setOwner] = useState<string>('all');
  const [category, setCategory] = useState<string>('all');
  const [busy, setBusy] = useState(false);
  /** Per-row action state, keyed by catalog url / local path. Keeps one row's
   *  spinner or error from being mistaken for the whole tab failing. */
  const [action, setAction] = useState<Record<string, { busy?: boolean; error?: string; done?: string; gateReport?: SkillScanReport }>>({});
  /** Uninstall is destructive, so it is two clicks: the first arms this, the
   *  second does it. No modal — the row itself becomes the confirmation. */
  const [confirming, setConfirming] = useState<string | null>(null);
  const [scannerStatus, setScannerStatus] = useState<SkillSpectorRuntimeStatus | null>(null);
  const [scanMode, setScanMode] = useState<SkillScanMode>('static');
  const [scanBusyPath, setScanBusyPath] = useState<string | null>(null);
  const [activeScanId, setActiveScanId] = useState<string | null>(null);
  const [scanReports, setScanReports] = useState<Record<string, SkillScanReport>>({});
  const [reviewedFindings, setReviewedFindings] = useState<Record<string, boolean>>({});
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const loadLocal = useCallback(async () => {
    try { setLocal(await window.cth.skillsLocal(agentCwd)); } catch { setLocal([]); }
  }, [agentCwd]);

  const loadCatalog = useCallback(async (force = false) => {
    setBusy(true);
    try {
      const res = await window.cth.skillsCatalog(force);
      setCatalog(res.skills);
      setCatalogMeta({ stale: res.stale, error: res.error, fetchedAt: res.fetchedAt });
    } catch {
      setCatalog([]);
      setCatalogMeta({ stale: true, error: t('skillsTab.catalogUnreachable'), fetchedAt: 0 });
    } finally { setBusy(false); }
  }, [t]);

  useEffect(() => { void loadLocal(); }, [loadLocal]);
  useEffect(() => {
    void window.cth.skillScanStatus?.().then(setScannerStatus).catch(() => {});
  }, []);
  // The catalog is fetched only when the user actually opens Browse — no network
  // call for someone who just wanted to see what is installed.
  useEffect(() => { if (mode === 'browse' && catalog === null) void loadCatalog(); }, [mode, catalog, loadCatalog]);

  const q = query.trim().toLowerCase();

  const shownLocal = useMemo(() => {
    let list = local ?? [];
    if (sourceFilter !== 'all') {
      list = list.filter((s) => (s.provenance ?? s.scope) === sourceFilter);
    }
    if (!q) return list;
    return list.filter((s) =>
      s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q));
  }, [local, sourceFilter, q]);

  const owners = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of catalog ?? []) counts.set(s.owner, (counts.get(s.owner) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [catalog]);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of catalog ?? []) counts.set(s.category, (counts.get(s.category) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [catalog]);

  const shownCatalog = useMemo(() => {
    let list = catalog ?? [];
    if (owner !== 'all') list = list.filter((s) => s.owner === owner);
    if (category !== 'all') list = list.filter((s) => s.category === category);
    if (q) {
      list = list.filter((s) =>
        s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q));
    }
    // Bounded render: 1,200 rows in a DOM list makes the panel janky, and nobody
    // scrolls past a few hundred. The count below always states the real total.
    return list.slice(0, 300);
  }, [catalog, owner, category, q]);

  const totalMatching = useMemo(() => {
    let list = catalog ?? [];
    if (owner !== 'all') list = list.filter((s) => s.owner === owner);
    if (category !== 'all') list = list.filter((s) => s.category === category);
    if (!q) return list.length;
    return list.filter((s) =>
      s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q)).length;
  }, [catalog, owner, category, q]);

  const install = async (c: CatalogSkill, allowOverride = false) => {
    setAction((a) => ({ ...a, [c.url]: { busy: true } }));
    try {
      const res = await window.cth.skillsInstall(c.url, c.name, allowOverride);
      if (res.ok) {
        setAction((a) => ({ ...a, [c.url]: { done: t('skillsTab.installed') } }));
        void loadLocal(); // the installed pane must reflect it immediately
      } else {
        setAction((a) => ({
          ...a,
          [c.url]: {
            error: skillInstallError(t, res, t('skillsTab.installFailed')),
            gateReport: res.scanReport
          }
        }));
      }
    } catch (e) {
      setAction((a) => ({ ...a, [c.url]: { error: e instanceof Error ? e.message : t('skillsTab.installFailed') } }));
    }
  };

  const runSkillScan = async (skillPath: string) => {
    setScanBusyPath(skillPath);
    setExportNotice(null);
    try {
      const report = await window.cth.skillScanRun(skillPath, scanMode);
      setActiveScanId(report.scanId);
      setScanReports((prev) => ({ ...prev, [skillPath]: report }));
    } catch (e) {
      setExportNotice(e instanceof Error ? e.message : 'Scan failed');
    } finally {
      setScanBusyPath(null);
      setActiveScanId(null);
    }
  };

  const scanAllShown = async () => {
    for (const sk of shownLocal) {
      await runSkillScan(sk.path);
    }
  };

  const exportScan = async (report: SkillScanReport, format: 'json' | 'markdown' | 'sarif') => {
    try {
      const content = await window.cth.skillScanExport(report, format);
      await navigator.clipboard?.writeText(content);
      setExportNotice(`Copied ${format.toUpperCase()} report (${report.skillName}) to clipboard.`);
    } catch {
      setExportNotice(`Prepared ${format.toUpperCase()} report (${report.skillName}).`);
    }
  };

  const addBaselineException = async (skillName: string, ruleId: string, file: string, skillPath: string) => {
    await window.cth.skillScanBaselineAdd({
      skillName,
      ruleId,
      file,
      reason: 'Reviewed and approved by user in Skills tab'
    });
    await runSkillScan(skillPath);
  };

  const uninstall = async (sk: LocalSkill) => {
    setConfirming(null);
    setAction((a) => ({ ...a, [sk.path]: { busy: true } }));
    try {
      const res = await window.cth.skillsUninstall(sk.path);
      if (res.ok) { setAction((a) => { const n = { ...a }; delete n[sk.path]; return n; }); void loadLocal(); }
      else setAction((a) => ({ ...a, [sk.path]: { error: res.error ?? t('skillsTab.removeFailed') } }));
    } catch (e) {
      setAction((a) => ({ ...a, [sk.path]: { error: e instanceof Error ? e.message : t('skillsTab.uninstallFailed') } }));
    }
  };

  const actionBtn = (kind: 'primary' | 'quiet' | 'danger'): React.CSSProperties => ({
    minHeight: 26,
    padding: '3px 9px 2px', border: 'none', cursor: 'pointer', flexShrink: 0,
    fontFamily: 'var(--cth-font-ui)', fontSize: 11,
    color: 'var(--cth-ink-900)',
    background:
      kind === 'primary' ? 'var(--cth-mint-light)'
      : kind === 'danger' ? 'var(--cth-coral-light)'
      : 'var(--cth-cream-200)',
    boxShadow: `inset 0 0 0 1px ${
      kind === 'primary' ? 'var(--cth-mint)' : kind === 'danger' ? 'var(--cth-coral)' : 'var(--cth-ink-300)'
    }`
  });

  const tabBtn = (m: Mode, label: string): React.CSSProperties => ({
    minHeight: 28,
    padding: '4px 10px 3px', border: 'none', cursor: 'pointer',
    fontFamily: 'var(--cth-font-ui)', fontSize: 12,
    background: mode === m ? 'var(--cth-lemon-light)' : 'var(--cth-cream-200)',
    boxShadow: `inset 0 0 0 1px ${mode === m ? 'var(--cth-lemon)' : 'var(--cth-ink-300)'}`,
    color: 'var(--cth-ink-900)'
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, height: '100%' }}>
      {/* Controls */}
      <div style={{
        flexShrink: 0, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap',
        padding: 10, borderBottom: '1px solid var(--cth-ink-300)'
      }}>
        <button onClick={() => setMode('installed')} style={tabBtn('installed', t('skillsTab.installed'))}>
          {t('skillsTab.installed')}{local ? ` (${local.length})` : ''}
        </button>
        <button onClick={() => setMode('browse')} style={tabBtn('browse', t('skillsTab.browse'))}>
          {t('skillsTab.browse')}{catalog ? ` (${catalog.length})` : ''}
        </button>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={mode === 'installed' ? t('skillsTab.searchInstalled') : t('skillsTab.searchCatalog')}
          style={{
            flex: 1, minWidth: 140, padding: '4px 8px',
            background: 'var(--cth-paper-100)', color: 'var(--cth-ink-900)',
            border: 'none', boxShadow: 'inset 0 0 0 1px var(--cth-ink-300)',
            fontFamily: 'var(--cth-font-ui)', fontSize: 12
          }}
        />
        {mode === 'installed' && (
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as SourceFilter)}
            aria-label={t('skillsTab.allSources')}
            style={{
              padding: '4px 6px', maxWidth: 180,
              background: 'var(--cth-paper-100)', color: 'var(--cth-ink-900)',
              border: 'none', boxShadow: 'inset 0 0 0 1px var(--cth-ink-300)',
              fontFamily: 'var(--cth-font-ui)', fontSize: 12
            }}
          >
            <option value="all">{t('skillsTab.allSources')}</option>
            <option value="faes">{t('skillsTab.provenance.faes')}</option>
            <option value="bundled">{t('skillsTab.provenance.bundled')}</option>
            <option value="user">{t('skillsTab.provenance.user')}</option>
            <option value="project">{t('skillsTab.provenance.project')}</option>
          </select>
        )}
        {mode === 'browse' && (
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            title={t('skillsTab.categoryTitle')}
            style={{
              padding: '4px 6px', maxWidth: 210,
              background: 'var(--cth-paper-100)', color: 'var(--cth-ink-900)',
              border: 'none', boxShadow: 'inset 0 0 0 1px var(--cth-ink-300)',
              fontFamily: 'var(--cth-font-ui)', fontSize: 12
            }}
          >
            <option value="all">{t('skillsTab.allCategories')}</option>
            {categories.map(([c, n]) => <option key={c} value={c}>{c} ({n})</option>)}
          </select>
        )}
        {mode === 'browse' && (
          <select
            value={owner}
            onChange={(e) => setOwner(e.target.value)}
            style={{
              padding: '4px 6px', maxWidth: 190,
              background: 'var(--cth-paper-100)', color: 'var(--cth-ink-900)',
              border: 'none', boxShadow: 'inset 0 0 0 1px var(--cth-ink-300)',
              fontFamily: 'var(--cth-font-ui)', fontSize: 12
            }}
          >
            <option value="all">{t('skillsTab.allPublishers')}</option>
            {owners.map(([o, n]) => <option key={o} value={o}>{o} ({n})</option>)}
          </select>
        )}
        <PixelButton
          variant="ghost"
          size="sm"
          onClick={() => (mode === 'installed' ? void loadLocal() : void loadCatalog(true))}
          disabled={busy}
        >{busy ? t('skillsTab.loading') : t('skillsTab.refresh')}</PixelButton>
      </div>

      <div style={{ padding: '6px 10px 0' }}>
        <ContextualTip tipId="skills" />
      </div>

      {/* NVIDIA SkillSpector Security Overview & Scan Controls */}
      <div
        data-skill-security-bar
        style={{
          margin: '6px 10px 0',
          padding: '8px 10px',
          background: 'var(--cth-cream-200)',
          boxShadow: 'inset 0 0 0 1px var(--cth-ink-300)',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          fontSize: 11.5
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <strong style={{ fontFamily: 'var(--cth-font-display)', fontSize: 9.5 }}>
            SKILL SECURITY
          </strong>
          <span style={{ color: 'var(--cth-ink-700)' }}>
            {scannerStatus?.available
              ? `SkillSpector ${scannerStatus.version ?? scannerStatus.pinnedVersion} (${scannerStatus.runtimeKind})`
              : 'Scanner not provisioned (optional)'}
          </span>
          <span style={{ color: 'var(--cth-ink-500)' }}>
            · Scanned: {Object.keys(scanReports).length}
            {' · '}Findings: {Object.values(scanReports).filter((r) => r.findings.some((f) => !f.suppressedByBaseline)).length}
            {' · '}High/Crit: {Object.values(scanReports).filter((r) => r.findings.some((f) => !f.suppressedByBaseline && (f.severity === 'critical' || f.severity === 'high'))).length}
          </span>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 6, alignItems: 'center' }}>
            <select
              aria-label="Skill scan mode"
              value={scanMode}
              onChange={(e) => setScanMode(e.target.value as SkillScanMode)}
              style={{
                padding: '2px 6px',
                background: 'var(--cth-paper-100)',
                color: 'var(--cth-ink-900)',
                border: 'none',
                boxShadow: 'inset 0 0 0 1px var(--cth-ink-300)',
                fontSize: 11
              }}
            >
              <option value="static">Static only (--no-llm)</option>
              <option value="offline">Offline</option>
              <option value="enhanced">Enhanced (LLM opt-in)</option>
            </select>
            {scanBusyPath ? (
              <PixelButton
                variant="destructive"
                size="sm"
                onClick={() => { if (activeScanId) void window.cth.skillScanCancel(activeScanId); }}
              >
                Cancel scan
              </PixelButton>
            ) : (
              mode === 'installed' && (
                <PixelButton
                  variant="secondary"
                  size="sm"
                  onClick={() => void scanAllShown()}
                  disabled={shownLocal.length === 0}
                >
                  Scan all
                </PixelButton>
              )
            )}
          </div>
        </div>
        {exportNotice && (
          <div style={{ fontSize: 11, color: 'var(--cth-mint)' }}>{exportNotice}</div>
        )}
      </div>

      {/* Body */}
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 10 }}>
        {mode === 'installed' ? (
          local === null ? <Muted>{t('skillsTab.scanning')}</Muted>
          : shownLocal.length === 0 ? (
            <Muted>
              {local.length === 0
                ? t('skillsTab.noSkillsInstalled')
                : t('skillsTab.nothingMatches')}
            </Muted>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {shownLocal.map((s) => {
                const provenance = s.provenance ?? s.scope;
                return (
                <div key={s.id + s.path} style={rowStyle}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <span style={{ fontFamily: 'var(--cth-font-display)', fontSize: 11, flex: 1, minWidth: 0 }}>
                      {s.name.toUpperCase()}
                    </span>
                    <Chip text={PROVIDER_LABEL[s.provider]} />
                    <Chip
                      text={t(`skillsTab.provenance.${provenance}`)}
                      tone={provenance === 'faes' || provenance === 'project' ? 'accent' : 'quiet'}
                    />
                  </div>
                  {s.description && (
                    <div style={{ fontSize: 12, color: 'var(--cth-ink-700)', lineHeight: 1.45 }}>
                      {s.description.length > 220 ? `${s.description.slice(0, 220)}…` : s.description}
                    </div>
                  )}
                  <div style={{
                    fontFamily: 'var(--cth-font-mono)', fontSize: 10.5,
                    color: 'var(--cth-ink-500)', wordBreak: 'break-all'
                  }}>{s.path}</div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    <button
                      onClick={() => void runSkillScan(s.path)}
                      disabled={scanBusyPath === s.path}
                      data-skill-scan={s.name}
                      style={actionBtn('quiet')}
                    >
                      {scanBusyPath === s.path ? 'Scanning…' : 'Scan'}
                    </button>
                    <button onClick={() => void window.cth.skillsReveal(s.path)} style={actionBtn('quiet')}>
                      {t('skillsTab.openFolder')}
                    </button>
                    {s.scope === 'bundled' ? (
                      // Bundled skills ship inside the app and are re-copied into
                      // every agent on spawn, so "removing" one would silently come
                      // back. Say that instead of offering a button that lies.
                      <span style={{ fontSize: 11, color: 'var(--cth-ink-500)' }}>
                        {t('skillsTab.shipsWithApp')}
                      </span>
                    ) : confirming === s.path ? (
                      <>
                        <button onClick={() => void uninstall(s)} style={actionBtn('danger')}>
                          {t('skillsTab.deleteConfirm', { name: s.name })}
                        </button>
                        <button onClick={() => setConfirming(null)} style={actionBtn('quiet')}>{t('common.cancel')}</button>
                      </>
                    ) : (
                      <button
                        onClick={() => setConfirming(s.path)}
                        disabled={action[s.path]?.busy}
                        style={actionBtn('quiet')}
                      >{action[s.path]?.busy ? t('skillsTab.removing') : t('skillsTab.uninstall')}</button>
                    )}
                    {action[s.path]?.error && (
                      <span style={{ fontSize: 11, color: 'var(--cth-coral)' }}>{action[s.path]?.error}</span>
                    )}
                  </div>
                  {scanReports[s.path] && (() => {
                    const rep = scanReports[s.path];
                    return (
                      <div
                        data-skill-scan-result={s.name}
                        style={{
                          marginTop: 4, padding: 8,
                          background: 'var(--cth-cream-100)',
                          boxShadow: 'inset 0 0 0 1px var(--cth-ink-300)',
                          fontSize: 11.5, display: 'flex', flexDirection: 'column', gap: 6
                        }}
                      >
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                          <strong>{rep.recommendation}</strong>
                          <span>Risk: {rep.riskScore ?? 'N/A'}/100</span>
                          <span>Completeness: {rep.analysisCompleteness} ({rep.supplyChainCoverage})</span>
                          <div style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
                            <button onClick={() => void exportScan(rep, 'json')} style={actionBtn('quiet')}>JSON</button>
                            <button onClick={() => void exportScan(rep, 'markdown')} style={actionBtn('quiet')}>MD</button>
                            <button onClick={() => void exportScan(rep, 'sarif')} style={actionBtn('quiet')}>SARIF</button>
                          </div>
                        </div>
                        {rep.error && <div style={{ color: 'var(--cth-coral)' }}>{rep.error}</div>}
                        {rep.findings.map((f) => (
                          <div key={f.id} style={{ padding: '4px 6px', background: 'var(--cth-paper-100)', boxShadow: 'inset 0 0 0 1px var(--cth-ink-100)' }}>
                            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                              <strong>[{f.severity.toUpperCase()}] {f.ruleId}</strong>
                              <span style={{ color: 'var(--cth-ink-500)' }}>{f.file}{f.line ? `:${f.line}` : ''}</span>
                              {f.suppressedByBaseline && <Chip text="BASELINED" />}
                              {reviewedFindings[f.id] && <Chip text="REVIEWED" tone="accent" />}
                            </div>
                            <div style={{ color: 'var(--cth-ink-700)', marginTop: 2 }}>{f.description}</div>
                            <div style={{ color: 'var(--cth-ink-500)', marginTop: 2 }}>Fix: {f.recommendation}</div>
                            <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                              <button
                                onClick={() => setReviewedFindings((r) => ({ ...r, [f.id]: !r[f.id] }))}
                                style={actionBtn('quiet')}
                              >
                                {reviewedFindings[f.id] ? 'Unmark reviewed' : 'Mark reviewed'}
                              </button>
                              {!f.suppressedByBaseline && (
                                <button
                                  onClick={() => void addBaselineException(rep.skillName, f.ruleId, f.file, s.path)}
                                  style={actionBtn('quiet')}
                                >
                                  Allow baseline
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>
                );
              })}
            </div>
          )
        ) : catalog === null ? <Muted>{t('skillsTab.loadingCatalog')}</Muted>
        : (
          <>
            {catalogMeta?.error && (
              <div style={{
                marginBottom: 8, padding: 8, fontSize: 12, color: 'var(--cth-ink-900)',
                background: 'var(--cth-coral-light)', boxShadow: 'inset 0 0 0 1px var(--cth-coral)'
              }}>
                {t('skillsTab.cachedCopy', { error: catalogMeta.error })}
              </div>
            )}
            <div style={{ fontSize: 11, color: 'var(--cth-ink-500)', marginBottom: 8 }}>
              {totalMatching > shownCatalog.length
                ? t('skillsTab.matchingFirst', { count: totalMatching, shown: shownCatalog.length })
                : t('skillsTab.matching', { count: totalMatching })}
              {' · '}{t('skillsTab.curatedBy')}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {shownCatalog.map((s) => (
                <div key={s.url + s.name} style={rowStyle}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <span style={{ fontFamily: 'var(--cth-font-display)', fontSize: 11, flex: 1, minWidth: 0 }}>
                      {s.name.toUpperCase()}
                    </span>
                    <Chip text={s.category} />
                    <Chip text={s.owner} />
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--cth-ink-700)', lineHeight: 1.45 }}>
                    {s.description}
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    <button
                      onClick={() => void install(s)}
                      disabled={!!action[s.url]?.busy || !!action[s.url]?.done}
                      style={actionBtn(action[s.url]?.done ? 'quiet' : 'primary')}
                    >
                      {action[s.url]?.busy ? t('skillsTab.installing') : action[s.url]?.done ?? t('skillsTab.install')}
                    </button>
                    <button
                      onClick={() => void window.cth.openExternal(s.url)}
                      style={actionBtn('quiet')}
                    >{t('skillsTab.learnMore')}</button>
                    {action[s.url]?.error && (
                      <span style={{ fontSize: 11, color: 'var(--cth-coral)', flex: 1, minWidth: 0 }}>
                        {action[s.url]?.error}
                      </span>
                    )}
                    {action[s.url]?.gateReport && (
                      <div style={{ width: '100%', display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginTop: 4 }}>
                        <span style={{ fontSize: 11, color: 'var(--cth-ink-700)' }}>
                          Scan verdict: {action[s.url]?.gateReport?.recommendation} ({action[s.url]?.gateReport?.riskScore ?? 'N/A'}/100)
                        </span>
                        <button onClick={() => void install(s, true)} style={actionBtn('danger')}>
                          Install anyway
                        </button>
                        <button
                          onClick={() => setAction((a) => { const n = { ...a }; delete n[s.url]; return n; })}
                          style={actionBtn('quiet')}
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const rowStyle: React.CSSProperties = {
  display: 'flex', flexDirection: 'column', gap: 5, padding: 10,
  background: 'var(--cth-paper-100)', boxShadow: 'inset 0 0 0 1px var(--cth-ink-300)',
  color: 'var(--cth-ink-900)'
};

function Muted({ children }: { children: React.ReactNode }) {
  return <div style={{ fontSize: 12, color: 'var(--cth-ink-500)', padding: 6 }}>{children}</div>;
}
