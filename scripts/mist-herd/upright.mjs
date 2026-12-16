import { Euler, Quaternion } from "three";

// The spine tips up around the hips while the neck keeps the gaze forward.
export function uprightPose(joint, phase, dash) {
  const swing = Math.sin(phase);
  const lift = Math.sin(phase / 2);
  const side = Number(joint.at(-1)) % 2 ? 1 : -1;
  const stride = side * swing;
  const knee = Math.max(0, side * Math.cos(phase));
  const pitch = dash ? 1.05 + 0.32 * lift : 1.18 + 0.08 * Math.cos(2 * phase);
  let x = 0,
    y = 0,
    z = 0;
  switch (joint) {
    case "Spine":
      x = pitch;
      z = dash ? 0.09 * swing : 0.13 * swing;
      break;
    case "Neck":
      x = -pitch + 0.12;
      break;
    case "Head":
      x = dash ? 0.22 * lift : -0.16 + 0.09 * Math.sin(2 * phase);
      z = -0.11 * swing;
      break;
    case "Tail":
      x = dash ? -0.62 * lift : -0.13;
      y = 0.56 * swing;
      break;
    case "Leg0":
    case "Leg1":
      x = dash ? 0.5 + 0.59 * lift : -0.39 + 0.81 * stride;
      z = side * (dash ? 0.53 : 0.35);
      break;
    case "Shin0":
    case "Shin1":
      x = dash ? 0.36 : 0.89 + 0.23 * stride;
      break;
    case "Leg2":
    case "Leg3":
      x = dash
        ? 0.26 + lift * (0.79 + side * 0.22)
        : 0.72 * stride + 0.65 * knee;
      z = side * (dash ? 0.26 * lift : 0.06);
      break;
    case "Shin2":
    case "Shin3":
      x = dash ? -0.47 * lift : -1.04 * knee;
      break;
  }
  return new Quaternion().setFromEuler(new Euler(x, y, z));
}
