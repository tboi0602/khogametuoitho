// A short paper tap, generated locally so the game needs no audio download.
export function createCardSound() {
  let context: AudioContext | undefined;
  let clip: AudioBuffer | undefined;
  let resuming: Promise<void> | undefined;

  return {
    unlock() {
      try {
        context ??= new AudioContext();
        if (context.state === "suspended" && !resuming) {
          resuming = context.resume().catch(() => {}).finally(() => { resuming = undefined; });
        }
      } catch { /* Play remains available if audio is unsupported. */ }
    },
    async play() {
      if (resuming) await resuming;
      const output = context;
      if (output?.state !== "running") return;
      if (!clip) {
        const rate = output.sampleRate;
        clip = output.createBuffer(1, Math.ceil(rate * .09), rate);
        const samples = clip.getChannelData(0);
        let previousNoise = 0;
        for (let i = 0; i < samples.length; i++) {
          const time = i / rate;
          const noise = Math.random() * 2 - 1;
          const tap = Math.sin(time * 2 * Math.PI * 180) * Math.exp(-110 * time);
          const paper = (noise - previousNoise * .7) * Math.exp(-75 * time);
          samples[i] = Math.min(1, time * 2200) * (tap * .15 + paper * .1);
          previousNoise = noise;
        }
      }
      const source = output.createBufferSource();
      source.buffer = clip;
      source.connect(output.destination);
      source.onended = () => source.disconnect();
      source.start();
    },
    dispose() {
      const output = context;
      context = undefined;
      clip = undefined;
      if (output && output.state !== "closed") void output.close().catch(() => {});
    },
  };
}
