# 100x Engineer Skill — FAES v3.1.0 Integration

## Decision

FAES adopts selected engineering methods from [DeadInternetStudios/100x-engineer-skill](https://github.com/DeadInternetStudios/100x-engineer-skill) as one consolidated, host-neutral `verified-engineering` skill. The integration is selective by design: FAES keeps its existing specialist skills and does not import every upstream mode as a separate skill.

The upstream project describes small implementation blocks, six-property specifications, model checking, a hash-bound verification ledger, mutation checks, independent model review, captured evidence, and a completion report. This release adapts those concepts; it does not claim parity with the upstream runtime.

## What was adopted

| Upstream concept | FAES v3.1.0 implementation |
|---|---|
| Small implementation blocks | `workflows/feature-development.md` |
| Six properties | `skills/verified-engineering/SKILL.md` and `skills/verified-engineering/references/verification-properties.md` |
| Verification strength distinctions | Explicit exhaustive-within-model, bounded, sampled, example-based, manual, and waived labels |
| Hash-bound ledger | `templates/verification-ledger.tsv` plus `scripts/verify-ledger.py` |
| Mutation test of critical checks | Required where feasible for critical properties; otherwise explicitly `not-tested` |
| Independent reviewer | Optional, with `UNREVIEWED` status when absent |
| Evidence-backed finish | `templates/verification-report.md` and release/QA guidance |
| Resume/recovery discipline | Existing `agent-reliability-self-debugging` skill remains the owner |

## What was deliberately not imported

- The upstream `100x` CLI and its Node.js runtime.
- Upstream plugins, installers, hooks, scripts, or vendor directories.
- Separate copies of all upstream modes (`100x-adhd`, `100x-judge`, `100x-grind`, and others).
- A second code-review, testing, design-review, or release skill.
- Mandatory second-model access, browser automation, screenshots, or long-running background execution.

These omissions preserve FAES's agent-first and optional-CLI architecture and avoid duplicating capabilities already owned by FAES skills.

## Skill ownership map

- `verified-engineering`: orchestration for substantial/high-risk work and evidence-based completion.
- `product-requirements`: requirements, scope, assumptions, and acceptance criteria.
- `testing-qa`: test strategy, test execution, negative cases, and regression coverage.
- `code-review`: correctness, security, compatibility, and test-quality findings (plus optional `code-review-ocr`).
- `ponytail-review`: simplicity and YAGNI review.
- `security-review`, `secret-scanning`, `security-audit`: depth-matched security review, secret detection, and full audit.
- `devops-release`: deployment, operational readiness, and release gates.
- `agent-reliability-self-debugging`: failure capture, recovery, and resumption.

## Ledger checker

Run from the repository root:

```bash
python scripts/verify-ledger.py --ledger templates/verification-ledger.tsv --root .
```

The checker validates TSV columns, source-file existence, path containment, SHA-256 fingerprints, and required metadata for rows marked `verified` or `waived`. It does not execute tests, validate the truth of evidence, or prove software correctness.

The checked-in template contains only the header. Add project-specific rows with real source paths and fingerprints before treating a project ledger as active verification evidence.

## Compatibility and limitations

- `verified-engineering` is a standard Agent Skills-compatible directory and is installed alongside the 26 existing default skills (27 default skills + 2 optional skills = 29 total).
- The Windows and POSIX installation verifiers and selective global uninstallers include `verified-engineering` while preserving all v3.0.0 security skills and options (`-IncludeBla` / `--include-bla`, `-IncludeUnslop` / `--include-unslop`).
- No host runtime or second-model capability is assumed. Review and automation are conditional on what the selected host actually supports.
- Exhaustive checks are exhaustive only for the stated finite model and assumptions. Bounded and sampled results are not proofs.
- The optional checker requires Python 3 and uses only the standard library. FAES installation does not require Python for normal skill discovery.

## Upstream attribution and revision

The upstream repository identifies the project as MIT-licensed. This integration contains original FAES-authored guidance and no copied upstream implementation or skill text. The upstream commit was not pinned in this release; any future source-level reuse must first pin and inspect an exact revision and re-check its license and notices.
