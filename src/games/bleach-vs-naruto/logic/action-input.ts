// Bits in the online movie's local control word (both seats use WASD).
const controls = new Map([["KeyA",128],["KeyD",64],["KeyK",16],["KeyL",8],["KeyJ",32],["KeyU",4],["KeyI",2],["KeyO",1]]);

export class ActionInput {
  private sampled = -Infinity;
  private frame = 0;
  private keys = 0;

  private pending = new Map<number,number>();

  reset() {
    this.sampled = -Infinity;
    this.pending.clear();
  }

  sample(frame: number, keys: number, now: number) {
    this.frame = frame;
    // A sample queued before keydown can arrive after the synchronous edge.
    // Keep that bit until the movie observes it, at most two polls for a tap.
    for (const [bit,until] of this.pending) {
      if ((keys & bit) || now >= until) this.pending.delete(bit);
      else keys |= bit;
    }
    this.keys = keys;
    this.sampled = now;
    return keys;
  }

  // Send a rising edge between movie polls. The next normal sample remains
  // authoritative for held keys and releases. Never advance the movie's ACK.
  press(code: unknown, now: number) {
    const bit = typeof code === "string" && controls.get(code);
    if (!bit || !this.frame || now - this.sampled > 50 || (this.keys & bit)) return;
    // Defer direction reversals to the engine instead of sending both directions.
    if ((bit===64 && (this.keys & 128)) || (bit===128 && (this.keys & 64))) return;
    this.pending.set(bit, now + 67);
    this.keys |= bit;
    return [this.frame, this.keys] as const;
  }
}
