// One ordered stream per seat. Upper six bits acknowledge movement prediction.
type Change = { keys: number; due: number };
class Seat {
  ack = -1;
  keys = 0;
  changes: Change[] = [];
  rtt = 0;
  jitter = 0;

  sample(ms: number) {
    if (this.rtt) this.jitter += (Math.abs(ms - this.rtt) - this.jitter) / 4;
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
      tail.due = due;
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
  private hashes = new Map<number, [number, number]>();

  // Balance both legs using RTT/2 estimates. Never trust a client's timestamp.
  compensation(side: number) {
    return Math.min(75, Math.max(0, (this.seats[1-side].rtt - this.seats[side].rtt) / 2));
  }

  input(side: number, frame: number, keys: number, now: number) {
    const seat = this.seats[side];
    const behind = (this.next - frame) & 65535;
    if (behind > 12 || (seat.ack < 0 && frame !== 0) ||
        (seat.ack >= 0 && behind > ((this.next - seat.ack) & 65535))) return false;
    // Both initial samples are already gated on the slower loader. Adding
    // one-way compensation here would push one seat to the second tick.
    const first = seat.ack < 0;
    seat.ack = frame;
    seat.enqueue(keys, first ? now : now + this.compensation(side));
    return true;
  }

  tick(now: number) {
    const budget = Math.max(...this.seats.map(s => s.rtt + 2 * s.jitter));
    const limit = Math.min(12, Math.max(4, Math.ceil(budget * 30 / 1000) + 2));
    if (this.seats.some(s => s.ack < 0 || ((this.next - s.ack) & 65535) >= limit)) return null;
    const frame = this.next;
    this.next = (frame + 1) & 65535;
    return [frame, this.seats[0].take(now), this.seats[1].take(now)];
  }

  compare(side: number, frame: number, hash: number) {
    if (((this.next - frame) & 65535) > 12) return;
    const prior = this.hashes.get(frame);
    if (!prior) {
      if (this.hashes.size >= 4) this.hashes.clear();
      this.hashes.set(frame, [side, hash]);
    } else if (prior[0] !== side) {
      this.hashes.delete(frame);
      return prior[1] === hash;
    }
  }

  reset() {
    this.next = 0;
    this.hashes.clear();
    for (const s of this.seats) {
      s.ack = -1;
      s.keys = 0;
      s.changes.length = 0;
    }
  }
}
