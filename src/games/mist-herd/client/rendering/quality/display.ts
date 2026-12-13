import * as T from "three";
import { adaptive } from "./adaptive";
import { device } from "./detect";
import { tiers, type Mode } from "./tiers";
export function display(
  gl: T.WebGLRenderer,
  sun: T.DirectionalLight,
  mode: Mode,
) {
  const quality = adaptive(device(gl.domElement, gl.getContext()), mode);
  let size = 0;
  function update(dt: number) {
    const state = quality.step(document.hidden ? 0 : dt),
      cfg = tiers[state.tier];
    const ratio =
      Math.round(
        Math.min(window.devicePixelRatio || 1, cfg.dpr) * state.scale * 100,
      ) / 100;
    if (gl.getPixelRatio() !== ratio) gl.setPixelRatio(ratio);
    if (size !== cfg.shadow) {
      size = cfg.shadow;
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.mapSize.set(size, size);
      gl.shadowMap.type = size === 1024 ? T.BasicShadowMap : T.PCFShadowMap;
      gl.shadowMap.needsUpdate = true;
    }
    return state;
  }
  update(0);
  return { update, select: quality.select };
}
