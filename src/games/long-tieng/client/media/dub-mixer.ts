/** A recorded line placed on the clip: `at` is the video time where its sound starts. */
export type Cue = { buffer: AudioBuffer; at: number };
/** A stretch of the clip that someone dubbed. */
export type Hush = { start: number; end: number };

/**
 * What plays alongside the picture.
 * - `cues`: the recorded lines.
 * - `hushes`: where someone dubbed. The clip's own sound plays everywhere else, and is off
 *   inside these, where the background music (if any) plays under the recorded line instead.
 * - `bed`: background music the host uploaded, lined up with the start of the clip.
 * - `original`: with no hushes, whether the clip's own sound plays at all ("Xem" and shrinking
 *   a video keep it; recording turns it off).
 */
export type Mix = { cues?: Cue[]; hushes?: Hush[]; bed?: AudioBuffer | null; original?: boolean };

const FADE = 0.04;

/** Joins stretches that touch or overlap, so lines said at once hush the clip as one. */
export function mergeHushes(hushes: readonly Hush[]): Hush[] {
  const merged: Hush[] = [];
  for (const h of [...hushes].sort((a, b) => a.start - b.start)) {
    const last = merged.at(-1);
    if (last && h.start <= last.end + FADE) last.end = Math.max(last.end, h.end);
    else merged.push({ ...h });
  }
  return merged;
}

/** One mixer per video element: the browser lets an element feed Web Audio only once. */
export class DubMixer {
  private readonly original: GainNode;
  private readonly voices: GainNode;
  private readonly music: GainNode;
  private playing: AudioBufferSourceNode[] = [];
  private mix: Required<Mix> = { cues: [], hushes: [], bed: null, original: true };
  private disposed = false;

  constructor(readonly video: HTMLVideoElement, readonly context: AudioContext, output: AudioNode) {
    this.original = context.createGain();
    this.voices = context.createGain();
    this.music = context.createGain();
    context.createMediaElementSource(video).connect(this.original).connect(output);
    this.voices.connect(output);
    this.music.connect(output);
    video.addEventListener("pause", this.silence);
    video.addEventListener("seeking", this.silence);
  }

  set(mix: Mix) {
    this.mix = { cues: mix.cues ?? [], hushes: mergeHushes(mix.hushes ?? []), bed: mix.bed ?? null, original: mix.original ?? false };
    this.rest();
  }

  /** Volumes while nothing is scheduled: at the current spot of a paused clip. */
  private rest() {
    const now = this.context.currentTime;
    const inside = this.inside(this.video.currentTime);
    for (const gain of [this.original.gain, this.music.gain]) gain.cancelScheduledValues(now);
    this.original.gain.setValueAtTime(this.mix.hushes.length ? (inside ? 0 : 1) : this.mix.original ? 1 : 0, now);
    this.music.gain.setValueAtTime(this.mix.hushes.length && !inside ? 0 : 1, now);
  }

  private inside(time: number) { return this.mix.hushes.some(h => time >= h.start && time < h.end); }

  /** Plays from `from` (seconds) and lines the recorded lines and the music up with the picture. */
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
    const position = this.video.currentTime;
    const base = this.context.currentTime - position;
    // The clip's own sound fades out over each dubbed stretch while the music fades in, and back.
    for (const hush of this.mix.hushes) {
      if (hush.end <= position) continue;
      if (hush.start > position) this.fade(base + hush.start, 0, 1);
      this.fade(base + hush.end, 1, 0);
    }
    if (this.mix.bed) this.start(this.mix.bed, this.music, base, 0, position);
    for (const cue of this.mix.cues) this.start(cue.buffer, this.voices, base, cue.at, position);
  }

  private fade(at: number, original: number, music: number) {
    for (const [gain, to] of [[this.original.gain, original], [this.music.gain, music]] as const) {
      gain.setValueAtTime(1 - to, Math.max(this.context.currentTime, at - FADE));
      gain.linearRampToValueAtTime(to, Math.max(this.context.currentTime, at));
    }
  }

  /** Starts `buffer`, which belongs at clip time `at`, in step with the clip playing from `position`. */
  private start(buffer: AudioBuffer, into: GainNode, base: number, at: number, position: number) {
    if (at + buffer.duration <= position) return;
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.connect(into);
    const skip = Math.max(0, position - at);
    source.start(base + at + skip, skip);
    this.playing.push(source);
  }

  private silence = () => {
    for (const source of this.playing) { try { source.stop(); } catch { /* already ended */ } }
    this.playing = [];
    this.rest();
  };

  dispose() {
    this.disposed = true;
    this.silence();
    this.video.removeEventListener("pause", this.silence);
    this.video.removeEventListener("seeking", this.silence);
  }
}
