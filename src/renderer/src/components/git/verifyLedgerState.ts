export type LedgerResultStatus =
  | 'passed'
  | 'failed'
  | 'error'
  | 'missing-ledger'
  | 'python-unavailable'
  | 'unauthorized'
  | 'disabled'
  | 'timeout';

export interface NormalizedLedgerResult {
  status: LedgerResultStatus;
  summary?: string;
  lines: string[];
  detail?: string;
  messageKey?: string;
}

const KNOWN_STATUSES = new Set<LedgerResultStatus>([
  'passed',
  'failed',
  'error',
  'missing-ledger',
  'python-unavailable',
  'unauthorized',
  'disabled',
  'timeout'
]);

const MAX_DISPLAY_LINES = 10;
const MAX_LINE_LENGTH = 200;

/**
 * Normalize and bound a main-process `faes:verifyLedger` response.
 * Fails closed on malformed/unexpected payloads or inconsistent `ok`/`status`.
 */
export function normalizeVerifyLedgerResult(raw: unknown): NormalizedLedgerResult {
  if (!raw || typeof raw !== 'object') {
    return { status: 'error', lines: [], messageKey: 'gitTab.ledger.unexpectedResponse' };
  }
  const r = raw as {
    ok?: unknown;
    status?: unknown;
    summary?: unknown;
    lines?: unknown;
    error?: unknown;
  };
  if (typeof r.status !== 'string' || !KNOWN_STATUSES.has(r.status as LedgerResultStatus)) {
    return { status: 'error', lines: [], messageKey: 'gitTab.ledger.unexpectedResponse' };
  }
  const status = r.status as LedgerResultStatus;
  // Never report success if ok is false, or if ok is true with a non-passed status.
  if (status === 'passed' && r.ok !== true) {
    return { status: 'error', lines: [], messageKey: 'gitTab.ledger.unexpectedResponse' };
  }
  const safeLines = Array.isArray(r.lines)
    ? r.lines
        .filter((l): l is string => typeof l === 'string' && l.trim().length > 0)
        .slice(0, MAX_DISPLAY_LINES)
        .map((l) => l.slice(0, MAX_LINE_LENGTH))
    : [];
  const summary = typeof r.summary === 'string' && r.summary.trim() ? r.summary.slice(0, MAX_LINE_LENGTH) : undefined;
  const detail = typeof r.error === 'string' && r.error.trim() ? r.error.slice(0, MAX_LINE_LENGTH) : undefined;

  return { status, summary, lines: safeLines, detail };
}

/**
 * Execute explicit ledger verification for the active repository path.
 * Returns `null` if a run is already in progress to prevent duplicate requests.
 */
export async function runVerifyLedgerAction(opts: {
  cwd: string;
  isRunning: boolean;
  invokeVerify: (repoPath: string) => Promise<unknown>;
}): Promise<NormalizedLedgerResult | null> {
  if (opts.isRunning) return null;
  if (typeof opts.cwd !== 'string' || !opts.cwd.trim()) {
    return { status: 'unauthorized', lines: [], messageKey: 'gitTab.ledger.noRepoContext' };
  }
  try {
    const res = await opts.invokeVerify(opts.cwd);
    return normalizeVerifyLedgerResult(res);
  } catch {
    return { status: 'error', lines: [], messageKey: 'gitTab.ledger.ipcFailed' };
  }
}
