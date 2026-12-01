---
name: testing-qa
description: Creates test strategies and verifies behavior through unit, integration, end-to-end, and regression tests.
---

# Testing and QA

## Procedure
1. Translate requirements into observable acceptance criteria.
2. Identify critical paths, invariants, boundaries, roles, tenants, and failure modes.
3. Select the right level: unit for isolated logic, integration for boundaries, end-to-end for critical user journeys.
4. Prefer deterministic fixtures and controlled clocks/randomness.
5. Cover happy path, invalid input, empty/boundary values, authorization, concurrency, retries, and regressions.
6. Avoid tests that merely duplicate implementation details or mock the behavior under test.
7. Run focused tests first, then relevant full suites, lint, type checks, and build.
8. Report exact commands, pass/fail/skip counts, and environmental limitations.

## Test plan output
- Requirement-to-test mapping
- Test layers and tools
- Fixtures and setup
- Negative and edge cases
- Execution results
- Known gaps and risk

Never weaken an assertion or delete a failing test simply to get a green run without explaining and approving the behavior change.

## Verification strength and critical properties

For substantial or high-risk changes, coordinate with `verified-engineering` rather than duplicating its full workflow here.

- For critical stateful behavior, identify relevant state, transitions, preconditions, postconditions, invariants, and liveness assumptions.
- Classify results honestly: exhaustive within a stated finite model, bounded, sampled, example-based, or manual.
- For critical properties, add an isolated mutation/negative-control check where practical to show the test can detect a representative defect. Record when this was not feasible.
- Keep component tests and integration/seam tests distinct; passing unit tests does not establish cross-component correctness.
- Link each important acceptance criterion to the exact test command and evidence. A source change may make previously captured evidence stale.
- Never describe bounded or sampled checks as formal proof or exhaustive verification.
