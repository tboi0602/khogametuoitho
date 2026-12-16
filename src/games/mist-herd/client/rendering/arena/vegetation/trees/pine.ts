import { shapes } from "../../../shapes";
export function pine(k: number, far: boolean) {
  const b = shapes(true);
  b.rod(0x893f2a, [0, 0, 0], [0, 7, 0], 0.54, 0.22);
  const layers = far ? 3 : 5 + k;
  for (let j = 0; j < layers; j++) {
    const a = j / layers,
      r = 2.68 - 1.8 * a,
      y = 3.45 + a * (5 + k * 0.36);
    b.cone(j === 0 ? 0x164644 : 0x266354, 0, y, 0, r, 3.42);
    b.cone(0xe4f4ff, 0, y + 0.35, 0, r * 0.92, 3.17);
    if (!far)
      for (let i = 0; i < 6; i++) {
        const angle = i * 1.047 + j * 0.76;
        b.lobe(
          0xc8e3ee,
          r * 0.69 * Math.cos(angle),
          y - 0.96 - 0.11 * Math.sin(i + k),
          r * 0.69 * Math.sin(angle),
          r * 0.62,
          0.74,
          r * 0.61,
          j + i,
          true,
        );
      }
  }
  const m = b.mesh();
  m.material.userData.leaves = true;
  return m;
}
