import { reverbs } from "./reverb";
import type { Levels } from "./settings";
export function buses(ctx: AudioContext) {
  const limiter = ctx.createDynamicsCompressor(),
    master = ctx.createGain();
  limiter.threshold.value = -10;
  limiter.knee.value = 7;
  limiter.ratio.value = 16;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.17;
  master.gain.value = 0.67;
  master.connect(limiter).connect(ctx.destination);
  function bus() {
    const b = ctx.createGain();
    b.connect(master);
    return b;
  }
  const sfx = bus(),
    ambient = bus(),
    ui = bus(),
    music = bus();
  const room = reverbs(ctx, sfx, master);
  return {
    sfx,
    ambient,
    ui,
    music,
    room,
    mute(on: boolean) {
      master.gain.setTargetAtTime(on ? 0 : 0.67, ctx.currentTime, 0.012);
    },
    levels(l: Levels) {
      for (const [gain, target] of [
        [music, l.music / 100],
        [sfx, l.effects / 100],
        [ambient, l.effects / 100],
        [ui, l.effects / 100],
      ] as const)
        gain.gain.setTargetAtTime(target, ctx.currentTime, 0.022);
    },
  };
}
