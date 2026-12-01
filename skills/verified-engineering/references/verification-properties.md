# Verification properties quick reference

Use only the properties that matter to the behavior under test.

- **State:** variables, ownership, valid values, and lifecycle states.
- **Transitions:** allowed operations and ordering, including failure and retry transitions.
- **Preconditions:** authorization, valid input, resource availability, expected prior state.
- **Postconditions:** observable results after success or failure.
- **Invariants:** facts that must remain true across all valid transitions.
- **Liveness:** eventual progress under explicit environmental assumptions.

## Verification claim vocabulary

| Label | Meaning | Do not claim |
|---|---|---|
| Exhaustive | Every reachable state in a finite stated model was explored | That all real-world behavior is proven |
| Bounded | Exploration completed within declared limits | Exhaustiveness beyond those limits |
| Sampled | Selected/property-based/fuzz cases ran | That untested cases are correct |
| Example-based | Named examples and boundary cases ran | General proof |
| Manual | A human performed a named inspection/action | Automated verification |
| Waived | A documented, approved exception | A pass |

For critical properties, test the test: introduce a representative fault in an isolated fixture and confirm the check detects it. Restore the code and rerun the normal check.
