import * as T from "three";
import { shapes } from "../shapes";
export function furnishings() {
  const b = shapes(),
    lantern = shapes(),
    brass = 0xe9b766,
    wood = 0x482427;
  for (const s of [-1, 1]) {
    // Carved beams, window trim and lantern brackets.
    b.box(wood, 3.46 * s, 1.4, -2.69, 0.19, 3.1, 0.27);
    b.box(wood, s * 2.17, 0.916, -2.61, 1.91, 0.13, 0.35);
    b.box(wood, s * 2.17, 2.85, -2.67, 1.94, 0.14, 0.22);
    b.box(wood, s * 1.33, 1.57, 3.18, 0.23, 3.14, 0.25);
    b.rod(wood, [s * 3.6, 3.57, 3.2], [0, 5.85, 3.2], 0.15);
    b.box(wood, s * 2.36, 1.76, 3.15, 1.32, 1.46, 0.13);
    for (const dx of [-1, 1])
      for (const dy of [-1, 1])
        b.box(
          0xffc160,
          s * 2.36 + dx * 0.295,
          1.76 + dy * 0.32,
          3.23,
          0.51,
          0.55,
          0.064,
        );
    b.rod(wood, [s * 3.36, 0, 3.54], [s * 3.36, 3.49, 3.54], 0.145);
    b.box(wood, s * 3.36, 3.15, 3.35, 0.18, 0.16, 0.91);
  }
  b.box(wood, 0, 3.38, 3.37, 7.6, 0.19, 1.19);
  b.box(0x94542f, 0, 3.25, 3.19, 3.12, 0.16, 0.25);
  b.box(0x633f39, 2.33, 5.04, -1.85, 0.73, 3, 0.81);
  b.box(wood, 2.33, 6.52, -1.85, 0.91, 0.21, 0.93);
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 5 - j; i++) {
      const x = -2.96 + i * 0.31 + j * 0.16,
        y = 0.87 + j * 0.239;
      b.rod(0x763822, [x, y, -2.29], [x, y, -1.64], 0.15);
      b.rod(0xe89b5b, [x, y, -1.64], [x, y, -1.628], 0.119);
    }
  for (let j = 0; j < 6; j++) {
    b.box(
      [0x285749, 0xa6412a, 0xaa8045][j % 3],
      1.99 + j * 0.114,
      0.996,
      -1.95,
      0.106,
      0.52 - (j % 3) * 0.046,
      0.35,
    );
    b.box(brass, 1.99 + j * 0.114, 0.883, -1.765, 0.106, 0.031, 0.02);
  }
  b.rod(0x33614d, [2.89, 0.74, -1.88], [2.89, 1.04, -1.88], 0.142, 0.172);
  for (let i = 0; i < 3; i++)
    b.rod(
      i === 0 ? wood : i === 1 ? brass : 0xffe2a0,
      [0, 2.56, -2.37 + i * 0.121],
      [0, 2.56, -2.25 + i * 0.121],
      0.45 - i * 0.054,
    );
  for (let i = 0; i < 12; i++)
    b.gem(
      wood,
      0.29 * Math.cos((i * Math.PI) / 6),
      2.56 + 0.29 * Math.sin((i * Math.PI) / 6),
      -1.99,
      0.044,
      0.044,
      0.022,
    );
  b.rod(wood, [0, 2.56, -1.974], [0.179, 2.71, -1.974], 0.018);
  const pendulum = shapes();
  pendulum.rod(wood, [0, 0, 0], [0, -0.57, 0], 0.02);
  pendulum.gem(brass, 0, -0.58, 0, 0.18, 0.18, 0.08);
  const arm = pendulum.mesh();
  arm.position.set(0, 2.56, -1.96);
  lantern.rod(wood, [0, 0, 0], [0, -0.62, 0], 0.018);
  lantern.rod(brass, [0, -0.59, 0], [0, -0.98, 0], 0.163, 0.16);
  for (const y of [-0.57, -1])
    lantern.rod(wood, [0, y, 0], [0, y - 0.06, 0], 0.22);
  const lamps = [-1, 1].map((s) => {
    const lamp = lantern.mesh();
    lamp.position.set(s * 1.87, 3.57, -0.35);
    lamp.material.emissive.setHex(0x7f3007);
    return lamp;
  });
  const group = new T.Group();
  group.add(b.mesh(), arm, ...lamps);
  const particles = new T.InstancedMesh(
      new T.IcosahedronGeometry(0.021),
      new T.MeshBasicMaterial({ color: 0xffcd63 }),
      34,
    ),
    p = new T.Object3D();
  particles.frustumCulled = false;
  group.add(particles);
  return {
    group,
    animate(t: number) {
      lamps.forEach(
        (lamp, i) => (lamp.rotation.z = 0.088 * Math.sin(t * 1.55 + i)),
      );
      arm.rotation.z = 0.41 * Math.sin(t * Math.PI);
      for (let i = 0; i < 34; i++) {
        const a = (t * 0.69 + i * 0.338) % 1;
        p.position.set(
          Math.sin(i * 38) * 0.54 + 0.07 * Math.sin(t * 4 + i),
          0.53 + a * 1.04,
          -1.72 + 0.12 * Math.cos(i * 36),
        );
        p.scale.setScalar(1 - a);
        p.updateMatrix();
        particles.setMatrixAt(i, p.matrix);
      }
      particles.instanceMatrix.needsUpdate = true;
    },
  };
}
