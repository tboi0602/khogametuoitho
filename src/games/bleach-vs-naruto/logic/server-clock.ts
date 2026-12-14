import { ENGINE_WINDOW, STREAM_WINDOW } from "./frame-window";
import { Checkpoints } from "./checkpoints";

// One ordered stream per seat. Upper six bits acknowledge movement prediction.
type Change = { keys: number; due: number };
class Seat {
  ack = -1;
  window = ENGINE_WINDOW;
  lastInput = -Infinity;
  keys = 0;
  changes: Change[] = [];
  rtt = 0;
  private variation = 0;
  private previous?: number;

  // Limit how far a stalled renderer can fall behind. This is an upper
  // bound only, never wait for the queue to fill before delivering a tick.
  lead() {
    if (this.previous === undefined) return this.window;
    const margin = Math.ceil((this.rtt + 2 * this.variation) * 30 / 1000);
    return Math.min(this.window, ENGINE_WINDOW + margin);
  }


  sample(ms: number) {
    if (ms < 0 || !Number.isFinite(ms)) return;
    if (this.previous !== undefined) {
      this.variation += (Math.abs(Math.min(350,ms)-this.previous)-this.variation)/4;
    }
    this.previous = Math.min(350,ms);
    if (ms > 350) return; // disregard loading stalls when balancing input
    this.rtt = this.rtt ? (3 * this.rtt + ms) / 4 : ms;
  }

  enqueue(keys: number, due: number) {
    const queue = this.changes;
    const tail = queue.at(-1);
    const mask = keys & 1023;
    const last = (tail?.keys ?? this.keys) & 1023;
    const prior = (queue.at(-2)?.keys ?? this.keys) & 1023;
    if (last === mask) {
      if (tail) tail.keys = keys;
      else this.keys = keys;
    } else if (tail && (prior & last) === prior && (last & mask) === last) {
      // Combine chords but preserve press/release/press edges.
      tail.keys = keys;
      // Adding a button must not postpone an already scheduled command.
      tail.due = Math.min(tail.due, due);
    } else {
      if (queue.length >= 12) queue.shift();
      queue.push({ keys, due });
    }
  }

  take(now: number) {
    if (this.changes.length && this.changes[0].due <= now) this.keys = this.changes.shift()!.keys;
    return this.keys;
  }
}

export class FightClock {
  readonly seats = [new Seat(), new Seat()];
  next = 0;
  checkpoints = new Checkpoints();

  // Balance input once using RTT/2 estimates. Never trust a client's timestamp.
  compensation(side: number) {
    const difference = this.seats[1-side].rtt - this.seats[side].rtt;
    // Small differences are normally scheduling noise. Do not postpone a
    // button by another tick while the two RTT estimates cross.
    return difference < 10 ? 0 : Math.min(16,difference/2);
  }

  input(side: number, frame: number, keys: number, now: number, buffered = false) {
    const seat = this.seats[side];
    const behind = (this.next - frame) & 65535;
    if (behind > seat.window || (seat.ack < 0 && frame !== 0) ||
        (seat.ack >= 0 && behind > ((this.next - seat.ack) & 65535))) return false;
    // Both initial samples are already gated on the slower loader. Adding
    // one-way compensation here would push one seat to the second tick.
    const first = seat.ack < 0;
    seat.ack = frame;
    seat.lastInput = now;
    if (buffered) seat.window = STREAM_WINDOW;
    seat.enqueue(keys, first ? now : now + this.compensation(side));
    return true;
  }

  // One shared deadline for both seats. An edge can borrow up to 22 ms
  // from the following interval, never an extra simulation step. Respect
  // pending compensation on either side and leave held inputs alone.
  wakeAt(deadline: number, last: number) {
    let wake = Math.max(deadline - 22, last + 11);
    let pressed = false;
    for (const seat of this.seats) {
      const change = seat.changes[0];
      if (!change || change.due > deadline) continue;
      if (change.keys & ~seat.keys & 1023) pressed = true;
      wake = Math.max(wake, change.due);
    }
    return pressed ? Math.min(deadline,wake) : deadline;
  }

  tick(now: number) {
    // A live client still samples controls while its renderer catches up.
    // Never extend the window for silent clients or older builds.
    if (this.seats.some(s => s.ack < 0 || ((this.next - s.ack) & 65535) >=
        (now - s.lastInput < 200 ? s.lead() : ENGINE_WINDOW))) return null;
    const state = this.checkpoints.before(this.next, now);
    if (!state) return null;
    const frame = this.next;
    this.next = (frame + 1) & 65535;
    return { frame, one: this.seats[0].take(now), two: this.seats[1].take(now), state };
  }

  reset() {
    this.next = 0;
    this.checkpoints = new Checkpoints();
    for (const s of this.seats) {
      s.ack = -1;
      s.window = ENGINE_WINDOW;
      s.lastInput = -Infinity;
      s.keys = 0;
      s.changes.length = 0;
    }
  }
}
