import { spring } from "./spring";
import type { Pose } from "./pose";
import { deerHead } from "./head";
import * as T from "three";
import { shapes } from "../../shapes";
import type { View } from "../../../../logic/rules";
function model() {
  const root = new T.Group(),
    spine = new T.Group(),
    body = shapes(true, true);
  const fur = 0xc27b47,
    cream = 0xffebc8,
    dark = 0x251f25;
  body.gem(fur, 0, 0.1, -0.45, 0.71, 0.86, 1.83);
  body.gem(cream, 0, -0.09, -0.51, 0.62, 0.61, 1.59);
  body.gem(fur, 0, 0.11, -0.02, 0.73, 0.8, 0.82);
  body.gem(cream, 0, 0.19, 0.29, 0.5, 0.51, 0.27);
  const tuft = shapes(true, true);
  tuft.gem(cream, 0, 0.095, 0.085, 0.233, 0.368, 0.195, 0.76);
  tuft.gem(0x965733, 0, 0.133, 0.058, 0.197, 0.302, 0.171, 0.76);
  const tail = tuft.mesh();
  tail.name = "tail";
  tail.position.set(0, 0.285, 0.317);
  spine.add(tail);
  // Place small patches on the curve of the saddle.
  for (const side of [-1, 1]) {
    for (const [z, y, r] of [
      [-0.75, 0.27, 0.043],
      [-0.62, 0.345, 0.036],
      [-0.52, 0.24, 0.05],
      [-0.36, 0.31, 0.04],
      [-0.24, 0.219, 0.034],
      [-0.12, 0.358, 0.047],
      [0.02, 0.267, 0.05],
      [0.154, 0.32, 0.036],
    ]) {
      const x = Math.max(
        0.355 *
          Math.sqrt(
            Math.max(
              0,
              1 - ((y - 0.1) / 0.395) ** 2 - ((z + 0.45) / 0.915) ** 2,
            ),
          ),
        0.365 *
          Math.sqrt(
            Math.max(0, 1 - ((y - 0.11) / 0.4) ** 2 - ((z + 0.02) / 0.41) ** 2),
          ),
      );
      body.gem(
        0xffda9f,
        side * x,
        y,
        z,
        r * 1.15,
        r * 1.65,
        r * 2.28,
        0,
        side * 0.55,
      );
    }
  }
  const face = deerHead(fur, cream);
  body.gem(cream, 0, 0.02, -0.99, 0.52, 0.58, 0.39);
  face.position.set(0, 0.21, -0.97);
  spine.add(body.mesh(), face);
  root.add(spine);
  [-1, 1, -1, 1].forEach((s, i) => {
    const leg = shapes(true, true),
      front = i < 2;
    leg.rod(
      fur,
      [0, 0.09, 0],
      [0, -0.4, front ? 0.03 : 0.12],
      front ? 0.083 : 0.132,
      0.056,
    );
    const shin = shapes(true, true);
    shin.gem(0x9c5c37, 0, 0, 0, 0.145, 0.156, 0.13);
    shin.rod(
      0xbb8755,
      [0, 0, 0],
      [0, -0.412, front ? -0.03 : -0.12],
      0.056,
      0.036,
    );
    shin.gem(dark, 0, -0.422, front ? -0.058 : -0.15, 0.143, 0.175, 0.195);
    const lower = shin.mesh();
    lower.position.set(0, -0.4, front ? 0.03 : 0.12);
    const l = leg.mesh();
    l.add(lower);
    l.name = "leg" + i;
    (front ? spine : root).add(l);
    l.position.set(s * 0.2, front ? 0.03 : 0.9, front ? -0.91 : 0);
  });
  spine.name = "spine";
  face.name = "face";
  return root;
}
export function deer(root = model()) {
  const spine = root.getObjectByName("spine")!,
    eyes = root.getObjectByName("eyes")!,
    tail = root.getObjectByName("tail")!,
    face = root.getObjectByName("face")!;
  const legs = Array.from(
    { length: 4 },
    (_, i) => root.getObjectByName("leg" + i)!,
  );
  const lift = spring(19),
    neck = spring(15),
    settle = spring(22);
  let wasAir = false;
  let poseRig: Pose | undefined;
  let pose = 0,
    bend = 0,
    stride = 0,
    phase = 0,
    last = 0;
  return {
    root,
    tail,
    attach(rig: Pose) {
      poseRig = rig;
      root.clear();
      root.add(tail);
      tail.visible = false;
    },
    animate(t: number, p: View["actors"][number]) {
      if (poseRig) {
        root.position.y =
          4.2 * p.jump * (1 - p.jump) +
          (p.calling ? Math.abs(Math.sin(t * 11)) * 0.58 : 0) +
          poseRig.update(t, p, tail);
        return;
      }
      const dt = Math.min(0.08, t - last);
      last = t;
      const alpha = 1 - Math.exp(-dt * 12);
      bend += ((p.eating ? 1 : 0) - bend) * alpha;
      stride += ((p.moving ? 1 : 0) - stride) * alpha;
      phase += dt * (9 + 6 * pose);
      const up = p.running || p.jump > 0 || p.calling;
      pose = lift(Number(up), dt);
      const wave = Math.sin(phase),
        bounce = Math.abs(wave);
      const leap = 4 * p.jump * (1 - p.jump);
      root.position.y =
        leap * 1.05 +
        (p.calling ? Math.abs(Math.sin(t * 11)) * 0.58 : 0) +
        stride * bounce * (0.05 + 0.11 * pose);
      eyes.scale.y = 1 - 0.95 * Math.pow(Math.max(0, Math.cos(1.54 * t)), 180);
      tail.rotation.y = Math.sin(t * 5) * (0.18 + 0.47 * stride);
      tail.rotation.x = 0.15 * Math.cos(t * 4) + p.boost * 0.65;
      const dip = settle(wasAir && !leap ? 0.64 : 0, dt);
      wasAir = leap > 0;
      spine.position.set(
        0,
        0.9 - dip + 0.012 * Math.sin(t * 2.7),
        0.42 * (1 - pose),
      );
      spine.rotation.x = pose * (1.21 + 0.09 * wave);
      spine.rotation.z = pose * 0.15 * wave;
      face.rotation.x = neck(
        -1.52 * bend -
          pose * 1.04 +
          0.063 * Math.sin(t * 3) +
          0.037 * stride * wave,
        dt,
      );
      legs.forEach((leg, i) => {
        const front = i < 2,
          s = i % 2 ? 1 : -1;
        leg.position.z = front ? -0.91 : 0.42 * (1 - pose);
        leg.rotation.x = front
          ? -pose * 1.94 + s * wave * (pose * 0.74 + stride * 0.38)
          : s * (stride * wave * (0.46 + 0.63 * pose)) + leap * 0.82;
        leg.rotation.z = front ? s * pose * (0.38 + 0.15 * wave) : 0;
        leg.children[0].rotation.x = front
          ? -pose * (1.37 + 0.31 * wave)
          : 0.33 * (p.moving ? Math.max(0, s * wave) : 0);
        if (front) leg.rotation.x += pose * 2.33;
      });
    },
  };
}
