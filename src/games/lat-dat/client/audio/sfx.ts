/** Small synthesised sound set (no audio files): grab, release, thud, checkpoint, finish, plus soft wind. */
export function createSfx() {
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  let wind: AudioBufferSourceNode | null = null;

  function ensure() {
    if (typeof window === "undefined" || typeof AudioContext === "undefined") return null;
    if (!context) {
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.7;
      master.connect(context.destination);
      startWind(context, master);
    }
    if (context.state === "suspended") void context.resume();
    return context;
  }

  function noiseBuffer(ctx: AudioContext, seconds: number) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function startWind(ctx: AudioContext, out: AudioNode) {
    wind = ctx.createBufferSource();
    wind.buffer = noiseBuffer(ctx, 3);
    wind.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 380;
    const gain = ctx.createGain();
    gain.gain.value = 0.05;
    wind.connect(filter).connect(gain).connect(out);
    wind.start();
  }

  function tone(freq: number, duration: number, volume: number, type: OscillatorType = "sine", delay = 0) {
    const ctx = ensure();
    if (!ctx || !master) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  return {
    /** Call from a user gesture so browsers allow audio. */
    unlock: () => void ensure(),
    grab: () => tone(520, 0.08, 0.12, "triangle"),
    release: () => tone(330, 0.07, 0.06, "triangle"),
    thud(strength: number) {
      const ctx = ensure();
      if (!ctx || !master) return;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(ctx, 0.25);
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 180 + strength * 40;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(Math.min(0.5, 0.08 * strength), ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.22);
      src.connect(filter).connect(gain).connect(master);
      src.start();
    },
    checkpoint: () => [523, 659, 784].forEach((f, i) => tone(f, 0.35, 0.1, "sine", i * 0.09)),
    finish: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.6, 0.12, "triangle", i * 0.12)),
    dispose() {
      wind?.stop();
      void context?.close();
      context = null;
    },
  };
}
