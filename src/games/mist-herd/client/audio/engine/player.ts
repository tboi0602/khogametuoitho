import { inside, distance } from "../../../logic/forest";
import { spatial, type Listener } from "./spatial";
import { voices, type Voice } from "./voices";
import { variation } from "./variation";
import type { buses } from "./buses";
import type { soundBank } from "./sound-bank";
import samples from "./samples.json";
import { synth } from "../synth";
import type { Cue, Sample } from "../cues/cue";
export function player(
  ctx: AudioContext,
  bus: ReturnType<typeof buses>,
  bank: ReturnType<typeof soundBank>,
  duck: () => void,
) {
  const pool = voices(),
    pick = variation(),
    fallback = synth(ctx);
  let ear: Listener = { x: 0, z: 0, yaw: 0 },
    open = false,
    last = -1;
  const loops = new Map<string, { cue: Cue; voice: Voice }>();
  function play(c: Cue, variant?: number) {
    const old = c.key ? loops.get(c.key) : undefined;
    if (old) {
      Object.assign(old.cue, c);
      return true;
    }
    const position = () =>
      c.at
        ? spatial(ear, c.at, c.range ?? 15, open)
        : { pan: 0, gain: 1, hz: 17500 };
    const first = position();
    if (first.gain <= 0 && !c.loop) return false;
    const priority =
      c.group === "ui" || c.loop ? 2 : first.gain * (c.volume ?? 1);
    let stop = () => {};
    const voice: Voice = { group: c.group, priority, stop: () => stop() };
    if (!pool.add(voice)) return false;
    const key = c.key;
    if (key) loops.set(key, { cue: c, voice });
    const sample =
      c.sample ??
      (Object.hasOwn(samples, c.kind) ? (c.kind as Sample) : undefined);
    const random = pick(c.kind, sample ? samples[sample] : 1);
    const clip = sample ? bank.get(sample, variant ?? random.index) : undefined;
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      pan = ctx.createStereoPanner(),
      amp = ctx.createGain();
    src.buffer = clip ?? fallback(c.kind);
    src.loop = !!c.loop;
    const fixed = c.group === "ui" || variant !== undefined;
    const level = fixed ? 1 : random.gain,
      rate = fixed ? 1 : random.rate;
    filter.Q.value = -0.45;
    src
      .connect(filter)
      .connect(pan)
      .connect(amp)
      .connect(
        c.group === "ambient"
          ? bus.ambient
          : c.group === "ui"
            ? bus.ui
            : bus.sfx,
      );
    function update(initial = false) {
      const now = ctx.currentTime,
        p = position();
      const wind = c.kind === "wind";
      const m = wind
        ? 1 + 0.19 * Math.sin(now * 0.61) + 0.16 * Math.sin(now * 0.227 + 2)
        : 1;
      const tone = wind
        ? inside(ear)
          ? 480
          : 1850 + 570 * Math.sin(now * 0.39) + 520 * Math.sin(now * 0.17)
        : p.hz;
      const volume =
        (c.volume ?? 0.76) *
        p.gain *
        level *
        m *
        (wind && inside(ear) ? (open ? 0.53 : 0.29) : 1);
      const d = c.at ? distance(ear, c.at) : 0;
      const speed =
        rate *
        (c.speed ?? 1) *
        (c.kind === "flight" && c.loop ? 1.17 - Math.min(0.33, d * 0.036) : 1);
      function set(param: AudioParam, target: number) {
        if (initial) param.value = target;
        else if (Math.abs(param.value - target) > 0.0005)
          param.setTargetAtTime(target, now, 0.032);
      }
      const splash = c.kind === "water";
      set(amp.gain, splash ? volume * 0.55 : volume);
      set(
        filter.frequency,
        Math.min(
          ctx.sampleRate * 0.47,
          tone * random.filter,
          splash ? 3200 : Infinity,
        ),
      );
      set(pan.pan, p.pan);
      set(src.playbackRate, speed);
    }
    update(true);
    voice.update = () => update();
    let stopped = false;
    function remove() {
      pool.remove(voice);
      if (key && loops.get(key)?.voice === voice) loops.delete(key);
    }
    stop = () => {
      if (stopped) return;
      stopped = true;
      remove();
      amp.gain.setTargetAtTime(0, ctx.currentTime, 0.006);
      src.stop(ctx.currentTime + 0.025);
    };
    src.onended = () => {
      remove();
      src.disconnect();
      filter.disconnect();
      pan.disconnect();
      amp.disconnect();
    };
    src.start();
    if (
      first.gain > 0.08 &&
      [
        "release",
        "hit",
        "decoy",
        "morph",
        "roar",
        "night",
        "win",
        "lose",
      ].includes(c.kind)
    )
      duck();
    return !!clip || !sample;
  }
  return {
    play,
    listen(p: Listener, door: boolean) {
      ear = p;
      open = door;
      if (ctx.currentTime - last < 0.025) return;
      last = ctx.currentTime;
      bus.room(inside(ear));
      for (const voice of pool.active) voice.update?.();
    },
    stop(key: string) {
      loops.get(key)?.voice.stop();
    },
    clear: pool.clear,
  };
}
