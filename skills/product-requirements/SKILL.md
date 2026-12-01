---
name: product-requirements
description: Turns a product idea into a testable PRD with user journeys, scope, constraints, metrics, and acceptance criteria.
---

# Product requirements

## Procedure
1. Identify target users, problem, current alternatives, and evidence.
2. Separate user-stated facts from assumptions and hypotheses.
3. Define goals, non-goals, MVP scope, and explicit exclusions.
4. Map primary journeys, roles, permissions, and edge cases.
5. Define functional and non-functional requirements.
6. Define measurable success metrics and guardrails without inventing targets.
7. Capture integrations, legal/privacy constraints, operational needs, and dependencies.
8. Write acceptance criteria in observable, testable language.
9. List open questions and decisions requiring stakeholder approval.

## Do not
- Invent customer research or market validation.
- Turn every idea into an MVP requirement.
- Promise delivery dates without estimates and dependencies.
- Treat assumptions as confirmed decisions.

## Traceable acceptance criteria

For substantial work, assign stable IDs (`REQ-001`, `REQ-002`, ...) to observable acceptance criteria and preserve the mapping into implementation and tests.

For critical stateful, financial, security-sensitive, concurrent, or data-integrity behavior, capture the relevant state, transitions, preconditions, postconditions, invariants, and liveness assumptions. Do not force all six categories onto simple or stateless features. `verified-engineering` owns the implementation-block and evidence-ledger orchestration; this skill remains the owner of product scope and acceptance criteria.
