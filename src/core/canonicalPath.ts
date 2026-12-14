import { lstat, realpath } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';

export interface CanonicalPathOptions {
  /** Allow `\\server\share` UNC paths (only for explicitly registered network projects). */
  allowUnc?: boolean;
  /** Override platform for deterministic cross-platform tests. */
  platform?: NodeJS.Platform;
}

/**
 * True for Windows device / extended-length namespaces (`\\?\...`, `\\.\...`,
 * `//?/...`, `//./...`). Always refused — these bypass Win32 path normalization
 * and can address raw volumes or devices.
 */
export function isDeviceNamespacePath(p: string): boolean {
  if (typeof p !== 'string') return false;
  return /^[\\/]{2}[?.][\\/]/.test(p);
}

/**
 * True for UNC network share paths (`\\server\share` or `//server/share`) that
 * are not device namespaces.
 */
export function isUncPath(p: string): boolean {
  if (typeof p !== 'string') return false;
  if (isDeviceNamespacePath(p)) return false;
  return /^[\\/]{2}[^\\/]/.test(p);
}

/**
 * Strip trailing separators while preserving filesystem roots (`/` on POSIX,
 * `C:\` on Windows, `\\server\share` on UNC).
 */
function stripTrailingSep(p: string, sepChar: string): string {
  if (p.length <= 1) return p;
  if (sepChar === '\\') {
    // Preserve drive root `c:\`
    if (/^[a-zA-Z]:\\$/.test(p)) return p;
    return p.replace(/\\+$/, '') || p;
  }
  return p.replace(/\/+$/, '') || '/';
}

/**
 * Normalize a path into a canonical comparison key.
 *
 * - On `win32`: converts `/` to `\`, lowercases for case-insensitive volume
 *   semantics, and strips redundant trailing backslashes (preserving `c:\`).
 * - On POSIX: preserves case and strips redundant trailing `/` (preserving `/`).
 *
 * Note: This is a string-normalization helper for already-canonicalized paths
 * (from `realpath`). Never use it alone without filesystem canonicalization.
 */
export function normalizeForCompare(p: string, platform: NodeJS.Platform = process.platform): string {
  if (platform === 'win32') {
    const unified = p.replace(/\//g, '\\').toLowerCase();
    const uncLead = unified.startsWith('\\\\') ? '\\\\' : '';
    const collapsed = uncLead + unified.slice(uncLead.length).replace(/\\{2,}/g, '\\');
    return stripTrailingSep(collapsed, '\\');
  }
  const collapsed = p.replace(/\/{2,}/g, '/');
  return stripTrailingSep(collapsed, '/');
}

/**
 * True if `childCanonical` is equal to or strictly inside `parentCanonical`.
 * Both inputs must already be resolved/canonicalized paths.
 * Uses separator-bounded prefix matching so `/repo-evil` never matches `/repo`,
 * and `c:\Repo` matches `C:\repo\file.txt` on Windows.
 */
export function isSameOrInsideCanonical(
  parentCanonical: string,
  childCanonical: string,
  platform: NodeJS.Platform = process.platform
): boolean {
  if (!parentCanonical || !childCanonical) return false;
  const sepChar = platform === 'win32' ? '\\' : '/';
  const parent = normalizeForCompare(parentCanonical, platform);
  const child = normalizeForCompare(childCanonical, platform);
  if (child === parent) return true;
  const prefix = parent.endsWith(sepChar) ? parent : `${parent}${sepChar}`;
  return child.startsWith(prefix);
}

async function nativeRealpath(p: string): Promise<string> {
  const rp = realpath as typeof realpath & { native?: typeof realpath };
  const fn = typeof rp.native === 'function' ? rp.native : realpath;
  return fn(p);
}

/**
 * Canonicalize an existing path on disk using `realpath.native`.
 * Returns `null` if the path is invalid, contains null bytes, is a device
 * namespace, is a disallowed UNC path, or does not exist.
 */
export async function canonicalizeExisting(
  p: string,
  opts: CanonicalPathOptions = {}
): Promise<string | null> {
  if (typeof p !== 'string' || !p.trim() || p.includes('\0')) return null;
  if (isDeviceNamespacePath(p)) return null;
  if (!opts.allowUnc && isUncPath(p)) return null;
  if (!isAbsolute(p)) return null;
  try {
    const real = await nativeRealpath(p);
    if (isDeviceNamespacePath(real)) return null;
    if (!opts.allowUnc && isUncPath(real)) return null;
    return real;
  } catch {
    return null;
  }
}

/**
 * Canonicalize `p`, which may not exist yet (e.g., pending file/folder creation),
 * by resolving the deepest existing ancestor via `realpath.native` and
 * re-attaching the non-existent tail.
 *
 * Refuses dangling symlinks/junctions (where `realpath` throws `ENOENT` but
 * `lstat` reveals a symbolic link), device namespaces, and disallowed UNC paths.
 */
export async function canonicalizePending(
  p: string,
  opts: CanonicalPathOptions = {}
): Promise<string | null> {
  if (typeof p !== 'string' || !p.trim() || p.includes('\0')) return null;
  if (isDeviceNamespacePath(p)) return null;
  if (!opts.allowUnc && isUncPath(p)) return null;
  if (!isAbsolute(p)) return null;

  let probe = resolve(p);
  if (isDeviceNamespacePath(probe)) return null;
  if (!opts.allowUnc && isUncPath(probe)) return null;

  const tail: string[] = [];
  for (;;) {
    try {
      const real = await nativeRealpath(probe);
      if (isDeviceNamespacePath(real)) return null;
      if (!opts.allowUnc && isUncPath(real)) return null;
      return tail.length ? join(real, ...tail) : real;
    } catch (e) {
      if ((e as NodeJS.ErrnoException)?.code !== 'ENOENT') return null;
      // Refuse dangling symlinks/junctions at any missing component.
      try {
        if ((await lstat(probe)).isSymbolicLink()) return null;
      } catch {
        // Truly absent — keep walking up.
      }
      const parent = dirname(probe);
      if (parent === probe) return null;
      tail.unshift(basename(probe));
      probe = parent;
    }
  }
}
