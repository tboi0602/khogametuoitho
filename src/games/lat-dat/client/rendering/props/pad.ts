import * as T from "three";
import type { Level } from "../../../logic/levels/cloud-isle";
import { INTERACTIVE } from "../arena/palette";
import type { Kit } from "./props";

/** Pressure pad: a fixed stone rim, a red button that sinks when pressed and a halo that lights up. */
export function buildPad(kit: Kit, plate: Level["plate"]) {
  const group = new T.Group();
  const [px, py, pz] = plate.at;
  const r = plate.size[0];
  const rim = kit.mesh(new T.CylinderGeometry(r * 0.64, r * 0.7, 0.1, 40), kit.material({ color: INTERACTIVE.padRim, roughness: 0.5 }));
  rim.position.set(px, py - 0.01, pz);
  const padMat = kit.material({ color: INTERACTIVE.pad, roughness: 0.35, emissive: "#000000" });
  const pad = kit.mesh(new T.CylinderGeometry(r * 0.56, r * 0.6, 0.16, 40), padMat);
  const padY = py + 0.05;
  pad.position.set(px, padY, pz);
  const haloMat = kit.material({ color: INTERACTIVE.padGlow, emissive: INTERACTIVE.padGlow, emissiveIntensity: 0, roughness: 0.4 });
  const halo = kit.mesh(new T.TorusGeometry(r * 0.67, 0.035, 8, 48), haloMat);
  halo.rotation.x = Math.PI / 2;
  halo.position.set(px, py + 0.045, pz);
  halo.castShadow = false;
  group.add(rim, pad, halo);
  return {
    group,
    setPressed(pressed: boolean) {
      pad.position.y += ((pressed ? padY - 0.07 : padY) - pad.position.y) * 0.25;
      padMat.emissive.set(pressed ? "#7a2a18" : "#000000");
      haloMat.emissiveIntensity += ((pressed ? 2.4 : 0.15) - haloMat.emissiveIntensity) * 0.15;
    },
  };
}
