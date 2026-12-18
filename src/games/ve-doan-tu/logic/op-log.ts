export type Delta<T> = {
  base: number;
  items: readonly T[];
  total: number;
};

/**
 * Slice items from `acked` (clamped to `[0, list.length]`) up to `list.length`.
 * If `acked > list.length` (e.g., new turn reset the log), base resets to 0.
 */
export function sliceDelta<T>(list: readonly T[], acked: number): Delta<T> {
  const total = list.length;
  const base = acked >= 0 && acked <= total ? acked : 0;
  return {
    base,
    items: base === total ? [] : list.slice(base),
    total,
  };
}

/**
 * Apply an incoming delta to a local append-only buffer.
 * Returns `{ next, needsResync }`.
 * - If `delta.total < local.length`, a new turn cleared the log -> replaces buffer if `delta.base === 0`.
 * - If `delta.base > local.length`, packets were dropped -> `needsResync = true`.
 * - If `delta.base <= local.length`, appends only the unseen suffix (idempotent against duplicates).
 */
export function applyDelta<T>(
  local: readonly T[],
  delta: Delta<T>,
): { next: T[]; needsResync: boolean } {
  // New turn / log reset
  if (delta.total < local.length) {
    if (delta.base === 0) {
      return { next: [...delta.items], needsResync: false };
    }
    return { next: [], needsResync: true };
  }
  // Gap detected
  if (delta.base > local.length) {
    return { next: [...local], needsResync: true };
  }
  const overlap = local.length - delta.base;
  if (overlap >= delta.items.length) {
    return { next: [...local], needsResync: false };
  }
  return {
    next: [...local, ...delta.items.slice(overlap)],
    needsResync: false,
  };
}
