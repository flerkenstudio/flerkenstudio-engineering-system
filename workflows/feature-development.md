# Workflow: Feature development

1. Read the issue/PRD and relevant project instructions/skills.
2. Inspect affected code, tests, API contracts, schema, and history as needed.
3. Write observable acceptance criteria with stable IDs and identify security/data invariants.
4. For substantial, multi-component, production-bound, or high-risk work, invoke `verified-engineering`: split the work into small blocks, specify critical properties, and define evidence for each block. Skip this overhead for trivial changes.
5. Identify the smallest vertical slice and propose a concise plan.
6. Add or update tests for expected behavior and key failure cases.
7. Implement the minimum change, following existing patterns.
8. Review diff for unrelated changes, secrets, compatibility, accessibility and error handling.
9. Run focused tests, then relevant lint/typecheck/build/full suite.
10. Update docs/migrations/release notes when needed.
11. Report changed files, requirement-to-evidence mapping, commands/results, review status, risks and manual verification still required.

Do not deploy or perform destructive data changes as part of this workflow without explicit approval.
