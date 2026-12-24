import type { PlayerId } from "@/core/game/contracts";
import { sliceEnd, type InkLog } from "./ink-log";
import { chainFor } from "./rotation";
import type { DrawingDelta, RelayState } from "./types";

/** Drawing data per snapshot. Snapshots repeat until everything is confirmed. */
const SNAPSHOT_INK_BYTES = 24_000;

export const drawingId = (chain: number, entry: number) => `${chain}:${entry}`;

/** Drawings a player may see now, in the order they are needed. */
export function visibleDrawings(state: RelayState, playerId: PlayerId): { id: string; ink: InkLog }[] {
  if (state.phase === "guess") {
    const seat = state.players.findIndex((p) => p.id === playerId);
    if (seat < 0) return [];
    const chain = chainFor(seat, state.step, state.players.length);
    const entry = state.chains[chain].entries[state.step - 1];
    return entry?.kind === "drawing" ? [{ id: drawingId(chain, state.step - 1), ink: entry.ink }] : [];
  }
  if (state.phase !== "recap" && state.phase !== "final") return [];
  return state.chains.flatMap((chain, c) =>
    chain.entries.flatMap((entry, e) => entry.kind === "drawing" ? [{ id: drawingId(c, e), ink: entry.ink }] : []));
}

export function drawingDeltas(state: RelayState, playerId: PlayerId): DrawingDelta[] {
  const have = state.delivered[playerId] ?? {};
  const out: DrawingDelta[] = [];
  let budget = SNAPSHOT_INK_BYTES;
  for (const { id, ink } of visibleDrawings(state, playerId)) {
    const total = ink.ops.length;
    const base = Math.min(have[id] ?? 0, total);
    if (base === total) continue;
    const end = sliceEnd(ink, base, budget);
    out.push({ id, base, items: ink.ops.slice(base, end), total });
    for (let i = base; i < end; i++) budget -= ink.costs[i];
    if (budget <= 0 || end < total) break;
  }
  return out;
}

export function isMissingInk(state: RelayState, playerId: PlayerId): boolean {
  const have = state.delivered[playerId] ?? {};
  return visibleDrawings(state, playerId).some(({ id, ink }) => (have[id] ?? 0) < ink.ops.length);
}

/** Record what a player really holds. Returns true if they still need data. */
export function confirmDelivery(state: RelayState, playerId: PlayerId, items: [string, number][]): boolean {
  const totals = new Map(visibleDrawings(state, playerId).map(({ id, ink }) => [id, ink.ops.length]));
  const have = (state.delivered[playerId] ??= {});
  for (const [id, count] of items) {
    const total = totals.get(id);
    if (total !== undefined) have[id] = Math.min(count, total);
  }
  return isMissingInk(state, playerId);
}
