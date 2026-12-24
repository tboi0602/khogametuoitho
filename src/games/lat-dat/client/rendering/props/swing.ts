import * as T from "three";
import type { Level } from "../../../logic/levels/cloud-isle";
import { INTERACTIVE } from "../arena/palette";
import type { Kit } from "./props";

/** Swing bar hanging from its hinge: a dark wooden pole, a mustard grip bar, metal hub and hinge. */
export function buildSwing(kit: Kit, { length, bar }: Level["swing"]) {
  const node = new T.Group();
  const metal = kit.material({ color: INTERACTIVE.metal, roughness: 0.25, metalness: 0.7 });
  const pole = kit.mesh(new T.CylinderGeometry(0.05, 0.05, length - 0.15, 12), kit.material({ color: INTERACTIVE.swingPole, roughness: 0.55 }));
  pole.position.y = -0.15 - (length - 0.15) / 2;
  const grip = kit.mesh(new T.CapsuleGeometry(0.07, bar * 2, 6, 14), kit.material({ color: INTERACTIVE.swingGrip, roughness: 0.5 }));
  grip.rotation.z = Math.PI / 2;
  grip.position.y = -length;
  const hub = kit.mesh(new T.SphereGeometry(0.1, 16, 12), metal);
  hub.position.y = -length;
  const hinge = kit.mesh(new T.CylinderGeometry(0.09, 0.09, 0.3, 16), metal);
  hinge.rotation.z = Math.PI / 2;
  node.add(pole, grip, hub, hinge);
  return node;
}
