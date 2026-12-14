import { cameraPadding } from "../../logic/sight";
import type { PerspectiveCamera, WebGLRenderer } from "three";
// Use sustained frame times to avoid reallocating on a single slow paint or pose change.
export function adaptiveRatio() {
  let start = 0,
    frames = 0,
    scale = 1;
  return (now: number, w: number, h: number) => {
    if (!start || now - start > 2200) {
      frames = 0;
      start = now;
    }
    frames++;
    if (now - start >= 1500) {
      const ms = (now - start) / frames;
      if (ms > 24) scale = Math.max(0.7, scale - 0.1);
      else if (ms < 17.6) scale = Math.min(1, scale + 0.05);
      frames = 0;
      start = now;
    }
    return (
      Math.min(devicePixelRatio, 1.25, Math.sqrt(2400000 / (w * h))) * scale
    );
  };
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
