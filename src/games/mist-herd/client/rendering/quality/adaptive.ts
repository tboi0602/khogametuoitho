import { tiers, type Tier, type Mode } from "./tiers";
export function adaptive(initial: Tier, mode: Mode) {
  let tier = mode === "auto" ? initial : mode,
    scale = 1,
    ema: number = tiers[tier].ms,
    slow = 0,
    fast = 0,
    cool = 1,
    excellent = 0;
  const state = { tier, scale };
  function reset(delay: number) {
    slow = fast = excellent = 0;
    cool = delay;
    ema = tiers[tier].ms;
    state.tier = tier;
    state.scale = scale;
  }
  return {
    state,
    select(value: Mode) {
      mode = value;
      tier = value === "auto" ? initial : value;
      scale = 1;
      reset(1);
    },
    step(dt: number) {
      if (mode !== "auto" || dt <= 0 || dt > 0.25) return state;
      const { ms, min } = tiers[tier];
      ema += (dt * 1000 - ema) * (1 - Math.exp(-dt * 4));
      cool -= dt;
      if (cool > 0) return state;
      slow = ema > ms * 1.2 ? slow + dt : 0;
      fast = ema < ms * (tier === "low" ? 0.7 : 1.04) ? fast + dt : 0;
      excellent =
        ema < 17.2 && scale === 1 && tier !== initial ? excellent + dt : 0;
      if (excellent > 16) {
        tier = tier === "low" ? "medium" : "high";
        scale = tiers[tier].min;
        reset(5);
      } else if (slow > 0.65) {
        if (scale > min) scale = Math.max(min, scale - 0.12);
        else if (tier !== "low") {
          tier = tier === "high" ? "medium" : "low";
          scale = tiers[tier].min;
        }
        reset(1.5);
      } else if (fast > 4 && scale < 1) {
        scale = Math.min(1, scale + 0.06);
        reset(3);
      }
      return state;
    },
  };
}
