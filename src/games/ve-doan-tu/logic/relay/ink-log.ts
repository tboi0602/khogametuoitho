import { MAX_OPS_PER_TURN, type Op } from "../canvas-ops";

/** Far above a detailed drawing; bounds what a match keeps in memory. */
export const MAX_DRAWING_BYTES = 200_000;

export type InkLog = { ops: Op[]; costs: number[]; bytes: number };

export const createInkLog = (): InkLog => ({ ops: [], costs: [], bytes: 0 });

export const opCost = (op: Op): number => JSON.stringify(op).length + 1;

/**
 * Append one op. Client and authority share this rule, so both stop at the
 * same op when a drawing is full.
 */
export function appendOp(log: InkLog, op: Op): boolean {
  if (log.ops.length >= MAX_OPS_PER_TURN) return false;
  const cost = opCost(op);
  if (log.bytes + cost > MAX_DRAWING_BYTES) return false;
  log.ops.push(op);
  log.costs.push(cost);
  log.bytes += cost;
  return true;
}

/** End index of a slice starting at `from` that fits `budget` (always ≥ 1 op). */
export function sliceEnd(log: InkLog, from: number, budget: number, maxOps = Infinity): number {
  let end = from;
  let used = 0;
  while (end < log.ops.length && end - from < maxOps) {
    if (end > from && used + log.costs[end] > budget) break;
    used += log.costs[end++];
  }
  return end;
}
