import * as T from "three";
import { warningEnd, morphEnd } from "../../../../logic/transformation";
import type { deer } from "../deer/body";
import type { demon } from "./body";
import type { View } from "../../../../logic/rules";
import { elevation } from "../../../../logic/water";

export function animateChange(
  model: ReturnType<typeof deer>,
  form: ReturnType<typeof demon>,
  p: View["actors"][number],
  age: number,
  t: number,
  dt: number,
  map: View["map"],
) {
  const progress = T.MathUtils.smoothstep(age, warningEnd, morphEnd);
  const grow = T.MathUtils.smoothstep(progress, 0.22, 1);
  const shrink = T.MathUtils.smoothstep(progress, 0.24, 0.72);
  const body = form.root,
    root = model.root;
  root.visible = shrink < 1;
  if (root.visible) {
    model.animate(t, { ...p, running: progress > 0.04 });
    root.scale.setScalar(1 - shrink);
    root.position.y += elevation(p, map) + shrink * 0.95;
  }
  body.visible = grow > 0;
  body.position.copy(root.position);

  body.rotation.y = root.rotation.y;
  form.flare(grow);
  form.animate(t, p.moving, p.strike, p.jump, dt, p.pitch ?? 0);
  body.position.y += elevation(p, map) + 0.84 * (1 - grow);
  body.scale.set(grow, grow * (0.66 + 0.34 * progress), grow);
  body.rotation.x -= 0.65 * (1 - progress);
  return body;
}
