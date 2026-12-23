import { cameraPadding } from "../../logic/sight";
import type { PerspectiveCamera, WebGLRenderer } from "three";
import { qualityTiers, type QualityTier } from "./quality/tiers";

// Use sustained frame times to avoid reallocating on a single slow paint or pose change.
export function adaptiveRatio(initial: QualityTier = "medium") {
  let start = 0,
    frames = 0,
    scale = 1,
    tier: QualityTier = initial;
  const sample = (now: number, w: number, h: number) => {
    const cfg = qualityTiers[tier];
    if (!start || now - start > 2200) {
      frames = 0;
      start = now;
    }
    frames++;
    if (now - start >= 1200) {
      const ms = (now - start) / frames;
      if (ms > 20) scale = Math.max(cfg.minScale, scale - 0.12);
      else if (ms < 16.8) scale = Math.min(1, scale + 0.04);
      frames = 0;
      start = now;
    }
    const maxPixels = tier === "high" ? 2600000 : tier === "low" ? 1100000 : 1850000;
    return (
      Math.min(devicePixelRatio, cfg.maxDpr, Math.sqrt(maxPixels / (w * h))) *
      scale
    );
  };
  sample.setTier = (next: QualityTier) => {
    tier = next;
    scale = 1;
    frames = 0;
    start = 0;
  };
  return sample;
}

// A new round can reuse a canvas whose buffer is already the right size.
// The new renderer and camera still need their own CSS dimensions.
export function viewport() {
  let width = 0,
    height = 0;
  return (
    gl: WebGLRenderer,
    camera: PerspectiveCamera,
    w: number,
    h: number,
    density: number,
  ) => {
    if (w <= 0 || h <= 0) return;
    if (width !== w || height !== h || gl.getPixelRatio() !== density) {
      gl.setDrawingBufferSize(w, h, density);
      width = w;
      height = h;
    }
    const aspect = w / h;
    const tangent = Math.tan((camera.fov * Math.PI) / 360);
    const near = Math.min(
      0.016,
      (cameraPadding - 0.002) / Math.hypot(1, tangent, tangent * aspect),
    );
    if (camera.aspect !== aspect || camera.near !== near) {
      camera.aspect = aspect;
      camera.near = near;
      camera.updateProjectionMatrix();
    }
  };
}
