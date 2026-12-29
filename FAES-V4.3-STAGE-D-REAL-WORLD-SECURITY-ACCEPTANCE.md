# FAES v4.3 — Stage D: Real-World Skill Import & Installation Security Acceptance

**Date:** 2026-12-28
**Branch:** `v4/main` (`55caa1f98`)
**Pinned Scanner:** NVIDIA SkillSpector `v2.14.0` (`c41a67a6e4a1832d0af964e4880f3f930863f602`, `Apache-2.0`)
**Status:** **PASS (with documented offline GitHub network limitation)**

---

## 1. Controlled Repository & Fixtures

- **Live `github.com` reachability:** `git ls-remote https://github.com/flerkenstudio/flerkenstudio-engineering-system.git refs/heads/main` failed with `Could not resolve host: github.com` (offline test environment). Live remote GitHub download was therefore not executed and is honestly reported as environment-blocked.
- **Controlled local Git repository fixture:** `D:\FAES-V4\test-data\stage-d-work\controlled-skill-repo` (commit `54b7b1ca3bba43fad5f1c0ec7d2e2fcbd638014e`) containing:
  - `skills/clean-skill/SKILL.md`: benign markdown formatting skill.
  - `skills/vuln-skill/SKILL.md` + `skills/vuln-skill/run.py`: synthetic prompt-injection + `subprocess.run(..., shell=True)` + `AWS_SECRET_ACCESS_KEY` exfiltration fixture (never executed).

---

## 2. Real `SkillSpector v2.14.0` Scan & Import Gate Results

Executed via `D:\FAES-V4\test-data\skillspector-venv\Scripts\skillspector.exe` (`v2.14.0`) wired into `skills.installSkill()`'s `preActivateScan` hook and `evaluateSkillInstallGate('required-for-imports', report)`:

| Scenario | Expected Behavior | Actual Result | Evidence |
|---|---|---|---|
| Clean skill import | Allow activation | **PASS** (`ok: true`) | `clean-skill/SKILL.md` activated; `.installing` removed; `riskScore: 0`, `recommendation: SAFE` |
| Vulnerable skill import | Block before activation & clean `.installing` | **PASS** (`ok: false`) | Blocked (`riskScore: 100/100`, `DO_NOT_INSTALL`, 8 findings incl. `P1`, `PE3`, `SC2`, `TM1`, `LP3`); `targetExists: false`; `.installing` removed |
| High-risk skill (`required-for-imports`) | Require review & block auto-activation | **PASS** | `allowed: false`, `requiresReview: true`, `blocked: true` |
| Critical-risk skill (`required-for-imports`) | Block activation | **PASS** | `allowed: false`, `requiresReview: true`, `blocked: true` |
| Incomplete scan | Never SAFE | **PASS** | `allowed: false`, `requiresReview: true`, `blocked: true` |
| Failed scan (`exit 2`) | Never SAFE | **PASS** | `allowed: false`, `requiresReview: true`, `blocked: true` |
| Scanner unavailable | Fail closed | **PASS** | `allowed: false`, `requiresReview: true`, `blocked: true` |
| Cancelled scan | Never SAFE | **PASS** | `allowed: false`, `requiresReview: true`, `blocked: true` |
| Explicit override (baseline) | Auditable & reversible | **PASS** | `addBaseline` suppressed 1 finding (`suppressedCount: 1`); `removeBaseline` restored (`suppressedCount: 0`) |

---

## 3. Security Boundary & Cleanup Verification

- **Path authorization & staging isolation:** `installSkill()` downloads into `.installing/<dir>-<rand>` and runs `preActivateScan` before `renameSync`; rejected installs leave zero files in `skills/` and clean up `.installing/`.
- **Temp cleanup:** Isolated `D:\FAES-V4\test-data\stage-d-work` removed after run (`cleanedUp: true`).
- **Automated security tests:** `test/skill-spector-integration.test.cjs` covers path traversal, malformed JSON, argument injection, and redaction (extended further in Stage F).
- **GUI evidence:** Stage C screenshots (`stage-c-skills-overview.png`, `stage-c-skills-vuln-findings.png`, `stage-c-unavailable-error.png`) already captured in the artifacts directory.
