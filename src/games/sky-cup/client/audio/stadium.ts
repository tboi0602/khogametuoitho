import { pitchSounds } from "./pitch-sounds";

const clips = ["stands", "roar", "call", "victory", "focus", "ice", "fire", "bolt", "bounce", "kick"] as const;
type Clip = (typeof clips)[number];

export function stadium() {
  if (!window.AudioContext) return { unlock() {}, play() {}, mute() {}, dispose() {} };
  const ctx = new AudioContext();
  const output = ctx.createGain(),
    limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.knee.value = 8;
  limiter.ratio.value = 5;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.19;
  output.connect(limiter).connect(ctx.destination);
  const pitch = pitchSounds(ctx, output);
  const crowd = ctx.createGain();
  crowd.gain.value = 0.24;
  crowd.connect(output);
  const abort = new AbortController();
  const cache = new Map<Clip, AudioBuffer>();
  const active = new Set<AudioBufferSourceNode>();
  let muted = false,
    ended = false;
  let lastBounce = -Infinity;
  let pendingGoal = -Infinity;

  function unlock() {
    if (!muted && ctx.state === "suspended") void ctx.resume();
  }
  function sample(name: Clip, volume: number, delay = 0, rate = 1) {
    const buffer = cache.get(name);
    if (!buffer || muted || ctx.state === "closed") return;
    const source = ctx.createBufferSource(),
      gain = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    source.loop = name === "stands";
    gain.gain.value = volume;
    source.connect(gain).connect(source.loop ? crowd : output);
    active.add(source);
    source.onended = () => active.delete(source);
    source.start(ctx.currentTime + delay);
  }
  function atmosphere(volume: number, hold: number) {
    const now = ctx.currentTime;
    crowd.gain.cancelScheduledValues(now);
    crowd.gain.setTargetAtTime(volume, now, 0.065);
    crowd.gain.setTargetAtTime(ended ? 0 : 0.24, now + hold, ended ? 0.9 : 0.32);
  }
  for (const name of clips) {
    void fetch("/games/sky-cup/audio/" + name + ".mp3", { signal: abort.signal })
      .then((response) => {
        if (!response.ok) throw new Error(response.statusText);
        return response.arrayBuffer();
      })
      .then((bytes) => ctx.decodeAudioData(bytes))
      .then((buffer) => {
        if (abort.signal.aborted) return;
        cache.set(name, buffer);
        if (name === "stands" && !ended) sample(name, 1);
      })
      .catch((error) => {
        if (!abort.signal.aborted) console.warn("Sky Cup audio", name, error);
      });
  }
  return {
    unlock,
    mute(value: boolean) {
      if (muted === value) return;
      muted = value;
      output.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.01);
      if (muted) {
        for (const source of active) if (!source.loop) source.stop(ctx.currentTime + 0.04);
      } else {
        unlock();
        if (!ended && !Array.from(active).some((source) => source.loop)) sample("stands", 1);
      }
    },
    play(events: string[]) {
      if (ended) return;
      for (const sound of events) {
        if (sound === "victory") ended = true;
        if (muted || ctx.state !== "running") continue;
        switch (sound) {
          case "bounce":
          case "kick":
            if (sound === "bounce") {
              if (ctx.currentTime - lastBounce < 0.08) break;
              lastBounce = ctx.currentTime;
            }
            if (cache.has(sound)) sample(sound, sound === "kick" ? 0.93 : 0.52, 0, 0.96 + Math.random() * 0.08);
            else pitch(sound);
            break;
          case "focus":
            atmosphere(0.045, 0.5);
            sample("focus", 0.39);
            break;
          case "star":
          case "ice":
          case "bolt":
            sample(sound === "star" ? "fire" : sound, 0.64);
            atmosphere(0.44, 0.55);
            break;
          case "goal":
            pendingGoal = ctx.currentTime;
            sample("call", 0.64);
            sample("roar", 0.79, 0.04);
            atmosphere(0.38, 1.4);
            break;
          case "victory": {
            const scored = ctx.currentTime - pendingGoal < 0.5;
            if (!scored) {
              pitch("end");
              sample("roar", 0.7, 0.08);
            }
            sample("victory", 0.57, scored ? 0.94 : 0.45);
            atmosphere(0.34, 2.5);
            break;
          }
          default:
            pitch(sound);
        }
      }
    },
    dispose() {
      abort.abort();
      for (const source of active) source.stop();
      active.clear();
      void ctx.close();
    },
  };
}
