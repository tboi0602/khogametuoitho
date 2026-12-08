import type { ClearEvent, State } from "../types";
import { HEIGHT, WIDTH } from "../types";

export type Garbage = { rows: number; hole: number; readyAt: number };
export const GARBAGE_DELAY = 1, GARBAGE_CAP = 8, MAX_PENDING = 40;

// First-release duel balance, kept separate from solo score. Full T doubles
// send four, Mini L/J doubles send one. No claim of TETR.IO's Surge ruleset.
export function attackLines(clear: Pick<ClearEvent,"lines" | "spin" | "combo" | "bonus" | "perfect">) {
  if (clear.lines === 0) return 0;
  if (clear.perfect) return 10;
  const base = clear.spin
    ? (clear.spin.mini ? [0, 0, 1, 2, 4] : [0, 2, 4, 6, 8])[clear.lines]
    : [0, 0, 1, 2, 4][clear.lines];
  const combo = Math.min(4, Math.floor(Math.max(0, clear.combo) / 2));
  return base + combo + (clear.bonus ? 1 : 0);
}

export function pendingRows(pending: readonly Garbage[]) {
  return pending.reduce((sum, packet) => sum + packet.rows, 0);
}

export function cancelGarbage(pending: Garbage[], attack: number) {
  let remaining = attack;
  while (remaining > 0 && pending.length) {
    const packet = pending[0];
    const count = Math.min(remaining, packet.rows);
    packet.rows -= count;
    remaining -= count;
    if (packet.rows === 0) pending.shift();
  }
  return remaining;
}

export function receiveGarbage(game: State, pending: Garbage[], now: number) {
  let risen = 0;
  while (pending.length && pending[0].readyAt <= now && risen < GARBAGE_CAP) {
    const packet = pending[0];
    const rows = Math.min(packet.rows, GARBAGE_CAP - risen);
    const overflow = game.board.slice(0, rows).some(row => row.some(Boolean));
    game.board.splice(0, rows);
    for (let i = 0; i < rows; i++) game.board.push(Array.from({ length: WIDTH }, (_, x) => x === packet.hole ? null : "G"));
    packet.rows -= rows;
    risen += rows;
    if (packet.rows === 0) pending.shift();
    if (overflow) { game.status = "lost"; break; }
  }
  if (game.board.length !== HEIGHT) throw new Error("Invalid garbage board height");
  return risen;
}
