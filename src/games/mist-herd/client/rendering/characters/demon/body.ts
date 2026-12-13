import { aura } from "./aura";
import * as T from "three";
import { shapes } from "../../shapes";
export function demon() {
  const root = new T.Group(),
    body = shapes(),
    eyes = shapes(),
    bone = 0xdbd1b5,
    skin = 0x211e2d,
    black = 0x0c0b17;
  body.gem(black, 0, 1.3, 0, 0.95, 1.51, 0.72);
  body.gem(skin, 0, 1.87, -0.04, 1.63, 1.19, 0.88);
  body.gem(bone, 0, 2.51, -0.37, 0.87, 0.98, 0.82);
  body.gem(0xc9bca4, 0, 2.27, -0.69, 0.48, 0.79, 0.5, -0.35);
  body.gem(black, 0, 2.15, -0.925, 0.21, 0.27, 0.07);
  for (const s of [-1, 1]) {
    body.gem(skin, s * 0.76, 1.95, 0, 0.74, 0.74, 0.77);
    body.gem(black, s * 0.25, 2.55, -0.66, 0.29, 0.4, 0.17, 0, s * 0.23);
    eyes.gem(0xff5a14, s * 0.25, 2.55, -0.757, 0.153, 0.25, 0.078, 0, s * 0.23);
    for (let j = 0; j < 4; j++)
      body.rod(
        0x433747,
        [s * 0.05, 1.28 + j * 0.17, -0.36],
        [s * (0.39 + j * 0.07), 1.39 + j * 0.17, -0.24],
        0.046,
        0.076,
      );
    body.rod(
      0x675455,
      [s * 0.22, 2.79, -0.24],
      [s * 0.84, 3.18, -0.17],
      0.142,
      0.084,
    );
    body.rod(
      0x70595a,
      [s * 0.84, 3.18, -0.17],
      [s * 1.16, 3.67, -0.25],
      0.087,
      0.012,
    );
    body.rod(
      bone,
      [s * 0.75, 3.12, -0.17],
      [s * 0.62, 3.65, -0.11],
      0.07,
      0.009,
    );
    body.rod(
      bone,
      [s * 0.94, 3.32, -0.19],
      [s * 1.42, 3.44, -0.24],
      0.058,
      0.004,
    );
    body.rod(
      bone,
      [s * 0.44, 2.95, -0.19],
      [s * 0.33, 3.34, -0.34],
      0.066,
      0.004,
    );
  }
  for (const side of [-1, 1]) {
    body.gem(0x261d28, side * 0.105, 2.18, -0.824, 0.081, 0.16, 0.074);
    for (let i = 0; i < 8; i++) {
      const x = side * (0.44 + 0.061 * i);
      body.rod(
        i % 2 ? 0x261d32 : 0x171522,
        [x, 2.14, -0.185],
        [x + side * 0.183, 1.53 + 0.18 * Math.sin(i * 4), -0.245],
        0.135,
        0.006,
      );
    }
    for (let i = -2; i <= 2; i++)
      body.rod(
        bone,
        [side * (0.09 + 0.046 * i), 2.072, -0.797],
        [side * (0.09 + 0.046 * i), 1.982, -0.802],
        0.035,
        0.007,
      );
  }
  const glow = eyes.mesh();
  glow.material.emissive.setHex(0xff4300).multiplyScalar(2.3);
  glow.material.fog = false;
  root.add(body.mesh(), glow);
  const limbs = [-1, 1, -1, 1].map((s, i) => {
    const arm = i < 2,
      b = shapes();
    b.rod(skin, [0, 0, 0], [s * 0.2, -0.64, 0.1], 0.217, 0.156);
    b.rod(
      black,
      [s * 0.2, -0.64, 0.1],
      [s * 0.11, arm ? -1.39 : -1.05, -0.19],
      0.178,
      0.118,
    );
    if (arm)
      for (let j = -1; j <= 1; j++)
        b.rod(
          0x81706b,
          [s * 0.11 + j * 0.087, -1.31, -0.17],
          [s * 0.11 + j * 0.113, -1.66, -0.34],
          0.064,
          0.006,
        );
    const l = b.mesh();
    l.position.set(s * (arm ? 0.81 : 0.22), arm ? 1.95 : 1.05, 0);
    root.add(l);
    return l;
  });
  const sparks = new T.InstancedMesh(
    new T.IcosahedronGeometry(0.052),
    new T.MeshBasicMaterial({
      color: 0xff8659,
      transparent: true,
      depthWrite: false,
    }),
    32,
  );
  const matrix = new T.Matrix4();
  sparks.frustumCulled = false;
  sparks.visible = false;
  const breath = aura();
  root.add(sparks, breath);
  let stride = 0,
    reach = 0,
    phase = 0;
  return {
    root,
    flare(progress: number) {
      sparks.visible = progress > 0 && progress < 1;
      if (!sparks.visible) return;
      sparks.material.opacity = Math.sin(Math.PI * progress);
      for (let i = 0; i < sparks.count; i++) {
        const a = i * 2.4 + progress * 4,
          r = 0.78 + 0.56 * Math.sin(i + progress * 2);
        matrix
          .makeScale(0.56, 1.9, 0.56)
          .setPosition(
            r * Math.cos(a),
            3.3 * ((progress + i * 0.273) % 1),
            r * Math.sin(a),
          );
        sparks.setMatrixAt(i, matrix);
      }
      sparks.instanceMatrix.needsUpdate = true;
    },
    animate(
      t: number,
      moving: boolean,
      strike: boolean,
      jump: number,
      dt: number,
    ) {
      breath.material.uniforms.clock.value = t;
      stride += (Number(moving) - stride) * (1 - Math.exp(-12 * dt));
      reach += (Number(strike) - reach) * (1 - Math.exp(-18 * dt));
      phase += dt * (3 + 7 * stride);
      root.position.y =
        4 * jump * (1 - jump) +
        0.043 * Math.sin(t * 5) +
        0.07 * stride * Math.abs(Math.sin(phase));
      root.rotation.x = -0.13 * stride - 0.19 * reach;
      root.rotation.z = 0.047 * Math.sin(phase) * stride;
      limbs.forEach((l, i) => {
        const step =
          Math.sin(phase) *
          (0.11 + 0.61 * stride) *
          (i === 0 || i === 3 ? 1 : -1);
        l.rotation.x = i < 2 ? step * (1 - reach) + 1.67 * reach : step;
      });
    },
  };
}
