import type { WebGLRenderer } from "three";
import { tiers, type Tier } from "./tiers";
import { graphicsStats } from "../../../../../core/game/performance-monitor";
export function stats(gl: WebGLRenderer) {
  gl.info.autoReset = false;
  const enabled = new URLSearchParams(location.search).get("perf") === "1";
  let last = -1,
    calls = 0,
    tri = 0;
  return {
    start() {
      gl.info.reset();
    },
    end(t: number, tier: Tier, scale: number) {
      if (!enabled) return;
      const { render, memory, programs } = gl.info;
      calls = Math.max(calls, render.calls);
      tri = Math.max(tri, render.triangles);
      if (t - last < 0.5) return;
      graphicsStats(
        tiers[tier].name +
          " · scale " +
          scale.toFixed(2) +
          " · DPR " +
          gl.getPixelRatio().toFixed(2) +
          " · peak " +
          calls +
          " calls / " +
          tri +
          " tris\n" +
          memory.geometries +
          " geo · " +
          memory.textures +
          " tex · " +
          (programs?.length ?? 0) +
          " shaders",
      );
      last = t;
      calls = tri = 0;
    },
    dispose() {
      if (enabled) graphicsStats("");
    },
  };
}
