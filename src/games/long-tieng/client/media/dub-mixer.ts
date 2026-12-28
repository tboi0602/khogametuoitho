/** A recorded line placed on the clip: `at` is the video time where its sound starts. */
export type Cue = { buffer: AudioBuffer; at: number };

/**
 * What plays alongside the picture.
 * - `cues`: the recorded lines.
 * - `bed`: background music the host uploaded, from the start of the clip.
 * - `original`: whether the clip's own sound plays. Only "Xem" and shrinking a video keep it;
 *   the finished dub never has it, so no original voice is ever heard over the recordings.
 */
export type Mix = { cues?: Cue[]; bed?: AudioBuffer | null; original?: boolean };

/** One mixer per video element: the browser lets an element feed Web Audio only once. */
export class DubMixer {
  private readonly original: GainNode;
  private readonly voices: GainNode;
  private playing: AudioBufferSourceNode[] = [];
  private mix: Required<Mix> = { cues: [], bed: null, original: true };
  private disposed = false;

  constructor(readonly video: HTMLVideoElement, readonly context: AudioContext, output: AudioNode) {
    this.original = context.createGain();
    this.voices = context.createGain();
    context.createMediaElementSource(video).connect(this.original).connect(output);
    this.voices.connect(output);
    video.addEventListener("pause", this.silence);
    video.addEventListener("seeking", this.silence);
  }

  set(mix: Mix) {
    this.mix = { cues: mix.cues ?? [], bed: mix.bed ?? null, original: mix.original ?? false };
    this.original.gain.setValueAtTime(this.mix.original ? 1 : 0, this.context.currentTime);
  }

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
    if (this.mix.bed) this.start(this.mix.bed, base, 0, position);
    for (const cue of this.mix.cues) this.start(cue.buffer, base, cue.at, position);
  }

  /** Starts `buffer`, which belongs at clip time `at`, in step with the clip playing from `position`. */
  private start(buffer: AudioBuffer, base: number, at: number, position: number) {
    if (at + buffer.duration <= position) return;
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.voices);
    const skip = Math.max(0, position - at);
    source.start(base + at + skip, skip);
    this.playing.push(source);
  }

  private silence = () => {
    for (const source of this.playing) { try { source.stop(); } catch { /* already ended */ } }
    this.playing = [];
  };

  dispose() {
    this.disposed = true;
    this.silence();
    this.video.removeEventListener("pause", this.silence);
    this.video.removeEventListener("seeking", this.silence);
  }
}
