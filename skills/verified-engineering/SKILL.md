---
name: verified-engineering
description: Use for substantial features, production-bound changes, complex workflows, or tasks where "done" must be demonstrated with explicit contracts, incremental checks, evidence, and an auditable completion report. Orchestrates existing FAES requirements, implementation, testing, review, and release skills rather than replacing them.
---

# Verified Engineering

## Mission

Turn a substantial engineering request into small, testable implementation blocks and a completion claim that is supported by inspectable evidence. This skill is an orchestration layer: it coordinates existing FAES skills and does not replace `product-requirements`, `testing-qa`, `code-review`, `security-review`, `devops-release`, `design-review`, or `agent-reliability-self-debugging`.

Use the smallest workflow proportionate to risk. Do not impose formal modelling, ledgers, multiple review rounds, screenshots, or long reports on trivial edits.

## Activate when

- The user requests a production-ready feature, substantial implementation, multi-step build, or release.
- Correctness depends on state transitions, money, permissions, concurrency, migrations, workflows, or other critical invariants.
- A task spans multiple components or services and the seams between them matter.
- The user asks for proof, formal verification, auditability, evidence, or a trustworthy "done" report.
- A change is high-risk enough that a normal test summary is insufficient.

For a one-line fix, simple question, or low-risk documentation edit, use the relevant focused FAES skill without this orchestration.

## Non-negotiable rules

1. **Evidence, not confidence:** Never claim a requirement is complete because the agent remembers implementing it. Link it to a test, command output, review record, screenshot, trace, or explicitly accepted waiver.
2. **Bound the claim:** State exactly what was checked, with what inputs and bounds. A bounded or sampled check is not an exhaustive proof.
3. **Keep the model honest:** A model is an abstraction of the real implementation. State assumptions, omitted behavior, environment limits, and the relationship between model and code.
4. **Verify the verifier:** For critical properties, demonstrate that the check fails when a representative defect is deliberately introduced in an isolated test or fixture. Never plant faults in production or user data.
5. **Track change impact:** A source change invalidates evidence tied to that source until the relevant check is rerun and reviewed.
6. **Check the seams:** Component-level checks do not prove that interfaces between components work. Add integration checks for contracts across boundaries.
7. **Independent review is optional but explicit:** Use a second model/reviewer when the host and budget support it. If unavailable, report `UNREVIEWED`; never imply a second reviewer participated.
8. **Fail closed on missing evidence:** Do not label work "ready to ship" while a required acceptance criterion, critical check, review disposition, or approval is missing.
9. **No unsafe shortcuts:** Do not disable security controls, weaken assertions, delete failing tests, expose secrets, deploy, or make destructive changes to satisfy a gate.
10. **Preserve user control:** Ask before consequential scope changes, production operations, external publication, paid usage, or irreversible actions.

## Workflow

### 1. Define the job

- Read the user's request, repository instructions, relevant code, and existing FAES skills.
- Separate explicit requirements, assumptions, non-goals, constraints, and unresolved questions.
- Convert each requirement into an observable acceptance criterion with a stable ID (`REQ-001`, `REQ-002`, ...).
- Identify the riskiest behavior and the most important thing that must not break.
- For material ambiguity affecting security, data, compatibility, cost, or irreversible behavior, ask before proceeding.

Use `product-requirements` when a PRD or product scope is needed. Do not rewrite a clear request into a larger product.

### 2. Split work into small blocks

Create a short ordered plan. Each block should have:
- A narrow responsibility and clear inputs/outputs.
- Its own acceptance criteria and tests.
- Explicit dependencies on earlier blocks.
- A rollback or recovery approach when the change can affect persistent state.

Build the riskiest, most uncertain block early. Keep blocks small enough that a failure points to a manageable area. Do not create artificial modules merely to satisfy this workflow.

### 3. Specify critical properties

For stateful, security-sensitive, financial, concurrent, or otherwise high-impact blocks, write a compact contract. Cover the following where relevant:

| Property | Question |
|---|---|
| State | What state can exist? Include valid ranges and ownership. |
| Transitions | Which operations can change state, and in what order? |
| Preconditions | What must be true before an operation is allowed? |
| Postconditions | What must be true after a successful operation? |
| Invariants | What must remain true across every allowed transition? |
| Liveness | What must eventually happen, and under which assumptions? |

Do not invent meaningless properties for stateless or cosmetic work. Explicitly state environmental assumptions for liveness (workers running, network available, retries bounded, and so on). Route security properties through `security-review`; route database invariants through `database-design`; route UI behavior through the design and accessibility skills.

### 4. Choose a verification strength

Classify each important property honestly:

- **Exhaustive (within a stated model):** every reachable state in the defined finite model and bounds was explored. This is not proof of behavior outside that model or its assumptions.
- **Bounded:** exploration stopped at a declared depth, size, time, or resource limit. No counterexample was found within that bound; this is not proof.
- **Sampled:** selected, property-based, fuzz, or randomized cases were run. This can find defects but does not establish all cases.
- **Example-based:** named tests cover specific examples and boundaries.
- **Manual:** a human inspected or exercised behavior; record who/what was checked.
- **Waived:** the property is not applicable or cannot reasonably be automated; record an owner-approved reason and residual risk.

Never upgrade a result's classification because a test passed. Record model bounds, random seed where relevant, tool version, environment, and exact command.

### 5. Implement and verify incrementally

For each block:
1. Implement only the agreed scope.
2. Run focused checks before broad suites.
3. Test normal, invalid, boundary, permission, concurrency, retry, and failure paths where relevant.
4. Check important component seams and persisted-data compatibility.
5. Capture evidence immediately: command, exit code, summary, artifact path, and timestamp or commit.
6. Re-run checks after fixes; do not carry forward stale pass results.

Use `testing-qa` for test design and execution. Use `security-review` for trust boundaries. Use `ponytail` to remove unnecessary complexity without cutting safeguards.

### 6. Test critical checks themselves

For critical invariants, add a negative-control or mutation test:
- Introduce a representative defect only in an isolated test fixture, temporary branch, or controlled test double.
- Confirm the intended check fails for the intended reason.
- Restore the original implementation and verify the normal check passes.
- Record the mutation tested and result.

If mutation testing is unsafe, impractical, or unsupported, record `not-tested` and do not describe the property as mutation-validated.

### 7. Maintain the verification ledger

For long-running or production-bound work, use the template at `templates/verification-ledger.tsv` or a project-local equivalent.

Each ledger row records:
- Stable property/requirement ID.
- Short property statement.
- Source files covered.
- SHA-256 fingerprint of those files.
- Verification strength and status.
- Evidence location.
- Whether a representative mutation was detected.
- Waiver reason, if applicable.

A source-file hash mismatch makes the row **stale**. Re-read the changed code, decide whether the property is affected, and rerun the appropriate checks before updating its fingerprint. Never update hashes merely to silence a stale warning.

The optional helper `scripts/verify-ledger.py` checks ledger structure, source fingerprints, and required evidence fields. It does not prove correctness and does not run tests.

### 8. Integrate and review

- Test interfaces between blocks, including serialization, error mapping, transaction boundaries, authorization, and compatibility.
- Run the existing `code-review` skill for correctness, security, regressions, and test quality.
- Run `ponytail-review` for a separate simplicity/YAGNI pass; avoid duplicate findings.
- When available, ask a second reviewer/model to challenge requirements, code, tests, and screenshots independently. Give it the acceptance criteria and evidence, not only the builder's summary.
- Record each finding as fixed, rejected with rationale, deferred with owner/risk, or open. Do not hide unresolved findings.
- If a second reviewer is not available, record `UNREVIEWED` and continue only if the project/user's release policy permits it.

### 9. Finish from evidence

Use `templates/verification-report.md`. Build the final report from the ledger and captured evidence, not recollection.

A result may be labelled:
- **Ready to ship:** all required asks are closed with evidence; critical checks pass; no blocking findings remain; required approvals are recorded.
- **Fine with limitations:** core acceptance criteria pass, but explicitly non-blocking gaps or waivers remain and are visible.
- **Needs work:** a required check failed, evidence is missing/stale, a blocking finding remains, or a required approval is absent.
- **Unreviewed:** the work has not received the required independent review. This is a review state, not a quality pass.

The final response must include:
- What changed and how to try it.
- Requirement IDs and evidence for each.
- Exact checks run and outcomes; identify skipped/unavailable checks.
- Review status and finding dispositions.
- Known limitations, assumptions, residual risks, and next steps.
- A clear verdict using the states above.

Never say "fully verified", "formally proven", or "production-ready" unless the exact scope and evidence justify that wording.
