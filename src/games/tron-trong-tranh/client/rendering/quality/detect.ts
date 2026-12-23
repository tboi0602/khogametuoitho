import type { WebGLRenderer } from "three";
import type { QualityMode, QualityTier } from "./tiers";

export type HardwareHints = {
  renderer?: string;
  cores?: number;
  memoryGb?: number;
  mobile?: boolean;
};

/** Pick a sensible default tier for "auto" without probing slow shaders. */
export function classifyHardware(h: HardwareHints): QualityTier {
  const gpu = (h.renderer ?? "").toLowerCase();
  if (
    gpu.includes("swiftshader") ||
    gpu.includes("llvmpipe") ||
    gpu.includes("software") ||
    gpu.includes("intel(r) hd") ||
    gpu.includes("intel hd") ||
    gpu.includes("mali-4") ||
    gpu.includes("adreno (tm) 5") ||
    h.mobile ||
    (h.memoryGb !== undefined && h.memoryGb <= 4) ||
    (h.cores !== undefined && h.cores <= 2)
  ) {
    return "low";
  }
  if (
    /rtx\s?[345]\d{3}|rx\s?[789][789]\d{2}|apple\s+m[2-9]\s*(pro|max|ultra)/i.test(
      gpu,
    ) &&
    (h.memoryGb === undefined || h.memoryGb >= 8)
  ) {
    return "high";
  }
  return "medium";
}

export function detectQualityTier(gl?: WebGLRenderer): QualityTier {
  let renderer = "";
  try {
    const ctx = gl?.getContext();
    const dbg = ctx?.getExtension("WEBGL_debug_renderer_info");
    if (ctx && dbg) {
      renderer = String(ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? "");
    }
  } catch {
    /* Ignore restricted WebGL debug extension. */
  }
  const nav =
    typeof navigator !== "undefined"
      ? (navigator as Navigator & { deviceMemory?: number })
      : undefined;
  const mobile =
    typeof matchMedia === "function" &&
    matchMedia("(pointer: coarse)").matches;
  return classifyHardware({
    renderer,
    cores: nav?.hardwareConcurrency,
    memoryGb: nav?.deviceMemory,
    mobile,
  });
}

export function resolveQualityTier(
  mode: QualityMode,
  gl?: WebGLRenderer,
): QualityTier {
  return mode === "auto" ? detectQualityTier(gl) : mode;
}
