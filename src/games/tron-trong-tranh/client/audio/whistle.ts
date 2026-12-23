import type { Point } from "../../logic/maps/geometry";

export function whistleMix(from: Point, ear: Point, yaw: number) {
  const x = from.x - ear.x,
    z = from.z - ear.z,
    d = Math.hypot(x, z, from.y - ear.y);
  return {
    pan: Math.max(
      -1,
      Math.min(1, (x * Math.cos(yaw) + z * Math.sin(yaw)) / Math.max(1, d)),
    ),
    volume: 1 / (1 + (d / 9) ** 1.6),
  };
}

// A new voice per event lets two players whistle at the same time.
export function whistles() {
  let ctx: AudioContext | undefined, clip: Promise<AudioBuffer> | undefined;
  const playing = new Map<
    AudioBufferSourceNode,
    { point: Point; pan: StereoPannerNode; gain: GainNode }
  >();
  let listener: Point = { x: 0, y: 0, z: 0 },
    yaw = 0;
  function unlock() {
    if (typeof AudioContext === "undefined") return;
    const context = (ctx ??= new AudioContext());
    if (context.state === "suspended") void context.resume().catch(() => {});
    if (!clip) {
      clip = fetch("/games/tron-trong-tranh/audio/whistle.wav")
        .then((r) => r.arrayBuffer())
        .then((data) => context.decodeAudioData(data));
      void clip.catch(() => {
        clip = undefined;
      });
    }
  }
  function listen(ear: Point, angle: number) {
    listener = ear;
    yaw = angle;
    for (const { point, pan, gain } of playing.values()) {
      const mix = whistleMix(point, listener, yaw);
      pan.pan.setTargetAtTime(mix.pan, pan.context.currentTime, 0.018);
      gain.gain.setTargetAtTime(mix.volume, gain.context.currentTime, 0.018);
    }
  }
  let generation = 0;
  function stop() {
    generation++;
    for (const source of playing.keys()) source.stop();
    playing.clear();
  }
  async function play(point: Point) {
    const context = ctx,
      epoch = generation;
    if (!context || !clip) return;
    const buffer = await clip.catch(() => null);
    if (!buffer || generation !== epoch || context.state !== "running") return;
    const source = context.createBufferSource(),
      pan = context.createStereoPanner(),
      gain = context.createGain();
    const mix = whistleMix(point, listener, yaw);
    gain.gain.value = mix.volume;
    pan.pan.value = mix.pan;
    source.buffer = buffer;
    source.connect(gain).connect(pan).connect(context.destination);
    playing.set(source, { point, pan, gain });
    source.onended = () => {
      playing.delete(source);
      source.disconnect();
      gain.disconnect();
      pan.disconnect();
    };
    source.start();
  }
  return {
    unlock,
    listen,
    play,
    stop,
    dispose() {
      stop();
      void ctx?.close();
    },
  };
}
