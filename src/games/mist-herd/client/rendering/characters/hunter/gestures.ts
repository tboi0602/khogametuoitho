import * as T from "three";
import { shapes } from "../../shapes";
import type { View } from "../../../../logic/rules";

export function gestures(head: T.Object3D, bow: T.Mesh) {
  const glass = shapes();
  for (const side of [-1, 1]) {
    glass.rod(
      0x18202b,
      [side * 0.15, 0.2, -0.25],
      [side * 0.15, 0.2, -0.57],
      0.093,
      0.147,
    );
    glass.rod(
      0x54cedd,
      [side * 0.15, 0.2, -0.57],
      [side * 0.15, 0.2, -0.59],
      0.105,
    );
  }
  const binoculars = glass.mesh();
  binoculars.name = "binoculars";
  head.add(binoculars);
  const prop = shapes();
  prop.rod(0xffc76b, [0, 0.1, -0.23], [0, 0.1, 0.55], 0.015);
  prop.gem(0xf73c35, 0, 0.1, 0.49, 0.055, 0.12, 0.19);
  const held = prop.mesh();
  held.name = "draw";
  bow.add(held);
  let look = 0,
    reach = 0,
    pitch = 0,
    release = 0;
  return (actor: View["actors"][number], smooth: number) => {
    const active = actor.action;
    look += (Number(active === "look") - look) * smooth;
    reach += (Number(active === "door") - reach) * smooth;
    release += (Number(active === "release") - release) * smooth;
    pitch += ((actor.pitch ?? 0) - pitch) * smooth;
    binoculars.visible = look > 0.32;
    bow.visible = look < 0.45;
    held.visible = active === "draw";
    head.rotation.x += pitch * 0.7;
    return { look, reach, release, pitch };
  };
}
