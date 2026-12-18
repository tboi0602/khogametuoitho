import { rangerArrow, stringZ } from "./archery";
import * as T from "three";
import { shapes } from "../../shapes";
import type { View } from "../../../../logic/rules";

export function gestures(head: T.Object3D, bow: T.Mesh, applyPitch = true) {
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
  (head.getObjectByName("binoculars-socket") ?? head).add(binoculars);
  const held = rangerArrow();
  const string = bow.getObjectByName("Bowstring") as T.Mesh;
  // The imported bow and the fallback have different uniform scales.
  held.scale.divideScalar(bow.scale.x);
  held.geometry.rotateX(-Math.PI / 2);
  held.name = "draw";
  bow.add(held);
  let look = 0,
    aim = 0,
    reach = 0,
    pitch = 0,
    release = 0;
  return (actor: View["actors"][number], smooth: number) => {
    const active = actor.action;
    aim += (Number(active === "draw") - aim) * smooth;
    look += (Number(active === "look") - look) * smooth;
    reach += (Number(active === "door") - reach) * smooth;
    release += (Number(active === "release") - release) * smooth;
    pitch += ((actor.pitch ?? 0) - pitch) * smooth;
    binoculars.visible = look > 0.32;
    bow.visible = look < 0.45;
    held.visible = active === "draw";
    string.morphTargetInfluences![0] = aim;
    held.position.set(0.036 * aim, 0.11, stringZ + 0.32 * aim);
    held.rotation.y = -Math.atan2(0.036 - held.position.x, held.position.z);
    if (applyPitch) head.rotation.x += pitch * 0.7;
    return { look, reach, release, pitch, aim };
  };
}
