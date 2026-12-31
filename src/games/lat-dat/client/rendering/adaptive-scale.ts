import type { Quality } from "./quality";

export type AdaptiveBudget = {
  readonly targetFps: number;
  readonly floor: number;
  readonly ceiling: number;
};

const BUDGETS: Record<Quality, AdaptiveBudget> = {
  low: { targetFps: 44, floor: 0.62, ceiling: 1.0 },
  medium: { targetFps: 52, floor: 0.72, ceiling: 1.0 },
  high: { targetFps: 54, floor: 0.76, ceiling: 1.0 },
};

const WINDOW_SECONDS = 0.8;
const MAX_VALID_DT = 0.25;
const DOWN_TOLERANCE = 1.14;
const UP_TOLERANCE = 0.92;

function roundScale(v: number) {
  return Math.round(v * 100) / 100;
}

/**
 * Inspects the unmasked WebGL renderer string to detect software rasterizers or
 * very weak legacy iGPUs so first-frame resolution starts at a comfortable scale
 * without overriding the user's saved quality preset.
 */
export function detectInitialScale(gl: WebGLRenderingContext | WebGL2RenderingContext | null): number {
  if (!gl) return 1;
  try {
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const raw = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? "") : "";
    if (!raw) return 1;
    if (/swiftshader|llvmpipe|software|microsoft basic render/i.test(raw)) return 0.78;
    if (/intel\(r\)\s*(hd|uhd)\s*graphics\s*(4\d{2,3}|5\d{2}|60[05]|61[05]|620)\b/i.test(raw)) return 0.86;
    if (/mali-4\d{2}|adreno\s*\(tm\)\s*[34]\d{2}/i.test(raw)) return 0.82;
  } catch {
    // Ignore restricted WebGL debug info contexts.
  }
  return 1;
}

/**
 * Dynamic Resolution Scaling (DRS) controller inspired by Sương Đỏ:
 * measures rolling ~0.8s average frame time, smoothly steps internal render scale down
 * when FPS drops below target, and recovers upward with exponential backoff to avoid oscillation.
 */
export function createAdaptiveScale(initialQuality: Quality, startScale = 1) {
  let budget = BUDGETS[initialQuality];
  let scale = roundScale(Math.max(budget.floor, Math.min(budget.ceiling, startScale)));
  let elapsed = 0;
  let frames = 0;
  let calmWindows = 0;
  let requiredCalm = 2;
  let recentDrops = 0;

  return {
    get scale() {
      return scale;
    },
    reset(nextQuality: Quality, nextStart = 1) {
      budget = BUDGETS[nextQuality];
      scale = roundScale(Math.max(budget.floor, Math.min(budget.ceiling, nextStart)));
      elapsed = 0;
      frames = 0;
      calmWindows = 0;
      requiredCalm = 2;
      recentDrops = 0;
    },
    /** Feeds one rendered frame delta (seconds). Returns true only when `scale` changed. */
    sample(dt: number): boolean {
      // Ignore pauses, tab switches, or single GC spikes.
      if (!Number.isFinite(dt) || dt <= 0 || dt >= MAX_VALID_DT) {
        elapsed = 0;
        frames = 0;
        return false;
      }
      elapsed += dt;
      frames++;
      if (elapsed < WINDOW_SECONDS) return false;

      const avgDt = elapsed / frames;
      elapsed = 0;
      frames = 0;

      const targetDt = 1 / budget.targetFps;
      const prev = scale;

      if (avgDt > targetDt * DOWN_TOLERANCE) {
        calmWindows = 0;
        recentDrops++;
        // Exponential backoff before attempting recovery so FPS never bounces up/down.
        requiredCalm = Math.min(6, 2 + recentDrops);
        const ratio = Math.max(0.84, Math.min(0.92, Math.sqrt(targetDt / avgDt)));
        const stepped = Math.min(scale - 0.05, scale * ratio);
        scale = roundScale(Math.max(budget.floor, stepped));
      } else if (avgDt < targetDt * UP_TOLERANCE && scale < budget.ceiling) {
        calmWindows++;
        if (calmWindows >= requiredCalm) {
          calmWindows = 0;
          recentDrops = Math.max(0, recentDrops - 1);
          scale = roundScale(Math.min(budget.ceiling, scale + 0.06));
        }
      } else {
        calmWindows = 0;
      }

      return Math.abs(scale - prev) >= 0.01;
    },
  };
}
