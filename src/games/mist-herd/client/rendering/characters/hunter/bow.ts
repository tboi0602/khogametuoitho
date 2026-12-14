import * as T from "three";
import { shapes } from "../../shapes";

export function moonBow(fixed = true) {
  const b = shapes();
  for (const s of [-1, 1]) {
    b.rod(0x332034, [0, 0, 0], [0, s * 0.17, 0], 0.037);
    b.rod(0xd9a046, [0, s * 0.15, 0], [0, s * 0.2, 0], 0.043);
    b.rod(0x7b3521, [0, s * 0.2, 0], [0, s * 0.46, 0.05], 0.036, 0.03);
    b.rod(0xb7632d, [0, s * 0.46, 0.05], [0, s * 0.74, 0.19], 0.03, 0.021);
    b.rod(0xf4c15a, [0, s * 0.74, 0.19], [0, s * 0.83, 0.2], 0.023, 0.01);
    if (fixed) b.rod(0xe4e4ce, [0, s * 0.8, 0.2], [0, 0, 0.52], 0.003);
    for (let j = 0; j < 3; j++)
      b.rod(
        0xffbd52,
        [0, s * (0.23 + j * 0.042), 0.01 + j * 0.008],
        [0, s * (0.247 + j * 0.042), 0.014 + j * 0.008],
        0.038,
      );
  }
  return b.mesh();
}
type CameraPose = {
  standing: number;
  gait: number;
  phase: number;
  aspect: number;
  recoil: number;
};
export function firstPerson() {
  const group = new T.Group(),
    b = shapes(true),
    bow = moonBow(false);
  const leather = 0x302336;
  bow.position.set(-0.23, -0.17, -0.83);
  bow.rotation.set(0.08, 0.5, -0.86, "YXZ");
  bow.name = "held-bow";
  b.rod(0xb42c31, [-0.46, -0.52, -0.16], [-0.36, -0.32, -0.49], 0.145, 0.106);
  b.rod(0xe45638, [-0.36, -0.32, -0.49], [-0.35, -0.3, -0.52], 0.11);
  b.rod(0xffbc82, [-0.35, -0.3, -0.52], [-0.25, -0.2, -0.75], 0.092, 0.064);
  b.rod(leather, [-0.29, -0.24, -0.65], [-0.22, -0.16, -0.84], 0.083, 0.072);
  b.gem(leather, -0.24, -0.17, -0.82, 0.19, 0.2, 0.19);
  for (let i = 0; i < 4; i++)
    b.gem(
      0x54404a,
      -0.23 + i * 0.023,
      -0.2 + i * 0.026,
      -0.78,
      0.09,
      0.049,
      0.077,
      0,
      -0.55,
    );
  const hand = shapes(true),
    shaft = shapes();
  hand.rod(0xb22b30, [0.45, -0.46, -0.18], [0.31, -0.28, -0.41], 0.152, 0.102);
  hand.rod(
    0xffbd8c,
    [0.31, -0.28, -0.41],
    [0.193, -0.208, -0.49],
    0.105,
    0.071,
  );
  hand.gem(leather, 0.165, -0.2, -0.5, 0.21, 0.165, 0.21);
  for (let i = 0; i < 3; i++) {
    hand.gem(
      0x59434c,
      0.112 + i * 0.014,
      -0.157 - i * 0.028,
      -0.564,
      0.062,
      0.037,
      0.09,
      0.16,
      -0.32,
    );
  }
  shaft.rod(0xffc95d, [0, 0, 0], [0, 0.93, 0], 0.006);
  shaft.rod(0x879ca8, [0, 0.91, 0], [0, 1, 0], 0.019, 0.001);
  for (const side of [-1, 1])
    shaft.gem(0xc62335, 0, 0.13, side * 0.025, 0.017, 0.137, 0.056);
  const right = hand.mesh(),
    arrow = shaft.mesh();
  // Keep the animated prop attached to the same point on the model in every pose.
  const rest = new T.Object3D();
  rest.name = "arrow-rest";
  rest.position.set(0.029, 0.145, 0.008);
  bow.add(rest);
  const strings = [-1, 1].map((side) => {
    const mesh = new T.Mesh(
      new T.CylinderGeometry(0.003, 0.003, 1, 5),
      new T.MeshBasicMaterial({ color: 0xffefc6 }),
    );
    group.add(mesh);
    const tip = new T.Vector3(0, side * 0.8, 0.2)
      .applyQuaternion(bow.quaternion)
      .add(bow.position);
    return { mesh, tip };
  });
  group.add(b.mesh(), bow, right, arrow);
  const up = new T.Vector3(0, 1, 0),
    anchor = new T.Vector3(),
    grip = new T.Vector3(),
    palm = new T.Vector3(),
    idle = new T.Vector3(),
    end = new T.Vector3(),
    delta = new T.Vector3();
  arrow.name = "held-arrow";
  let lift = 0,
    pull = 0,
    last = 0;
  return {
    group,
    animate(t: number, drawing: boolean, ready: boolean, pose?: CameraPose) {
      const dt = Math.min(0.06, t - last);
      last = t;
      pull = T.MathUtils.clamp(pull + dt * (drawing ? 2.2 : -8), 0, 1);
      const ease = pull * pull * (3 - 2 * pull);
      lift += (Number(drawing) - lift) * (1 - Math.exp(-dt * 11));
      if (pose) {
        const { standing, gait, phase, aspect, recoil } = pose;
        const swing = gait * (1 - 0.88 * lift);
        group.position.set(
          -0.075 + 0.266 * lift + 0.022 * swing * Math.sin(phase),
          -0.223 -
            0.85 * (1 - standing) +
            0.174 * lift * lift +
            0.015 * swing * Math.sin(phase * 2) +
            0.004 * Math.sin(t * 2.44) -
            0.012 * lift -
            (ready ? 0 : 0.06),
          -0.16 - 0.038 * lift - Math.max(0, 1 - aspect) * 0.43,
        );
        group.rotation.set(recoil, 0, 0.031 * swing * Math.sin(phase));
      }
      anchor
        .copy(rest.position)
        .applyQuaternion(bow.quaternion)
        .add(bow.position);
      group.updateMatrixWorld(true);
      grip.copy(anchor).applyMatrix4(group.matrixWorld);
      grip.x *= 1.38 + 0.64 * ease;
      grip.y *= 1.38 + 0.64 * ease;
      grip.z += 0.3 + 0.225 * ease;
      group.worldToLocal(grip);
      idle.set(0.195, -0.196, -0.56);
      end.lerpVectors(idle, grip, lift * lift);
      right.rotation.z = -0.14 * ease;
      palm.set(0.117, -0.17, -0.56).applyQuaternion(right.quaternion);
      right.position.subVectors(end, palm);
      arrow.visible = ready;
      delta.subVectors(anchor, end);
      arrow.position.copy(end);
      arrow.scale.y = 0.755;
      arrow.quaternion.setFromUnitVectors(up, delta.normalize());
      for (const { mesh, tip } of strings) {
        delta.subVectors(end, tip);
        mesh.scale.y = delta.length();
        mesh.position.lerpVectors(tip, end, 0.5);
        mesh.quaternion.setFromUnitVectors(up, delta.normalize());
      }
    },
  };
}
