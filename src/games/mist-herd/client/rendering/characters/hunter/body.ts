import { gestures } from "./gestures";
import { ranger } from "./ranger";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import * as T from "three";
import { shapes } from "../../shapes";
import { moonBow } from "./archery";
import type { View } from "../../../../logic/rules";

function limb(side: number, arm: boolean) {
  const upper = shapes(),
    lower = shapes(),
    length = arm ? 0.343 : 0.398;
  upper.rod(
    arm ? 0x566033 : 0x414053,
    [0, 0.055, 0],
    [0, -length, 0],
    arm ? 0.134 : 0.15,
    0.105,
  );
  lower.rod(
    arm ? 0xffb881 : 0x423034,
    [0, 0.012, 0],
    [0, -length, 0],
    0.109,
    arm ? 0.075 : 0.09,
  );
  if (arm)
    for (let j = 0; j < 4; j++)
      lower.gem(
        0x593535,
        (j - 1.5) * 0.043,
        -length - 0.06,
        -0.065,
        0.056,
        0.115,
        0.079,
      );
  if (arm) lower.gem(0x603323, 0, -length, 0, 0.208, 0.222, 0.218);
  else lower.box(0x2c2026, 0, -length, -0.063, 0.225, 0.176, 0.374);
  const joint = upper.mesh(),
    end = lower.mesh();
  joint.name = (arm ? "shoulder" : "hip") + side;
  end.name = (arm ? "elbow" : "knee") + side;
  end.position.y = -length;
  joint.add(end);
  joint.position.set(side * (arm ? 0.327 : 0.151), arm ? 0.46 : 0, 0);
  return { joint, end, side };
}
export function hunter() {
  const root = new T.Group(),
    hips = new T.Group(),
    torso = new T.Group(),
    body = shapes(),
    face = shapes(),
    bow = moonBow();
  body.rod(0x566033, [0, -0.07, 0], [0, 0.48, 0], 0.31, 0.383);
  body.rod(0x603323, [0, -0.035, 0], [0, 0.062, 0], 0.34);
  body.gem(0xf1cc96, 0, 0.524, 0, 0.78, 0.211, 0.78);
  body.box(0x77452e, 0, 0.234, 0.318, 0.448, 0.52, 0.235);
  body.box(0xc98349, 0, 0.344, 0.455, 0.46, 0.148, 0.057);
  face.gem(0xffbc90, 0, 0.21, 0, 0.58, 0.65, 0.58);
  face.gem(0x512d2b, 0, 0.07, -0.1, 0.55, 0.38, 0.5);
  face.gem(0x243934, 0, 0.43, 0, 0.73, 0.46, 0.76);
  face.gem(0x19312f, 0, 0.379, -0.16, 0.84, 0.084, 0.87);
  for (const s of [-1, 1])
    face.gem(0x261e24, s * 0.117, 0.21, -0.246, 0.063, 0.091, 0.065);
  for (let j = -2; j <= 2; j++) {
    face.gem(
      0x472626,
      j * 0.077,
      0.012 + 0.012 * Math.abs(j),
      -0.207,
      0.13,
      0.24,
      0.16,
    );
    face.gem(0x61372a, j * 0.085, 0.26, 0.179, 0.175, 0.23, 0.17);
  }
  const head = face.mesh();
  head.position.y = 0.554;
  const arms = [limb(-1, true), limb(1, true)],
    legs = [limb(-1, false), limb(1, false)];
  bow.position.set(0, -0.343, -0.053);
  bow.scale.setScalar(0.84);
  arms[0].end.add(bow);
  torso.add(head, body.mesh(), ...arms.map((a) => a.joint));
  hips.add(torso, ...legs.map((a) => a.joint));
  root.add(hips);
  const gesture = gestures(head, bow);
  let rig: ReturnType<typeof ranger> | undefined;
  let phase = 0,
    gait = 0,
    run = 0,
    aim = 0,
    turn = 0;
  return {
    root,
    attach(asset: GLTF) {
      rig = ranger(asset);
      hips.visible = false;
      root.add(rig.model);
    },
    dispose() {
      rig?.dispose();
    },
    animate(v: View, t: number, dt: number, index = 0) {
      const h = v.actors[index],
        smooth = 1 - Math.exp(-dt * 12);
      gait += ((h.moving ? 1 : 0) - gait) * smooth;
      run += ((h.running ? 1 : 0) - run) * smooth;
      aim += ((h.action === "draw" ? 1 : 0) - aim) * smooth;
      phase += dt * (7.9 + run * 5.6) * gait;
      const swing = Math.sin(phase) * gait,
        breath = Math.sin(t * 2.6);
      turn +=
        Math.atan2(Math.sin(-h.yaw - turn), Math.cos(-h.yaw - turn)) * smooth;
      root.rotation.y = turn;
      if (rig) {
        rig.update(h, dt, !v.night);
        return;
      }
      hips.position.set(
        0.042 * swing,
        0.88 + 0.012 * breath + 0.054 * gait * Math.abs(Math.sin(phase)),
        0,
      );
      torso.rotation.set(
        -0.04 - 0.187 * run + 0.02 * breath,
        0.16 * swing * (1 - aim),
        -0.046 * swing,
      );
      head.rotation.set(
        0.08 * run + 0.023 * breath,
        -0.086 * swing,
        0.027 * swing,
      );
      const { look, pitch, reach, release } = gesture(h, smooth);
      if (v.night) bow.visible = false;
      for (const { joint, end, side } of legs) {
        const stride = side * swing;
        joint.rotation.x = stride * (0.55 + 0.32 * run) + 0.13 * gait;
        end.rotation.x =
          -0.056 -
          gait *
            (0.17 + (0.59 + 0.54 * run) * Math.max(0, -side * Math.cos(phase)));
      }
      for (const { joint, end, side } of arms) {
        const stride = -side * swing;
        joint.rotation.set(
          (0.09 + stride * (0.52 + 0.37 * run)) * (1 - aim) + aim * 1.31,
          0,
          side * (0.18 + 0.13 * run),
        );
        end.rotation.x =
          0.26 + 0.51 * run + 0.11 * stride + aim * (side === 1 ? 1.19 : -0.15);
        const raise = look + (side === 1 ? reach : 0);
        joint.rotation.x +=
          (1.31 - joint.rotation.x) * raise +
          aim * pitch * 0.64 +
          release * 0.83;
        joint.rotation.y = -side * (0.42 * look + 0.35 * aim);
        end.rotation.x +=
          (1.25 - end.rotation.x) * look + reach * 0.26 + release * 0.3;
      }
      torso.rotation.x += 0.13 * release;
      bow.rotation.z = -0.48 + 0.1 * swing;
      bow.rotation.x = -arms[0].joint.rotation.x - arms[0].end.rotation.x;
    },
  };
}
