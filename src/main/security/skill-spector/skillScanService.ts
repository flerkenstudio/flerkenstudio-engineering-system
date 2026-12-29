import { randomUUID } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { isDeviceNamespacePath, isSameOrInsideCanonical, isUncPath, normalizeForCompare } from '../../../core/canonicalPath';
import {
  formatSkillScanMarkdown,
  redactSkillScanText,
  type SkillScanBaselineEntry,
  type SkillScanMode,
  type SkillScanReport
} from '../../../shared/skillScan';
import { probeSkillSpectorRuntime, runSkillSpectorScan, type AdapterDeps } from './skillSpectorAdapter';

export interface SkillScanServiceDeps extends AdapterDeps {
  getAllowedSkillRoots: () => string[];
  getBaselinePath: () => string;
}

const activeControllers = new Map<string, AbortController>();
let queueTail: Promise<void> = Promise.resolve();

function enqueueSequential<T>(fn: () => Promise<T>): Promise<T> {
  const next = queueTail.then(fn, fn);
  queueTail = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

export function authorizeSkillScanTarget(
  rawTarget: string,
  allowedRoots: readonly string[]
): { ok: true; canonicalPath: string } | { ok: false; error: string } {
  const trimmed = rawTarget.trim();
  if (!trimmed) return { ok: false, error: 'Empty scan target.' };

  if (isUncPath(trimmed) || isDeviceNamespacePath(trimmed)) {
    return { ok: false, error: 'UNC and device-namespace paths are not permitted.' };
  }
  if (!isAbsolute(trimmed)) {
    return { ok: false, error: 'Scan target must be an absolute local path.' };
  }
  if (!existsSync(trimmed)) {
    return { ok: false, error: 'Scan target does not exist.' };
  }

  let canonicalTarget: string;
  try {
    const lst = lstatSync(trimmed);
    if (lst.isSymbolicLink()) {
      return { ok: false, error: 'Symlink scan targets are not permitted.' };
    }
    canonicalTarget = realpathSync(trimmed);
  } catch {
    return { ok: false, error: 'Could not resolve scan target.' };
  }

  const normalizedTarget = normalizeForCompare(canonicalTarget);
  for (const root of allowedRoots) {
    if (!root || isUncPath(root) || isDeviceNamespacePath(root)) continue;
    try {
      if (!existsSync(root)) continue;
      const canonicalRoot = normalizeForCompare(realpathSync(root));
      if (isSameOrInsideCanonical(canonicalRoot, normalizedTarget)) {
        return { ok: true, canonicalPath: canonicalTarget };
      }
    } catch {
      /* ignore unreadable root */
    }
  }

  return { ok: false, error: 'Scan target is outside authorized skill directories.' };
}

export function loadBaselineEntries(baselinePath: string): SkillScanBaselineEntry[] {
  try {
    if (!existsSync(baselinePath)) return [];
    const parsed = JSON.parse(readFileSync(baselinePath, 'utf8')) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is SkillScanBaselineEntry =>
        Boolean(x) &&
        typeof x === 'object' &&
        typeof (x as SkillScanBaselineEntry).id === 'string' &&
        typeof (x as SkillScanBaselineEntry).skillName === 'string' &&
        typeof (x as SkillScanBaselineEntry).ruleId === 'string'
    );
  } catch {
    return [];
  }
}

export function saveBaselineEntries(baselinePath: string, entries: readonly SkillScanBaselineEntry[]): void {
  mkdirSync(dirname(baselinePath), { recursive: true });
  const tmp = `${baselinePath}.tmp-${randomUUID().slice(0, 8)}`;
  try {
    writeFileSync(tmp, JSON.stringify(entries, null, 2), 'utf8');
    renameSync(tmp, baselinePath);
  } catch (e) {
    try { rmSync(tmp, { force: true }); } catch { /* noop */ }
    throw e;
  }
}

export function applyBaselineToReport(
  report: SkillScanReport,
  baseline: readonly SkillScanBaselineEntry[]
): SkillScanReport {
  if (baseline.length === 0 || report.findings.length === 0) return report;
  let suppressedAdded = 0;
  const findings = report.findings.map((f) => {
    const matched = baseline.some(
      (b) =>
        b.skillName === report.skillName &&
        b.ruleId === f.ruleId &&
        (!b.file || b.file === f.file)
    );
    if (!matched) return f;
    suppressedAdded++;
    return { ...f, suppressedByBaseline: true };
  });
  return {
    ...report,
    findings,
    suppressedCount: report.suppressedCount + suppressedAdded
  };
}

export function createSkillScanService(deps: SkillScanServiceDeps) {
  return {
    getStatus: () => probeSkillSpectorRuntime(deps),

    scanLocalSkill: async (opts: {
      targetPath: string;
      mode: SkillScanMode;
      llmOptIn?: boolean;
      osvDbPath?: string;
      inspectDependencies?: boolean;
    }): Promise<SkillScanReport> => {
      const scanId = randomUUID();
      const auth = authorizeSkillScanTarget(opts.targetPath, deps.getAllowedSkillRoots());
      if (!auth.ok) {
        return {
          ok: false,
          scanId,
          target: opts.targetPath,
          skillName: opts.targetPath,
          mode: opts.mode,
          scannerVersion: null,
          runtimeKind: 'unavailable',
          scannedAt: new Date().toISOString(),
          riskScore: null,
          riskSeverity: null,
          recommendation: 'INCOMPLETE',
          analysisCompleteness: 'failed',
          supplyChainCoverage: 'unknown',
          findings: [],
          suppressedCount: 0,
          error: auth.error
        };
      }

      const controller = new AbortController();
      activeControllers.set(scanId, controller);
      try {
        const rawReport = await enqueueSequential(() =>
          runSkillSpectorScan(
            {
              scanId,
              target: auth.canonicalPath,
              mode: opts.mode,
              llmOptIn: opts.llmOptIn,
              osvDbPath: opts.osvDbPath,
              inspectDependencies: opts.inspectDependencies,
              signal: controller.signal
            },
            deps
          )
        );
        const baseline = loadBaselineEntries(deps.getBaselinePath());
        return applyBaselineToReport(rawReport, baseline);
      } finally {
        activeControllers.delete(scanId);
      }
    },

    cancelScan: (scanId: string): boolean => {
      const ctrl = activeControllers.get(scanId);
      if (!ctrl) return false;
      ctrl.abort();
      return true;
    },

    listBaseline: (): SkillScanBaselineEntry[] => loadBaselineEntries(deps.getBaselinePath()),

    addBaseline: (entry: Omit<SkillScanBaselineEntry, 'id' | 'createdAt'>): SkillScanBaselineEntry[] => {
      const p = deps.getBaselinePath();
      const current = loadBaselineEntries(p);
      const next: SkillScanBaselineEntry = {
        id: randomUUID(),
        skillName: entry.skillName.trim(),
        ruleId: entry.ruleId.trim(),
        file: entry.file.trim(),
        reason: redactSkillScanText(entry.reason.trim()).slice(0, 300),
        createdAt: new Date().toISOString()
      };
      const updated = [...current, next];
      saveBaselineEntries(p, updated);
      return updated;
    },

    removeBaseline: (id: string): SkillScanBaselineEntry[] => {
      const p = deps.getBaselinePath();
      const updated = loadBaselineEntries(p).filter((e) => e.id !== id);
      saveBaselineEntries(p, updated);
      return updated;
    },

    exportReport: (report: SkillScanReport, format: 'json' | 'markdown' | 'sarif'): string => {
      if (format === 'markdown') return formatSkillScanMarkdown(report);
      if (format === 'sarif') {
        return JSON.stringify(
          report.sarifReport ?? {
            version: '2.1.0',
            runs: [
              {
                tool: { driver: { name: 'NVIDIA SkillSpector', version: report.scannerVersion ?? 'unknown' } },
                results: report.findings.map((f) => ({
                  ruleId: f.ruleId,
                  level: f.severity === 'critical' || f.severity === 'high' ? 'error' : 'warning',
                  message: { text: f.description }
                }))
              }
            ]
          },
          null,
          2
        );
      }
      return JSON.stringify(report, null, 2);
    }
  };
}

export function defaultSkillRoots(opts: {
  bundledDirs: readonly string[];
  registeredRepos: readonly string[];
  stagingRoot?: string;
}): string[] {
  const roots = [
    ...opts.bundledDirs,
    join(homedir(), '.claude', 'skills'),
    ...opts.registeredRepos.map((r) => join(r, '.claude', 'skills')),
    opts.stagingRoot ?? join(tmpdir(), 'faes-skill-staging')
  ];
  return [...new Set(roots.map((r) => resolve(r)))];
}
