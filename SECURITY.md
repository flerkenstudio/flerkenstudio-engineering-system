# Security Policy

## Scope

Munder Difflin is a **local-first desktop app**. It spawns local processes in PTYs and
reads/writes files under directories you register. It opens **no network listeners
beyond a local Unix domain socket** used for the in-app hook server, and has no auth or
remote surface by design.

## Supported versions

This is an early prototype. Security fixes target the `main` branch only.

| Version | Supported |
|---|---|
| `main` | ✅ |
| older tags | ❌ |

## Reporting a vulnerability

Please **do not** open a public issue for security problems.

- Use GitHub's **private vulnerability reporting**: the *Security → Report a
  vulnerability* tab on https://github.com/chaitanyagiri/munder-difflin, **or**
- Email **girichaitanya11@gmail.com** with a description, reproduction steps, and
  impact.

You can expect an acknowledgement within a few days. Once a fix is available we'll
credit you (unless you prefer to stay anonymous).

## Skill Security Scanning (NVIDIA SkillSpector)

- **Scanner, Not a Sandbox:** SkillSpector flags risky patterns before a skill is enabled; it does not isolate or sandbox a skill once installed. Scanned skill code is never executed during scanning.
- **Static-Only Default (`--no-llm`):** Skill file contents are not sent to any LLM provider in Static or Offline modes. Enhanced LLM semantic analysis requires explicit user opt-in (`skillScanLlmOptIn`) in Settings.
- **Supply-Chain Network Egress (SC4):** Even with `--no-llm`, SkillSpector queries `https://api.osv.dev` with declared dependency names/versions unless `skillScanOsvDbPath` (`SKILLSPECTOR_OSV_DB_PATH`) is configured for local OSV snapshots.
- **Fails Closed:** Incomplete, cancelled, timed-out, or unavailable scans are reported as `INCOMPLETE` and never treated as `SAFE`.

## Notes for reviewers

- Renderer ↔ main IPC goes through a typed `contextBridge` (`window.cth`); the renderer
  has no direct Node access (`nodeIntegration: false`, `contextIsolation: true`).
- All `fs:*` / `git:*` IPC calls are sandboxed and path-validated in the main process,
  rooted at an agent's working directory.
- The hive commits to a local git repo from a **single committer** (the main process);
  agents only write plain files.
