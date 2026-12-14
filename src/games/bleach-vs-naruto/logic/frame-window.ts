// The movie accepts exactly twelve future frames. Stage any excess in JS
// until the engine confirms consumption. Never reorder or skip an input.
export const ENGINE_WINDOW = 12;
export const STREAM_WINDOW = 22;
export class FrameWindow {
  private engine = 0;
  private next = 0;
  private queue: Array<{ frame: number; deliver: () => void }> = [];

  reset() {
    this.engine = this.next = 0;
    this.queue.length = 0;
  }
  push(frame: number, deliver: () => void) {
    if (frame !== this.next || ((frame - this.engine) & 65535) >= STREAM_WINDOW) return false;
    this.next = (frame + 1) & 65535;
    this.queue.push({ frame, deliver });
    this.flush();
    return true;
  }
  consumed(frame: number) {
    // Buffered frames are still in JS. The movie cannot have consumed them.
    const delivered = this.queue[0]?.frame ?? this.next;
    if (((frame - this.engine) & 65535) > ((delivered - this.engine) & 65535)) return;
    this.engine = frame;
    this.flush();
  }
  private flush() {
    while (this.queue.length && ((this.queue[0].frame - this.engine) & 65535) < ENGINE_WINDOW) {
      this.queue.shift()!.deliver();
    }
  }
}
