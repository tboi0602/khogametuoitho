import { cells, kicks, KINDS, type Kind } from "./pieces";
import { fits } from "./collision";
import { applyDrill } from "./drills";
import { detectSpin } from "./spins";
import { scoreClear } from "./scoring";
import { WIDTH, HIDDEN, HEIGHT, LOCK_DELAY, LOCK_RESETS, type State, type Piece, type Settings, type Action } from "./types";
export { fits, ghost } from "./collision";
export * from "./types";

function random(s: State) {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(s.rng ^ s.rng >>> 15, 1 | s.rng);
  t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}

function refill(s: State) {
  while (s.queue.length < 7) {
    const bag = [...KINDS];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(random(s) * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    s.queue.push(...bag);
  }
}

function spawn(s: State, kind?: Kind) {
  refill(s);
  s.active = { kind: kind ?? s.queue.shift()!, x: 3, y: HIDDEN, rotation: 0 };
  refill(s);
  s.gravity = 0;
  s.grounded = 0;
  s.resets = 0;
  s.lowest = s.active.y;
  s.rotation = null;
  if (!fits(s, s.active)) s.status = "lost";
}

export function createState(settings: Settings): State {
  const s: State = {
    board: Array.from({ length: HEIGHT }, () => Array<Kind | null>(WIDTH).fill(null)),
    active: { kind: "T", x: 3, y: HIDDEN, rotation: 0 },
    queue: [], held: null, heldUsed: false, status: "ready",
    elapsed: 0, gravity: 0, grounded: 0, resets: 0, lowest: HIDDEN,
    lines: 0, score: 0, pieces: 0, rng: settings.seed | 0, settings,
    rotation: null, combo: -1, backToBack: 0, lastClear: null,
  };
  spawn(s);
  if (settings.mode === "practice") applyDrill(s, settings.drill ?? "none");
  return s;
}

export type LockHandler = (state: State) => void;
function lock(s: State, onLock?: LockHandler) {
  const spin = detectSpin(s);
  const occupied = cells(s.active.kind, s.active.rotation).map(([x, y]) => [x + s.active.x, y + s.active.y]);
  for (const [x, y] of occupied) s.board[y][x] = s.active.kind;
  const remaining = s.board.filter(row => !row.every(Boolean));
  const cleared = HEIGHT - remaining.length;
  s.board = [...Array.from({ length: cleared }, () => Array<Kind | null>(WIDTH).fill(null)), ...remaining];
  s.lines += cleared;
  s.pieces++;
  s.lastClear = scoreClear(s, cleared, spin, cleared > 0 && s.board.every(row => row.every(cell => !cell)));
  s.score += s.lastClear.points;
  s.heldUsed = false;
  if (s.settings.mode === "sprint" && s.lines >= 40) { s.status = "won"; return; }
  if (occupied.every(([, y]) => y < HIDDEN)) { s.status = "lost"; return; }
  onLock?.(s);
  if (s.status === "lost") return;
  spawn(s);
}

function descended(s: State) {
  if (s.active.y > s.lowest) {
    s.lowest = s.active.y;
    s.resets = 0;
    s.grounded = 0;
  }
}

function adjust(s: State, p: Piece) {
  if (!fits(s, p)) return false;
  const wasGrounded = !fits(s, { ...s.active, y: s.active.y + 1 });
  s.active = p;
  if (wasGrounded && s.resets < LOCK_RESETS) { s.grounded = 0; s.resets++; }
  descended(s);
  return true;
}

function descend(s: State, rows: number, points: number) {
  let moved = 0;
  while (moved < rows && fits(s, { ...s.active, y: s.active.y + 1 })) {
    s.active.y++;
    moved++;
  }
  if (moved) {
    s.score += moved * points;
    s.rotation = null;
    s.gravity = 0;
    descended(s);
  }
  return moved;
}

export function act(s: State, action: Action, onLock?: LockHandler) {
  if (action === "restart") { Object.assign(s, createState(s.settings)); return; }
  if (action === "start" && (s.status === "ready" || s.status === "paused")) { s.status = "playing"; return; }
  if (action === "pause" && s.status === "playing") { s.status = "paused"; return; }
  if (s.status !== "playing") return;
  const p = s.active;
  if (action === "left" || action === "right") {
    if (adjust(s, { ...p, x: p.x + (action === "left" ? -1 : 1) })) s.rotation = null;
  }
  if (action === "cw" || action === "ccw" || action === "rotate180") {
    if (p.kind === "O") return;
    const halfTurn = action === "rotate180";
    const rotation = (p.rotation + (halfTurn ? 2 : action === "cw" ? 1 : 3)) % 4;
    const candidates = kicks(p.kind, p.rotation, rotation);
    for (let kick = 0; kick < candidates.length; kick++) {
      const [dx, dy] = candidates[kick];
      if (adjust(s, { ...p, rotation, x: p.x + dx, y: p.y + dy })) {
        s.rotation = { kick, halfTurn };
        break;
      }
    }
  }
  if (action === "down") descend(s, 1, 1);
  if (action === "sonic") descend(s, HEIGHT, 1);
  if (action === "drop") {
    descend(s, HEIGHT, 2);
    lock(s, onLock);
  }
  if (action === "hold" && !s.heldUsed) {
    const held = s.held;
    s.held = p.kind;
    spawn(s, held ?? undefined);
    s.heldUsed = true;
  }
}

export function gravityInterval(s: State) {
  return s.settings.mode !== "sprint" ? 1 : Math.max(.1, 1 - Math.floor(s.lines / 10) * .15);
}

export function step(s: State, dt: number, onLock?: LockHandler) {
  if (s.status !== "playing" || !Number.isFinite(dt) || dt <= 0) return;
  s.elapsed += dt;
  const interval = gravityInterval(s);
  s.gravity += dt;
  while (s.gravity >= interval) {
    s.gravity -= interval;
    if (fits(s, { ...s.active, y: s.active.y + 1 })) {
      s.active.y++;
      s.rotation = null;
      descended(s);
    }
  }
  if (fits(s, { ...s.active, y: s.active.y + 1 })) s.grounded = 0;
  else {
    s.grounded += dt;
    if (s.resets >= LOCK_RESETS || s.grounded + 1e-9 >= LOCK_DELAY) lock(s, onLock);
  }
}
