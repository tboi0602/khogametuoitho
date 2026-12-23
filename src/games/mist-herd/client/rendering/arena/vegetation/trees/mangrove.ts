import * as T from "three";
import { sprays } from "../foliage";
import { shapes } from "../../../shapes";

// Distinct tidal mangrove: tall sweeping stilt-root cathedral (1.9m) + wide umbrella swamp canopy.
export function mangrove(k: number, far: boolean, atlas: T.Texture) {
  const b = shapes(true);
  const h = 5.1 + k * 0.45;
  const bark = [0x635444, 0x594c3e, 0x6c5a48][k % 3];
  const silt = 0x3b332b;
  const palette = [
    [0x154d40, 0x266f4d, 0x5d9d49],
    [0x13473c, 0x23684a, 0x6fa44c],
    [0x1a5443, 0x2f784f, 0x7cb050],
  ][k % 3];

  const leanX = 0.28 * Math.sin(k * 2.1 + 0.5);
  const leanZ = 0.24 * Math.cos(k * 1.7 + 0.8);

  // Trunk starts high above the sweeping stilt-root arch (clearly distinct from oak).
  const rootJoinY = 1.92;
  b.rod(
    bark,
    [leanX * 0.25, rootJoinY - 0.15, leanZ * 0.25],
    [leanX * 0.72, h * 0.68, leanZ * 0.72],
    0.34,
    0.25,
  );
  b.rod(
    bark,
    [leanX * 0.72, h * 0.68 - 0.06, leanZ * 0.72],
    [leanX, h, leanZ],
    0.25,
    0.15,
  );

  // Tall, dramatic arching aerial prop roots with wide gaps at deer eye level.
  const rootCount = far ? 4 : 7;
  for (let i = 0; i < rootCount; i++) {
    const angle = (i * Math.PI * 2) / rootCount + k * 0.65 + 0.22 * Math.sin(i * 3);
    const dx = Math.cos(angle),
      dz = Math.sin(angle);
    const attachY = rootJoinY + (i % 3) * 0.24;
    const kneeR = 0.76 + (i % 2) * 0.18;
    const footR = 1.28 + (i % 3) * 0.16;
    const knee: [number, number, number] = [
      leanX * 0.25 + dx * kneeR,
      0.95 + (i % 2) * 0.16,
      leanZ * 0.25 + dz * kneeR,
    ];
    const foot: [number, number, number] = [dx * footR, -0.32, dz * footR];
    if (far) {
      b.rod(silt, [leanX * 0.25, attachY, leanZ * 0.25], foot, 0.11, 0.075);
    } else {
      b.rod(bark, [leanX * 0.25, attachY, leanZ * 0.25], knee, 0.115, 0.09);
      b.rod(silt, knee, foot, 0.09, 0.062);
    }
  }

  // Wide umbrella-like mangrove crown with layered jade-teal fans.
  const crown = sprays(atlas);
  const branches = far ? 5 : 7;
  for (let j = 0; j < branches; j++) {
    const a = j * 2.4 + k * 1.1;
    const dx = Math.cos(a),
      dz = Math.sin(a);
    const level = j / branches;
    const reach = 2.45 - 0.95 * level + 0.18 * Math.sin(j * 3.7);
    const base = h - 1.35 + level * 1.3;
    const originX = leanX * (0.68 + 0.32 * level),
      originZ = leanZ * (0.68 + 0.32 * level);
    const elbow = new T.Vector3(
      originX + dx * reach * 0.55,
      base + 0.42,
      originZ + dz * reach * 0.55,
    );
    const tip = new T.Vector3(
      originX + dx * reach,
      base + 0.68 + 0.14 * Math.sin(a),
      originZ + dz * reach,
    );
    if (far) {
      if (j < 3)
        b.rod(bark, [originX, base, originZ], tip.toArray(), 0.14, 0.048);
      else tip.set(leanX, h + 0.12 * (j - 2), leanZ);
    } else {
      b.rod(bark, [originX, base, originZ], elbow.toArray(), 0.16, 0.098);
      b.rod(bark, elbow.toArray(), tip.toArray(), 0.098, 0.044);
    }
    const fans = far ? 5 : 8;
    for (let m = 0; m < fans; m++) {
      const direction = a + m * 2.4;
      const spread = far ? 2.65 : 2.15;
      crown.fan(
        tip,
        direction,
        m % 3 === 0
          ? 0.36 + 0.2 * Math.sin(j * 2 + m)
          : 0.92 + 0.42 * Math.sin(m * 3.1 + j),
        spread * (0.64 + 0.32 * Math.cos(m * 2.2)),
        spread * (0.86 + 0.16 * Math.cos(a + m)),
        palette[Math.min(2, Math.floor(level * 1.6 + (m % 3) * 0.52))],
        0,
      );
    }
  }
  const mesh = crown.finish(b.mesh());
  mesh.material.userData.leaves = true;
  return mesh;
}
