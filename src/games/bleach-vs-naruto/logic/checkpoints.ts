// State before a tick: round, time, then HP, qi, x, y for each fighter.
export function validState(state: unknown): state is number[] {
  return Array.isArray(state) && state.length === 10 &&
    state.every(v => Number.isFinite(v) && Math.abs(v) <= 100000) &&
    Number.isInteger(state[0]) && state[0] >= 0 && state[0] <= 255 &&
    Number.isInteger(state[1]) && Math.abs(state[1]) <= 32767 &&
    state[2] <= 10000 && state[6] <= 10000;
}

function differs(a: number[], b: number[]) {
  return a.some((v,i) => Math.abs(v - b[i]) > (i < 2 ? 0 : 0.05));
}

export class Checkpoints {
  private samples = new Map<number, { side: number; state: number[] }>();
  private boundary = -1;
  private since = 0;
  private correction?: number[];

  observe(side: number, frame: number, state: unknown, next: number) {
    if (!Number.isInteger(frame) || frame <= 0 || frame > 65535 || frame % 10 ||
        ((next - frame) & 65535) > 12 || !validState(state)) return;
    const other = this.samples.get(frame);
    if (!other) {
      if (this.samples.size >= 4) this.samples.delete(this.samples.keys().next().value!);
      this.samples.set(frame, { side, state });
      return;
    }
    if (other.side === side) return;
    this.samples.delete(frame);
    const [a,b] = side === 0 ? [state,other.state] : [other.state,state];
    if (a[0] !== b[0]) return;
    if (frame === this.boundary) {
      // Neither peer is the host of simulation. Reconcile each fighter from
      // that seat's confirmed values, never projected display coordinates.
      this.correction = differs(a,b) ? [a[0], Math.min(a[1],b[1]), ...a.slice(2,6), ...b.slice(6)] : [];
    } else if (this.boundary < 0 && differs(a,b)) {
      // Never apply an old snapshot over newer actions already in flight.
      const future = (Math.floor(next / 10) + 1) * 10;
      this.boundary = future > 65535 ? 10 : future;
    }
  }

  // null gates only a repair tick. Normal ticks never wait for snapshots.
  before(frame: number, now: number): number[] | null {
    // A one-sided report must never match the same 16-bit number next lap.
    // Keep any pending repair at tick 10, which may straddle the wrap.
    if (frame === 0) this.samples.clear();
    if (frame !== this.boundary) return [];
    if (!this.correction) {
      if (!this.since) this.since = now;
      if (now - this.since < 350) return null;
    }
    const state = this.correction ?? [];
    this.boundary = -1;
    this.since = 0;
    this.correction = undefined;
    return state;
  }
}

export function statePacket(frame: number, state: number[]) {
  const bytes = new Uint8Array(38);
  const view = new DataView(bytes.buffer);
  bytes[0] = 10;
  view.setUint16(1,frame);
  bytes[3] = state[0];
  view.setInt16(4,state[1]);
  for (let i = 0; i < 8; i++) view.setFloat32(6 + 4*i,state[2+i]);
  return ["FRAME", ...bytes];
}
