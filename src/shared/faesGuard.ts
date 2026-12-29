/**
 * Structured, redacted event emitted by the main process over `faes:guardBlocked`
 * when the opt-in FAES secret guard blocks an eligible `git commit` operation.
 * Never carries secret values, raw helper stdout/stderr, file contents, or env vars.
 */
export interface FaesGuardBlockedEvent {
  agentId: string;
  project?: string;
  timestamp: number;
  category: 'secret-guard';
  reason: string;
  operation: 'git-commit';
}

export const MAX_FAES_GUARD_EVENTS_PER_AGENT = 10;

/**
 * Append a `FaesGuardBlockedEvent` for an agent while deduplicating repeated
 * identical deliveries and capping stored history per agent.
 */
export function appendBoundedGuardEvent(
  existing: readonly FaesGuardBlockedEvent[] | undefined,
  next: FaesGuardBlockedEvent
): FaesGuardBlockedEvent[] {
  const list = existing ?? [];
  const isDuplicate = list.some(
    (e) =>
      e.agentId === next.agentId &&
      e.timestamp === next.timestamp &&
      e.reason === next.reason &&
      e.operation === next.operation
  );
  if (isDuplicate) return [...list];
  const updated = [...list, next];
  return updated.length > MAX_FAES_GUARD_EVENTS_PER_AGENT
    ? updated.slice(updated.length - MAX_FAES_GUARD_EVENTS_PER_AGENT)
    : updated;
}
