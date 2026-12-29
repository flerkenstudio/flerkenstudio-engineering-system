import { isAbsolute, join, posix as posixPath, relative, resolve, win32 as win32Path } from 'node:path';

function isAbsoluteForPlatform(p: string, platform: NodeJS.Platform): boolean {
  return platform === 'win32' ? win32Path.isAbsolute(p) : posixPath.isAbsolute(p);
}
import { homedir } from 'node:os';
import {
  canonicalizeExisting,
  canonicalizePending,
  isDeviceNamespacePath,
  isSameOrInsideCanonical,
  isUncPath,
  normalizeForCompare,
  type CanonicalPathOptions
} from '../core/canonicalPath';
import { isOwnPage, type OwnPages } from './navigationGuard';
import { safeResolve } from './fs';

export type AuthScope =
  | 'projects'
  | 'worktrees'
  | 'hive'
  | 'palace'
  | 'container'
  | 'internal'
  | 'dialog'
  | 'skills';

export type FsOp = 'read' | 'write' | 'trash';
export type GitOp = 'read' | 'checkout';
export type AbsOp = 'stat' | 'reveal';

export interface PathAuthSources {
  harnessHome: () => string | null | undefined;
  registeredRepos: () => readonly string[];
  userDataDir: () => string | null | undefined;
  /** Registered agent CWDs from hive registry and live PTYs. */
  agentCwds: () => readonly string[];
  /** Approved worktree paths (live + preserved). */
  worktreePaths: () => readonly string[];
  /** Optional bundled skills directory for `skills:reveal`. */
  bundledSkillsDir?: () => string | null | undefined;
  /** Optional list of bundled skills directories (e.g. app resources + canonical FAES skills in dev). */
  bundledSkillsDirs?: () => readonly (string | null | undefined)[];
  /** Optional platform override for deterministic tests. */
  platform?: NodeJS.Platform;
  /** Optional canonicalizer override for deterministic cross-platform/UNC tests. */
  canonicalize?: (p: string, opts?: CanonicalPathOptions) => Promise<string | null>;
  /** Optional clock override for deterministic TTL expiration tests. */
  now?: () => number;
}

export interface AuthSuccess {
  ok: true;
  path: string;
  scope: AuthScope;
}

export interface AuthFailure {
  ok: false;
  error: string;
}

export type AuthResult = AuthSuccess | AuthFailure;

const DEFAULT_GRANT_TTL_MS = 10 * 60 * 1000; // 10 minutes

export function isValidWebContentsId(id: unknown): id is number {
  return typeof id === 'number' && Number.isInteger(id) && id > 0;
}

interface DialogGrant {
  canonicalPath: string;
  webContentsId: number;
  expiresAt: number;
}

/**
 * Main-process-only store for ephemeral paths selected by the user via native
 * OS dialogs (`dialog:chooseFolder`, `dialog:attachFiles`).
 *
 * A renderer can NEVER write to this store directly; only main-process dialog
 * callbacks may call `grant()`. Every lookup requires a valid `webContentsId`
 * and never falls back to another window's grants.
 */
export class DialogGrantStore {
  private readonly grants = new Map<string, DialogGrant>();

  constructor(
    private readonly platform: NodeJS.Platform = process.platform,
    private readonly canonicalizeFn: (p: string, opts?: CanonicalPathOptions) => Promise<string | null> = canonicalizeExisting,
    private readonly nowFn: () => number = Date.now
  ) {}

  async grant(rawPath: string, webContentsId: number, ttlMs = DEFAULT_GRANT_TTL_MS): Promise<string | null> {
    if (!isValidWebContentsId(webContentsId)) return null;
    // Allow UNC here because the user explicitly picked it in the native OS dialog.
    const real = await this.canonicalizeFn(rawPath, { allowUnc: true, platform: this.platform });
    if (!real) return null;
    const key = normalizeForCompare(real, this.platform);
    this.grants.set(key, {
      canonicalPath: real,
      webContentsId,
      expiresAt: this.nowFn() + Math.max(1, ttlMs)
    });
    return real;
  }

  has(canonicalPath: string, webContentsId: number): boolean {
    this.pruneExpired();
    if (!isValidWebContentsId(webContentsId)) return false;
    const key = normalizeForCompare(canonicalPath, this.platform);
    const entry = this.grants.get(key);
    if (!entry) return false;
    return entry.webContentsId === webContentsId;
  }

  listCanonical(webContentsId: number): string[] {
    this.pruneExpired();
    if (!isValidWebContentsId(webContentsId)) return [];
    const out: string[] = [];
    for (const entry of this.grants.values()) {
      if (entry.webContentsId === webContentsId) out.push(entry.canonicalPath);
    }
    return out;
  }

  revokeForWebContents(webContentsId: number): void {
    if (!isValidWebContentsId(webContentsId)) return;
    for (const [k, v] of this.grants.entries()) {
      if (v.webContentsId === webContentsId) this.grants.delete(k);
    }
  }

  clear(): void {
    this.grants.clear();
  }

  private pruneExpired(): void {
    const now = this.nowFn();
    for (const [k, v] of this.grants.entries()) {
      if (v.expiresAt <= now) this.grants.delete(k);
    }
  }
}

export interface SenderCheckInput {
  hasWindow: boolean;
  isDestroyed: boolean;
  isMainFrame: boolean;
  frameUrl: string;
  ownPages: OwnPages;
}

/**
 * Validate that an IPC invocation came from a live, top-level frame of an
 * application-owned `BrowserWindow` (never an iframe, external origin, or
 * arbitrary local file).
 */
export function validateIpcSender(input: SenderCheckInput): AuthFailure | { ok: true } {
  if (!input.hasWindow || input.isDestroyed) {
    return { ok: false, error: 'unauthorized ipc sender: no active window' };
  }
  if (!input.isMainFrame) {
    return { ok: false, error: 'unauthorized ipc sender: subframe rejected' };
  }
  if (!input.frameUrl || !isOwnPage(input.frameUrl, input.ownPages)) {
    return { ok: false, error: 'unauthorized ipc sender: untrusted origin' };
  }
  return { ok: true };
}

function expandUserTilde(p: string): string {
  const t = p.trim();
  if (t === '~') return homedir();
  if (t.startsWith('~/') || t.startsWith('~\\')) return join(homedir(), t.slice(2));
  return t;
}

/**
 * Permission matrix (single source of truth):
 *
 * - projects:  fs read/write/trash, git read/checkout, statAbs, revealPath
 * - worktrees: fs read/write/trash, git read/checkout, statAbs, revealPath
 * - hive:      fs read, statAbs, revealPath (NO write, NO trash, NO git)
 * - palace:    fs read, statAbs, revealPath (NO write, NO trash, NO git)
 * - container: fs read, statAbs ONLY (NO write, NO trash, NO git, NO revealPath)
 * - internal:  DENIED for all fs:* and git:* IPCs
 * - dialog:    statAbs ONLY (until registered via trusted workflow)
 * - skills:    revealPath ONLY (via skills:reveal)
 */
const FS_ALLOWED: Record<AuthScope, ReadonlySet<FsOp>> = {
  projects: new Set(['read', 'write', 'trash']),
  worktrees: new Set(['read', 'write', 'trash']),
  hive: new Set(['read']),
  palace: new Set(['read']),
  container: new Set(['read']),
  internal: new Set(),
  dialog: new Set(),
  skills: new Set()
};

const GIT_ALLOWED: Record<AuthScope, ReadonlySet<GitOp>> = {
  projects: new Set(['read', 'checkout']),
  worktrees: new Set(['read', 'checkout']),
  hive: new Set(),
  palace: new Set(),
  container: new Set(),
  internal: new Set(),
  dialog: new Set(),
  skills: new Set()
};

const ABS_ALLOWED: Record<AuthScope, ReadonlySet<AbsOp>> = {
  projects: new Set(['stat', 'reveal']),
  worktrees: new Set(['stat', 'reveal']),
  hive: new Set(['stat', 'reveal']),
  palace: new Set(['stat', 'reveal']),
  container: new Set(['stat']),
  internal: new Set(),
  dialog: new Set(['stat']),
  skills: new Set(['reveal'])
};

/**
 * Conservative least-privilege tie-breaker when two scopes match at the same
 * canonical root depth (lower rank = more restrictive = wins tie).
 */
const SCOPE_PRIVILEGE_RANK: Record<AuthScope, number> = {
  internal: 0,
  container: 1,
  dialog: 2,
  skills: 3,
  hive: 4,
  palace: 5,
  worktrees: 6,
  projects: 7
};

interface ScopeMatch {
  scope: AuthScope;
  rootLen: number;
}

export class PathAuthorizer {
  private readonly canonicalizeFn: (p: string, opts?: CanonicalPathOptions) => Promise<string | null>;

  constructor(
    private readonly sources: PathAuthSources,
    public readonly dialogGrants: DialogGrantStore = new DialogGrantStore(
      sources.platform,
      sources.canonicalize,
      sources.now
    )
  ) {
    this.canonicalizeFn = sources.canonicalize ?? canonicalizeExisting;
  }

  private get platform(): NodeJS.Platform {
    return this.sources.platform ?? process.platform;
  }

  /**
   * Resolve all internal-only paths that must NEVER be exposed via `fs:*` or
   * `git:*` IPCs (even if nested under `harnessHome` or a project).
   */
  private async getInternalRoots(): Promise<string[]> {
    const raw: string[] = [];
    const ud = this.sources.userDataDir();
    if (ud) raw.push(ud);
    const home = this.sources.harnessHome();
    if (home) {
      raw.push(join(home, 'roster.json'));
      raw.push(join(home, 'roster-backups'));
    }
    const out: string[] = [];
    for (const r of raw) {
      const real = this.sources.canonicalize
        ? await this.canonicalizeFn(r, { platform: this.platform })
        : await canonicalizePending(r, { platform: this.platform });
      if (real) out.push(real);
      else if (isAbsoluteForPlatform(r, this.platform)) {
        out.push((this.platform === 'win32' ? win32Path : posixPath).resolve(r));
      }
    }
    return out;
  }

  /**
   * Compute canonicalized scope roots dynamically from main-process state.
   * Note: `harnessHome` itself is NOT added as a blanket root, and the
   * `projects/` and `worktrees/` containers are restricted to `'container'` scope.
   */
  private async getScopeRoots(webContentsId?: number): Promise<{
    projects: string[];
    worktrees: string[];
    hive: string[];
    palace: string[];
    containers: string[];
    hiveProjectsContainer: string | null;
    dialog: string[];
    skills: string[];
  }> {
    const projects: string[] = [];
    const worktrees: string[] = [];
    const hive: string[] = [];
    const palace: string[] = [];
    const containers: string[] = [];
    const skills: string[] = [];
    let hiveProjectsContainer: string | null = null;

    // 1. Registered projects (explicitly allow UNC only if already in registeredRepos)
    for (const repo of this.sources.registeredRepos()) {
      const unc = isUncPath(repo);
      const real = await this.canonicalizeFn(repo, { allowUnc: unc, platform: this.platform });
      if (real) projects.push(real);
    }

    // 2. Derived harnessHome scopes (least privilege: containers vs hive/palace)
    const home = this.sources.harnessHome();
    if (home) {
      const homeReal = await this.canonicalizeFn(home, { platform: this.platform });
      if (homeReal) {
        const hiveProjects = await this.canonicalizeFn(join(homeReal, 'projects'), { platform: this.platform });
        if (hiveProjects) {
          hiveProjectsContainer = hiveProjects;
          containers.push(hiveProjects);
        }

        const hiveWorktrees = await this.canonicalizeFn(join(homeReal, 'worktrees'), { platform: this.platform });
        if (hiveWorktrees) {
          containers.push(hiveWorktrees);
        }

        const hiveDir = await this.canonicalizeFn(join(homeReal, 'hive'), { platform: this.platform });
        if (hiveDir) hive.push(hiveDir);

        const palaceDir = await this.canonicalizeFn(join(homeReal, 'palace'), { platform: this.platform });
        if (palaceDir) palace.push(palaceDir);
      }
    }

    // 3. Explicit approved worktree paths only (never the worktrees/ container)
    for (const wt of this.sources.worktreePaths()) {
      const real = await this.canonicalizeFn(wt, { platform: this.platform });
      if (real) worktrees.push(real);
    }

    // 4. Note: `sources.agentCwds()` is intentionally NOT used to expand
    //    authorized roots; an agent's CWD must already reside within an
    //    approved `projects` or `worktrees` scope (or hold a dialog grant).

    // 5. Skill roots (for skills:reveal only)
    const skillCandidates = [
      join(homedir(), '.claude', 'skills'),
      join(homedir(), '.config', 'opencode'),
      ...this.getRawBundledSkillDirs()
    ].filter(Boolean);
    for (const s of skillCandidates) {
      const real = await this.canonicalizeFn(s, { platform: this.platform });
      if (real) skills.push(real);
    }

    // 6. Ephemeral dialog grants — strictly scoped to valid webContentsId
    const dialog = isValidWebContentsId(webContentsId)
      ? this.dialogGrants.listCanonical(webContentsId)
      : [];

    return { projects, worktrees, hive, palace, containers, hiveProjectsContainer, dialog, skills };
  }

  /**
   * Classify a canonical path into its authorized scope:
   * 1. Internal paths are unconditionally denied (`'internal'`).
   * 2. Among all matching roots, the most-specific (longest canonical root) wins.
   * 3. Equal-depth ties resolve conservatively to the least-privileged scope.
   */
  private async classifyCanonical(
    realTarget: string,
    webContentsId?: number
  ): Promise<AuthScope | null> {
    const internalRoots = await this.getInternalRoots();
    if (internalRoots.some((r) => isSameOrInsideCanonical(r, realTarget, this.platform))) {
      return 'internal';
    }

    const scopes = await this.getScopeRoots(webContentsId);
    const matches: ScopeMatch[] = [];

    const addIfMatch = (scope: AuthScope, root: string): void => {
      if (isSameOrInsideCanonical(root, realTarget, this.platform)) {
        matches.push({ scope, rootLen: normalizeForCompare(root, this.platform).length });
      }
    };

    for (const r of scopes.projects) addIfMatch('projects', r);
    for (const r of scopes.worktrees) addIfMatch('worktrees', r);
    for (const r of scopes.hive) addIfMatch('hive', r);
    for (const r of scopes.palace) addIfMatch('palace', r);
    for (const r of scopes.dialog) addIfMatch('dialog', r);
    for (const r of scopes.skills) addIfMatch('skills', r);

    // Container roots match ONLY the container directory itself (not descendants)
    // for worktrees/ and projects/, while strict children of projects/ resolve as
    // individual project roots (<harnessHome>/projects/<name>).
    const normTarget = normalizeForCompare(realTarget, this.platform);
    for (const c of scopes.containers) {
      const normContainer = normalizeForCompare(c, this.platform);
      if (normTarget === normContainer) {
        matches.push({ scope: 'container', rootLen: normContainer.length });
      }
    }

    if (
      scopes.hiveProjectsContainer &&
      isSameOrInsideCanonical(scopes.hiveProjectsContainer, realTarget, this.platform) &&
      normTarget !== normalizeForCompare(scopes.hiveProjectsContainer, this.platform)
    ) {
      const rel = relative(scopes.hiveProjectsContainer, realTarget);
      const firstSeg = rel.split(/[/\\]+/).filter(Boolean)[0];
      if (firstSeg) {
        const projectRoot = join(scopes.hiveProjectsContainer, firstSeg);
        matches.push({ scope: 'projects', rootLen: normalizeForCompare(projectRoot, this.platform).length });
      }
    }

    if (matches.length === 0) return null;

    matches.sort((a, b) => {
      if (b.rootLen !== a.rootLen) return b.rootLen - a.rootLen;
      return SCOPE_PRIVILEGE_RANK[a.scope] - SCOPE_PRIVILEGE_RANK[b.scope];
    });

    return matches[0].scope;
  }

  /**
   * Resolve a caller-supplied path safely, enforcing default-deny UNC policy:
   * UNC paths are allowed only when inside an explicitly registered UNC project
   * or an active UNC `dialog:chooseFolder` grant for a valid `webContentsId`.
   */
  private async resolveInputPath(rawPath: unknown, webContentsId?: number): Promise<string | null> {
    if (typeof rawPath !== 'string' || !rawPath.trim() || rawPath.includes('\0')) return null;
    if (isDeviceNamespacePath(rawPath)) return null;
    const expanded = expandUserTilde(rawPath);
    if (!isAbsoluteForPlatform(expanded, this.platform)) return null;

    if (isUncPath(expanded)) {
      const realUnc = await this.canonicalizeFn(expanded, { allowUnc: true, platform: this.platform });
      if (!realUnc) return null;
      for (const repo of this.sources.registeredRepos()) {
        if (!isUncPath(repo)) continue;
        const repoReal = await this.canonicalizeFn(repo, { allowUnc: true, platform: this.platform });
        if (repoReal && isSameOrInsideCanonical(repoReal, realUnc, this.platform)) {
          return realUnc;
        }
      }
      if (isValidWebContentsId(webContentsId)) {
        for (const grantPath of this.dialogGrants.listCanonical(webContentsId)) {
          if (isUncPath(grantPath) && isSameOrInsideCanonical(grantPath, realUnc, this.platform)) {
            return realUnc;
          }
        }
      }
      return null;
    }

    return this.canonicalizeFn(expanded, { allowUnc: false, platform: this.platform });
  }

  async authorizeFsRoot(rawRoot: unknown, op: FsOp, webContentsId?: number): Promise<AuthResult> {
    const real = await this.resolveInputPath(rawRoot, webContentsId);
    if (!real) return { ok: false, error: 'unauthorized filesystem root' };
    const scope = await this.classifyCanonical(real, webContentsId);
    if (!scope || !FS_ALLOWED[scope].has(op)) {
      return { ok: false, error: `unauthorized filesystem ${op} for scope` };
    }
    return { ok: true, path: real, scope };
  }

  /**
   * Authorize BOTH the root AND the final canonical resolved target (`root` + `rel`).
   *
   * This prevents a caller from passing an authorized project/worktree root with
   * a relative path that reaches a nested `internal` directory (e.g. `userData`),
   * a nested read-only `hive`/`palace` directory, or a symlinked escape.
   */
  async authorizeFsTarget(
    rawRoot: unknown,
    rawRel: unknown,
    op: FsOp,
    webContentsId?: number
  ): Promise<AuthResult & { root?: string }> {
    if (typeof rawRel !== 'string' || rawRel.includes('\0')) {
      return { ok: false, error: 'invalid relative path' };
    }
    const rootAuth = await this.authorizeFsRoot(rawRoot, op, webContentsId);
    if (!rootAuth.ok) return rootAuth;

    const resolvedTarget = await safeResolve(rootAuth.path, rawRel, {
      allowUncRoot: isUncPath(rootAuth.path)
    });
    if (!resolvedTarget) {
      return { ok: false, error: 'path escapes root' };
    }

    if (
      op === 'trash' &&
      normalizeForCompare(resolvedTarget, this.platform) === normalizeForCompare(rootAuth.path, this.platform)
    ) {
      return { ok: false, error: 'cannot trash workspace root' };
    }

    const targetScope = await this.classifyCanonical(resolvedTarget, webContentsId);
    if (!targetScope || !FS_ALLOWED[targetScope].has(op)) {
      return { ok: false, error: `unauthorized filesystem ${op} for target scope` };
    }

    return { ok: true, path: resolvedTarget, root: rootAuth.path, scope: targetScope };
  }

  /**
   * Authorize a two-ended filesystem operation (e.g. `fs:rename`) by verifying
   * both `fromRel` and `toRel` against nested internal/restricted scopes.
   */
  async authorizeFsRename(
    rawRoot: unknown,
    fromRel: unknown,
    toRel: unknown,
    webContentsId?: number
  ): Promise<{ ok: true; root: string; from: string; to: string } | AuthFailure> {
    const fromAuth = await this.authorizeFsTarget(rawRoot, fromRel, 'write', webContentsId);
    if (!fromAuth.ok) return fromAuth;
    const toAuth = await this.authorizeFsTarget(rawRoot, toRel, 'write', webContentsId);
    if (!toAuth.ok) return toAuth;
    return {
      ok: true,
      root: fromAuth.root ?? '',
      from: fromAuth.path,
      to: toAuth.path
    };
  }

  async authorizeGitCwd(rawCwd: unknown, op: GitOp, webContentsId?: number): Promise<AuthResult> {
    const real = await this.resolveInputPath(rawCwd, webContentsId);
    if (!real) return { ok: false, error: 'unauthorized git working directory' };
    const scope = await this.classifyCanonical(real, webContentsId);
    if (!scope || !GIT_ALLOWED[scope].has(op)) {
      return { ok: false, error: `unauthorized git ${op} for scope` };
    }
    return { ok: true, path: real, scope };
  }

  async authorizeAbsPath(rawPath: unknown, op: AbsOp, webContentsId?: number): Promise<AuthResult> {
    const real = await this.resolveInputPath(rawPath, webContentsId);
    if (!real) return { ok: false, error: 'unauthorized absolute path' };
    const scope = await this.classifyCanonical(real, webContentsId);
    if (!scope || !ABS_ALLOWED[scope].has(op)) {
      return { ok: false, error: `unauthorized ${op} for path` };
    }
    return { ok: true, path: real, scope };
  }

  private getRawBundledSkillDirs(): string[] {
    const out: string[] = [];
    const single = this.sources.bundledSkillsDir?.();
    if (single) out.push(single);
    for (const d of this.sources.bundledSkillsDirs?.() ?? []) {
      if (d) out.push(d);
    }
    return out;
  }

  /**
   * Restrict `skills:reveal` strictly to canonical bundled skill directories
   * (Munder Difflin `skillsResourceDir` and canonical FAES skills dir) and their
   * descendants. Rejects arbitrary registered projects, sibling directories,
   * UNC paths, internal paths, and traversal/symlink escapes.
   */
  async authorizeSkillReveal(rawPath: unknown, webContentsId?: number): Promise<AuthResult> {
    const bundledRealDirs: string[] = [];
    for (const raw of this.getRawBundledSkillDirs()) {
      if (isDeviceNamespacePath(raw) || isUncPath(raw)) continue;
      const real = await this.canonicalizeFn(raw, { allowUnc: false, platform: this.platform });
      if (real) bundledRealDirs.push(real);
    }
    if (bundledRealDirs.length === 0) return { ok: false, error: 'skills directory unavailable' };

    const auth = await this.authorizeAbsPath(rawPath, 'reveal', webContentsId);
    if (
      !auth.ok ||
      auth.scope !== 'skills' ||
      !bundledRealDirs.some((bundledReal) => isSameOrInsideCanonical(bundledReal, auth.path, this.platform))
    ) {
      return { ok: false, error: 'outside a managed skills directory' };
    }
    return auth;
  }

  /**
   * Trusted provenance check for registering a project root.
   * Requires either:
   * - an active `dialog:chooseFolder` grant for the mandatory `webContentsId`, OR
   * - an existing project root (`registeredRepos` or `<harnessHome>/projects/<name>`).
   * Never allows registering `internal`, `harnessHome`, `hive`, `palace`, or containers.
   */
  async authorizeProjectRegistration(rawPath: unknown, webContentsId?: number): Promise<AuthResult> {
    if (typeof rawPath !== 'string' || !rawPath.trim() || rawPath.includes('\0')) {
      return { ok: false, error: 'invalid project path' };
    }
    if (isDeviceNamespacePath(rawPath)) return { ok: false, error: 'device paths are not allowed' };
    const expanded = expandUserTilde(rawPath);
    if (!isAbsoluteForPlatform(expanded, this.platform)) return { ok: false, error: 'project path must be absolute' };

    const real = await this.canonicalizeFn(expanded, { allowUnc: true, platform: this.platform });
    if (!real) return { ok: false, error: 'project path does not exist' };

    const internalRoots = await this.getInternalRoots();
    if (internalRoots.some((r) => isSameOrInsideCanonical(r, real, this.platform))) {
      return { ok: false, error: 'cannot register internal application directory' };
    }

    const home = this.sources.harnessHome();
    if (home) {
      const homeReal = await this.canonicalizeFn(home, { platform: this.platform });
      if (homeReal) {
        const normReal = normalizeForCompare(real, this.platform);
        const forbiddenExact = [
          homeReal,
          join(homeReal, 'projects'),
          join(homeReal, 'worktrees'),
          join(homeReal, 'hive'),
          join(homeReal, 'palace')
        ];
        if (forbiddenExact.some((f) => normalizeForCompare(f, this.platform) === normReal)) {
          return { ok: false, error: 'cannot register harness system directory as a project' };
        }
      }
    }

    if (isValidWebContentsId(webContentsId) && this.dialogGrants.has(real, webContentsId)) {
      return { ok: true, path: real, scope: 'projects' };
    }

    const scope = await this.classifyCanonical(real, webContentsId);
    if (scope === 'projects') {
      return { ok: true, path: real, scope: 'projects' };
    }

    return { ok: false, error: 'project registration requires user selection via folder dialog' };
  }

  /**
   * Validate an agent's requested `cwd` at spawn time (`pty:spawn`).
   * Must reside in an approved `projects` or `worktrees` scope, or have an
   * active `dialog:chooseFolder` grant for the mandatory `webContentsId`.
   */
  async authorizeAgentCwd(rawCwd: unknown, webContentsId?: number): Promise<AuthResult> {
    const real = await this.resolveInputPath(rawCwd, webContentsId);
    if (!real) return { ok: false, error: 'unauthorized agent working directory' };
    const scope = await this.classifyCanonical(real, webContentsId);
    if (scope === 'projects' || scope === 'worktrees') {
      return { ok: true, path: real, scope };
    }
    if (scope === 'dialog' && isValidWebContentsId(webContentsId)) {
      return { ok: true, path: real, scope };
    }
    return { ok: false, error: 'agent cwd must be within an approved project or worktree' };
  }
}
