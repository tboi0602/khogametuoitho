/** A recorded line placed on the clip: `at` is the video time where its sound starts. */
export type Cue = { buffer: AudioBuffer; at: number };
/** Where the clip's own sound is muted because someone dubs over it. */
export type Hush = { start: number; end: number };

const FADE = 0.04;

/**
 * Plays a clip with its original sound muted under each dubbed line and the recorded lines on top.
 * One mixer per video element: the browser lets an element feed Web Audio only once.
 */
export class DubMixer {
  private readonly original: GainNode;
  private readonly voices: GainNode;
  private playing: AudioBufferSourceNode[] = [];
  private cues: Cue[] = [];
  private hushes: Hush[] = [];
  private disposed = false;

  constructor(readonly video: HTMLVideoElement, readonly context: AudioContext, output: AudioNode) {
    this.original = context.createGain();
    this.voices = context.createGain();
    context.createMediaElementSource(video).connect(this.original).connect(output);
    this.voices.connect(output);
    video.addEventListener("pause", this.silence);
    video.addEventListener("seeking", this.silence);
  }

  set(cues: Cue[], hushes: Hush[]) { this.cues = cues; this.hushes = hushes; }

  /** Plays from `from` (seconds) and lines the recorded lines up with the picture. */
  async play(from = this.video.currentTime) {
    if (this.disposed) return;
    if (this.context.state === "suspended") await this.context.resume();
    if (Math.abs(this.video.currentTime - from) > 0.01) {
      this.video.currentTime = from;
      await new Promise(resolve => this.video.addEventListener("seeked", resolve, { once: true }));
    }
    await this.video.play();
    this.schedule();
  }

  pause() { this.video.pause(); }

  private schedule() {
    this.silence();
    const now = this.context.currentTime;
    const base = now - this.video.currentTime;
    const position = this.video.currentTime;
    const gain = this.original.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(this.hushes.some(h => position >= h.start && position < h.end) ? 0 : 1, now);
    for (const hush of this.hushes) {
      if (hush.end <= position) continue;
      if (hush.start > position) {
        gain.setValueAtTime(1, base + hush.start - FADE);
        gain.linearRampToValueAtTime(0, base + hush.start);
      }
      gain.setValueAtTime(0, base + hush.end);
      gain.linearRampToValueAtTime(1, base + hush.end + FADE);
    }
    for (const cue of this.cues) {
      const end = cue.at + cue.buffer.duration;
      if (end <= position) continue;
      const source = this.context.createBufferSource();
      source.buffer = cue.buffer;
      source.connect(this.voices);
      const skip = Math.max(0, position - cue.at);
      source.start(base + cue.at + skip, skip);
      this.playing.push(source);
    }
  }

  private silence = () => {
    for (const source of this.playing) { try { source.stop(); } catch { /* already ended */ } }
    this.playing = [];
    this.original.gain.cancelScheduledValues(this.context.currentTime);
    this.original.gain.setValueAtTime(1, this.context.currentTime);
  };

  dispose() {
    this.disposed = true;
    this.silence();
    this.video.removeEventListener("pause", this.silence);
    this.video.removeEventListener("seeking", this.silence);
  }
}
