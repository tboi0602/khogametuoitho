/** Decode once per mixer. Even a slow download must never play a blast late. */
export function quarryBlast() {
  let buffer: AudioBuffer | undefined;
  let loading = false;
  let last = -1;

  function preload(ctx: AudioContext) {
    if (buffer || loading) return;
    loading = true;
    void fetch("/games/lat-dat/audio/quarry-blast.mp3")
      .then((response) => {
        if (!response.ok) throw new Error("Missing quarry sound");
        return response.arrayBuffer();
      })
      .then((bytes) => ctx.decodeAudioData(bytes))
      .then((decoded) => {
        buffer = decoded;
      })
      .catch(() => {
        // Keep the procedural fallback and retry on the next round.
        loading = false;
      });
  }

  function play(ctx: AudioContext, out: AudioNode, level: number) {
    if (ctx.currentTime - last < 0.085) return true;
    last = ctx.currentTime;
    if (!buffer) return false;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 0.96 + Math.random() * 0.07;
    const volume = ctx.createGain();
    volume.gain.value = level;
    source.connect(volume).connect(out);
    source.start();
    return true;
  }
  return { preload, play };
}
