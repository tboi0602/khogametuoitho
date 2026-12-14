import type { MapId } from "../../../../logic/maps";
import { eyeY } from "../../../../logic/wendigo";
import * as T from "three";
import { shapes } from "../../shapes";

// Small view-space silhouettes keep the middle of the screen clear.
export function claws() {
  const group = new T.Group();
  const hands = [-1, 1].map((side) => {
    const b = shapes();
    b.rod(0x241f31, [side * 0.19, -0.24, 0.22], [0, 0, 0], 0.115, 0.077);
    b.gem(0x392939, 0, 0, 0, 0.22, 0.16, 0.21);
    for (let i = -1; i <= 1; i++) {
      const x = i * 0.053,
        y = 0.107 - Math.abs(i) * 0.024;
      b.rod(0x4a3543, [x, 0.01, 0], [x * 1.44, y, -0.058], 0.034, 0.026);
      b.rod(
        0xe8c695,
        [x * 1.44, y, -0.058],
        [x * 1.48 - side * 0.031, y + 0.02, -0.185],
        0.027,
        0.002,
      );
    }
    const mesh = b.mesh();
    group.add(mesh);
    return { side, mesh };
  });
  let reach = 0;
  return {
    group,
    animate(
      dt: number,
      t: number,
      phase: number,
      gait: number,
      strike: boolean,
      aspect: number,
    ) {
      reach += (Number(strike) - reach) * (1 - Math.exp(-dt * 16));
      for (const { side, mesh } of hands) {
        mesh.position.set(
          side * (Math.min(0.48, 0.31 * aspect) - 0.12 * reach),
          -0.335 +
            0.02 * gait * Math.sin(phase) * side +
            0.009 * Math.sin(t * 3) +
            reach * 0.13,
          -0.65 - 0.24 * reach,
        );
        mesh.rotation.set(
          -0.22 - 0.54 * reach,
          side * 0.28,
          side * (0.33 + reach * 0.25),
        );
      }
    },
  };
}
export function demonView(
  camera: T.PerspectiveCamera,
  me: { x: number; z: number; jump: number },
  yaw: number,
  pitch: number,
  gait: number,
  phase: number,
  map: MapId = "oak",
) {
  camera.position.set(
    me.x,
    eyeY(me, me.jump, map) + 0.019 * gait * Math.sin(phase * 2),
    me.z,
  );
  camera.rotation.set(pitch, -yaw, 0, "YXZ");
}
