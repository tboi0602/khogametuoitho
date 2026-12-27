import type { Quality } from "./quality";

// The HUD is drawn separately at screen resolution. Bound only the 3D render
// targets, including the intermediate HDR and ambient occlusion textures.
const pixelLimit = { low: 1_200_000, medium: 2_100_000, high: 3_700_000 };

export function sceneRatio(w: number, h: number, density: number, quality: Quality, scale: number) {
  const pixels = w * h;
  const ceiling = Math.min(density, Math.sqrt(pixelLimit[quality] / pixels));
  // Avoid shrinking small windows below roughly 960 x 540.
  return Math.min(ceiling, Math.max(ceiling * scale, Math.sqrt(518_400 / pixels)));
}

/** Respond to sustained load, ignoring isolated stalls and time spent in a background tab. */
export function frameBudget() {
  const scales = [1, 0.86, 0.74, 0.65];
  let step = 0, seconds = 0, frames = 0, fastWindows = 0;
  return {
    get scale() { return scales[step]; },
    sample(elapsed: number) {
      if (elapsed <= 0 || elapsed >= 0.25) {
        seconds = frames = fastWindows = 0;
        return false;
      }
      seconds += elapsed;
      frames++;
      if (seconds < 1.5) return false;
      const average = seconds / frames;
      seconds = frames = 0;
      const previous = step;
      fastWindows = average < 0.0175 ? fastWindows + 1 : 0;
      if (average > 0.022) step = Math.min(scales.length - 1, step + 1);
      else if (fastWindows >= 4) {
        step = Math.max(0, step - 1);
        fastWindows = 0;
      }
      return previous !== step;
    },
  };
}
