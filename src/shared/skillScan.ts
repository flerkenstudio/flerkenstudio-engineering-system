/**
 * Shared contract, normalization, policy evaluation, and redaction helpers for
 * FAES v4's optional NVIDIA SkillSpector integration.
 *
 * Pure module (no Electron, React, or Node FS dependencies).
 */

export const SKILLSPECTOR_UPSTREAM_REPO = 'https://github.com/NVIDIA/SkillSpector.git';
export const SKILLSPECTOR_PINNED_VERSION = '2.14.0';
export const SKILLSPECTOR_PINNED_COMMIT = 'c41a67a6e4a1832d0af964e4880f3f930863f602';
export const SKILLSPECTOR_LICENSE = 'Apache-2.0';

export type SkillScanMode = 'static' | 'enhanced' | 'offline';
export type SkillScanPolicy = 'required-for-imports' | 'advisory' | 'off';
export type SkillScanSeverity = 'critical' | 'high' | 'medium' | 'low' | 'info';
export type SkillScanRecommendation = 'SAFE' | 'CAUTION' | 'DO_NOT_INSTALL' | 'INCOMPLETE';
export type SkillScanCompleteness = 'complete' | 'partial' | 'incomplete' | 'failed';
export type SkillScanRuntimeKind = 'windows-venv' | 'wsl' | 'path' | 'unavailable';
export type LlmReviewOutcome = 'confirmed' | 'disputed' | 'unconfirmed' | 'none';

export interface SkillSpectorRuntimeStatus {
  available: boolean;
  runtimeKind: SkillScanRuntimeKind;
  executablePath: string | null;
  version: string | null;
  pythonVersion?: string | null;
  recommendedVenvPath?: string;
  pinnedVersion: string;
  pinnedCommit: string;
  wslAvailable: boolean;
  error?: string;
}

export interface SkillScanFinding {
  id: string;
  ruleId: string;
  category: string;
  severity: SkillScanSeverity;
  confidence: number;
  file: string;
  line: number | null;
  evidence: string;
  description: string;
  recommendation: string;
  analyzer: string;
  llmOutcome: LlmReviewOutcome;
  reviewed?: boolean;
  suppressedByBaseline?: boolean;
  metadata?: Record<string, unknown>;
}

export interface SkillScanReport {
  ok: boolean;
  scanId: string;
  target: string;
  skillName: string;
  mode: SkillScanMode;
  scannerVersion: string | null;
  runtimeKind: SkillScanRuntimeKind;
  scannedAt: string;
  riskScore: number | null;
  riskSeverity: SkillScanSeverity | null;
  recommendation: SkillScanRecommendation;
  analysisCompleteness: SkillScanCompleteness;
  supplyChainCoverage: 'osv-live' | 'osv-local' | 'offline-partial' | 'unknown';
  findings: SkillScanFinding[];
  suppressedCount: number;
  degradedNotice?: string;
  sarifReport?: Record<string, unknown>;
  error?: string;
}

export interface SkillScanBaselineEntry {
  id: string;
  skillName: string;
  ruleId: string;
  file: string;
  reason: string;
  createdAt: string;
}

export interface SkillInstallGateDecision {
  allowed: boolean;
  requiresReview: boolean;
  blocked: boolean;
  reason: string;
}

const SECRET_REDACTION_PATTERNS: readonly RegExp[] = [
  /\b(sk-[A-Za-z0-9_-]{16,})\b/g,
  /\b(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g,
  /\b(AKIA[0-9A-Z]{16})\b/g,
  /\b(AIza[0-9A-Za-z\-_]{20,})\b/g,
  /\b(xox[baprs]-[A-Za-z0-9-]{10,})\b/g,
  /(Bearer\s+)[A-Za-z0-9._\-+/=]{12,}/gi,
  /((?:api[_-]?key|token|secret|password)\s*[:=]\s*['"]?)[^\s'",;]{8,}/gi
];

export function redactSkillScanText(input: string): string {
  let out = input;
  for (const re of SECRET_REDACTION_PATTERNS) {
    out = out.replace(re, (_match, prefix) =>
      typeof prefix === 'string' && /^(Bearer\s+|.*[:=]\s*['"]?)$/i.test(prefix)
        ? `${prefix}[REDACTED]`
        : '[REDACTED]'
    );
  }
  return out;
}

export function mapSkillSpectorSeverity(raw: unknown): SkillScanSeverity {
  const upper = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  if (upper === 'CRITICAL') return 'critical';
  if (upper === 'HIGH') return 'high';
  if (upper === 'MEDIUM') return 'medium';
  if (upper === 'LOW') return 'low';
  return 'info';
}

function mapLlmOutcome(evidence: unknown): LlmReviewOutcome {
  if (!evidence || typeof evidence !== 'object') return 'none';
  const raw = (evidence as Record<string, unknown>).llm_review_outcome;
  if (raw === 'confirmed') return 'confirmed';
  if (raw === 'disagreed') return 'disputed';
  if (raw === 'low-confidence' || raw === 'missing' || raw === 'failed') return 'unconfirmed';
  return 'none';
}

function deriveCategory(ruleId: string, tags: unknown): string {
  if (Array.isArray(tags)) {
    const first = tags.find((t): t is string => typeof t === 'string' && t.trim().length > 0);
    if (first) return first.trim();
  }
  const prefix = ruleId.split(/[-_]/)[0]?.trim();
  return prefix || 'security';
}

function normalizeFinding(raw: unknown, index: number): SkillScanFinding | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const ruleId =
    typeof obj.rule_id === 'string' && obj.rule_id.trim()
      ? obj.rule_id.trim()
      : typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim()
        : `RULE-${index + 1}`;
  const loc = (obj.location && typeof obj.location === 'object' ? obj.location : obj) as Record<string, unknown>;
  const file =
    typeof obj.file === 'string'
      ? obj.file
      : typeof loc.file === 'string'
        ? loc.file
        : '';
  const startLine =
    typeof obj.start_line === 'number'
      ? obj.start_line
      : typeof loc.start_line === 'number'
        ? loc.start_line
        : null;
  const severity = mapSkillSpectorSeverity(obj.severity);
  const confidence =
    typeof obj.confidence === 'number' && Number.isFinite(obj.confidence)
      ? Math.max(0, Math.min(1, obj.confidence))
      : 0.5;
  const message =
    typeof obj.message === 'string' && obj.message.trim()
      ? redactSkillScanText(obj.message.trim())
      : typeof obj.description === 'string' && obj.description.trim()
        ? redactSkillScanText(obj.description.trim())
        : typeof obj.pattern === 'string' && obj.pattern.trim()
          ? redactSkillScanText(obj.pattern.trim())
          : ruleId;
  const remediation =
    typeof obj.remediation === 'string' && obj.remediation.trim()
      ? redactSkillScanText(obj.remediation.trim())
      : 'Review this pattern before enabling or installing the skill.';
  const matched =
    typeof obj.matched_text === 'string'
      ? obj.matched_text
      : typeof obj.context === 'string'
        ? obj.context
        : '';
  const id =
    typeof obj.finding_id === 'string' && obj.finding_id.trim()
      ? obj.finding_id.trim()
      : typeof obj.fingerprint === 'string' && obj.fingerprint.trim()
        ? obj.fingerprint.trim()
        : `${ruleId}:${file}:${startLine ?? 0}:${index}`;

  const analyzer =
    typeof obj.analyzer === 'string' && obj.analyzer.trim()
      ? obj.analyzer.trim()
      : ruleId.startsWith('SC')
        ? 'static'
        : 'skillspector';

  const category =
    typeof obj.category === 'string' && obj.category.trim()
      ? obj.category.trim()
      : deriveCategory(ruleId, obj.tags);

  return {
    id,
    ruleId,
    category,
    severity,
    confidence,
    file,
    line: startLine,
    evidence: redactSkillScanText(matched.slice(0, 400)),
    description: message,
    recommendation: remediation,
    analyzer,
    llmOutcome: mapLlmOutcome(obj.evidence),
    metadata:
      obj.evidence && typeof obj.evidence === 'object' && !Array.isArray(obj.evidence)
        ? (obj.evidence as Record<string, unknown>)
        : undefined
  };
}

export function normalizeSkillSpectorReport(
  rawJson: unknown,
  opts: {
    scanId: string;
    target: string;
    mode: SkillScanMode;
    scannerVersion: string | null;
    runtimeKind: SkillScanRuntimeKind;
  }
): SkillScanReport {
  if (!rawJson || typeof rawJson !== 'object' || Array.isArray(rawJson)) {
    return {
      ok: false,
      scanId: opts.scanId,
      target: opts.target,
      skillName: opts.target,
      mode: opts.mode,
      scannerVersion: opts.scannerVersion,
      runtimeKind: opts.runtimeKind,
      scannedAt: new Date().toISOString(),
      riskScore: null,
      riskSeverity: null,
      recommendation: 'INCOMPLETE',
      analysisCompleteness: 'failed',
      supplyChainCoverage: 'unknown',
      findings: [],
      suppressedCount: 0,
      error: 'Invalid SkillSpector JSON report structure.'
    };
  }

  const obj = rawJson as Record<string, unknown>;
  const manifest = obj.manifest && typeof obj.manifest === 'object' ? (obj.manifest as Record<string, unknown>) : {};
  const skillObj = obj.skill && typeof obj.skill === 'object' ? (obj.skill as Record<string, unknown>) : {};
  const riskObj =
    obj.risk_assessment && typeof obj.risk_assessment === 'object'
      ? (obj.risk_assessment as Record<string, unknown>)
      : {};
  const skillName =
    typeof skillObj.name === 'string' && skillObj.name.trim()
      ? skillObj.name.trim()
      : typeof manifest.name === 'string' && manifest.name.trim()
        ? manifest.name.trim()
        : opts.target;

  const activeRaw = Array.isArray(obj.issues)
    ? obj.issues
    : Array.isArray(obj.active_findings)
      ? obj.active_findings
      : Array.isArray(obj.filtered_findings)
        ? obj.filtered_findings
        : Array.isArray(obj.display_findings)
          ? obj.display_findings
          : [];
  const findings = activeRaw
    .map((item, idx) => normalizeFinding(item, idx))
    .filter((f): f is SkillScanFinding => f !== null);

  const rawSuppressed = Array.isArray(obj.suppressed_issues)
    ? obj.suppressed_issues.length
    : Array.isArray(obj.suppressed_findings)
      ? obj.suppressed_findings.length
      : 0;

  const execOk = obj.execution_successful !== false;
  const completenessObj =
    obj.analysis_completeness && typeof obj.analysis_completeness === 'object'
      ? (obj.analysis_completeness as Record<string, unknown>)
      : {};
  const rawStatus =
    typeof completenessObj.status === 'string' ? completenessObj.status.toLowerCase() : '';
  const analysisCompleteness: SkillScanCompleteness = !execOk
    ? 'failed'
    : rawStatus === 'incomplete' || obj.transitive_truncated === true
      ? 'incomplete'
      : rawStatus === 'partial' || opts.mode === 'offline'
        ? 'partial'
        : 'complete';

  const rawScore = typeof riskObj.score === 'number' ? riskObj.score : obj.risk_score;
  const riskScore =
    typeof rawScore === 'number' && Number.isFinite(rawScore)
      ? Math.max(0, Math.min(100, Math.round(rawScore)))
      : null;
  const rawSeverity = riskObj.severity ?? obj.risk_severity;
  const riskSeverity = rawSeverity ? mapSkillSpectorSeverity(rawSeverity) : null;
  const rawRec = riskObj.recommendation ?? obj.risk_recommendation;

  let recommendation: SkillScanRecommendation = 'INCOMPLETE';
  if (analysisCompleteness === 'failed' || analysisCompleteness === 'incomplete') {
    recommendation = 'INCOMPLETE';
  } else if (rawRec === 'SAFE' || rawRec === 'CAUTION' || rawRec === 'DO_NOT_INSTALL') {
    recommendation = rawRec;
  } else if (riskScore !== null) {
    recommendation = riskScore >= 51 ? 'DO_NOT_INSTALL' : riskScore >= 21 ? 'CAUTION' : 'SAFE';
  } else if (findings.length === 0) {
    recommendation = 'SAFE';
  } else {
    recommendation = 'CAUTION';
  }

  const metadata = obj.metadata && typeof obj.metadata === 'object' ? (obj.metadata as Record<string, unknown>) : {};
  const osvMeta = metadata.osv_lookup && typeof metadata.osv_lookup === 'object'
    ? (metadata.osv_lookup as Record<string, unknown>)
    : {};
  const supplyChainCoverage: SkillScanReport['supplyChainCoverage'] =
    opts.mode === 'offline'
      ? (osvMeta.source === 'local' ? 'osv-local' : 'offline-partial')
      : osvMeta.source === 'local'
        ? 'osv-local'
        : osvMeta.source === 'fallback'
          ? 'offline-partial'
          : 'osv-live';

  const degradedNotice =
    typeof obj.degraded_notice === 'string' && obj.degraded_notice.trim()
      ? redactSkillScanText(obj.degraded_notice.trim())
      : undefined;

  return {
    ok: execOk,
    scanId: opts.scanId,
    target: opts.target,
    skillName,
    mode: opts.mode,
    scannerVersion: opts.scannerVersion,
    runtimeKind: opts.runtimeKind,
    scannedAt:
      typeof skillObj.scanned_at === 'string'
        ? skillObj.scanned_at
        : typeof obj.scanned_at === 'string'
          ? obj.scanned_at
          : new Date().toISOString(),
    riskScore,
    riskSeverity,
    recommendation,
    analysisCompleteness,
    supplyChainCoverage,
    findings,
    suppressedCount: rawSuppressed,
    ...(degradedNotice ? { degradedNotice } : {}),
    ...(obj.sarif_report && typeof obj.sarif_report === 'object'
      ? { sarifReport: obj.sarif_report as Record<string, unknown> }
      : {})
  };
}

export function evaluateSkillInstallGate(
  policy: SkillScanPolicy,
  report: SkillScanReport | null
): SkillInstallGateDecision {
  if (policy === 'off') {
    return { allowed: true, requiresReview: false, blocked: false, reason: 'Skill scan policy is off.' };
  }
  if (!report || !report.ok || report.analysisCompleteness === 'failed' || report.analysisCompleteness === 'incomplete') {
    if (policy === 'required-for-imports') {
      return {
        allowed: false,
        requiresReview: true,
        blocked: true,
        reason: report?.error ?? 'Security scan did not complete; explicit review required before installing.'
      };
    }
    return {
      allowed: true,
      requiresReview: true,
      blocked: false,
      reason: 'Advisory: security scan incomplete.'
    };
  }

  const active = report.findings.filter((f) => !f.suppressedByBaseline);
  const criticalCount = active.filter((f) => f.severity === 'critical').length;
  const highCount = active.filter((f) => f.severity === 'high').length;

  if (criticalCount > 0 || highCount > 0 || report.recommendation === 'DO_NOT_INSTALL') {
    return {
      allowed: policy === 'advisory',
      requiresReview: true,
      blocked: policy === 'required-for-imports',
      reason: `Detected ${criticalCount} critical and ${highCount} high-severity findings (risk score ${report.riskScore ?? 'N/A'}/100).`
    };
  }

  if (report.recommendation === 'CAUTION' || active.length > 0) {
    return {
      allowed: true,
      requiresReview: true,
      blocked: false,
      reason: `Completed with ${active.length} finding(s) (risk score ${report.riskScore ?? 0}/100).`
    };
  }

  return {
    allowed: true,
    requiresReview: false,
    blocked: false,
    reason: `Static scan passed (${report.riskScore ?? 0}/100, ${report.analysisCompleteness}).`
  };
}

export function formatSkillScanMarkdown(report: SkillScanReport): string {
  const lines: string[] = [
    `# Skill Security Scan Report: ${report.skillName}`,
    '',
    `- **Scan ID:** \`${report.scanId}\``,
    `- **Target:** \`${report.target}\``,
    `- **Mode:** \`${report.mode}\``,
    `- **Scanner:** NVIDIA SkillSpector ${report.scannerVersion ?? 'unknown'} (${report.runtimeKind})`,
    `- **Scanned At:** ${report.scannedAt}`,
    `- **Risk Score:** ${report.riskScore ?? 'N/A'}/100 (${report.recommendation})`,
    `- **Completeness:** ${report.analysisCompleteness} (${report.supplyChainCoverage})`,
    `- **Active Findings:** ${report.findings.length} (Suppressed: ${report.suppressedCount})`,
    ''
  ];
  if (report.degradedNotice) {
    lines.push(`> **Notice:** ${report.degradedNotice}`, '');
  }
  if (report.error) {
    lines.push(`> **Error:** ${report.error}`, '');
  }
  if (report.findings.length > 0) {
    lines.push('## Findings', '');
    for (const f of report.findings) {
      const loc = f.file ? `${f.file}${f.line ? `:${f.line}` : ''}` : 'n/a';
      lines.push(
        `### [${f.severity.toUpperCase()}] ${f.ruleId} (${f.category})`,
        `- **Location:** \`${loc}\``,
        `- **Analyzer:** \`${f.analyzer}\` (confidence: ${Math.round(f.confidence * 100)}%, LLM: ${f.llmOutcome})`,
        `- **Description:** ${f.description}`,
        `- **Recommendation:** ${f.recommendation}`
      );
      if (f.evidence) lines.push(`- **Evidence:** \`${f.evidence.replace(/`/g, "'")}\``);
      lines.push('');
    }
  }
  return lines.join('\n');
}
