import { relief } from "../../../../logic/landforms";
import { shapes } from "../../shapes";
import { obstacles } from "../../../../logic/forest";
import type { MapId } from "../../../../logic/maps";
export function runestones(map: MapId) {
  const b = shapes(),
    r = shapes();
  let n = 0;
  for (const p of obstacles[map]) {
    if (!p.rock || n++ % 4 !== 0) continue;
    const { x, z } = p;
    const y = relief(p, map);
    b.lobe(0x384a58, x, y + 1.16, z, 0.99, 3.5, 0.81, n);
    for (const s of [-1, 1]) {
      const a: [number, number, number] = [x, y + 2.33, z + 0.52],
        m: [number, number, number] = [x + s * 0.19, y + 2.52, z + 0.47];
      r.rod(0x66fff1, a, m, 0.024);
      r.rod(0x66fff1, m, [x, y + 2.74, z + 0.39], 0.024);
    }
    r.rod(0x84ffff, [x, y + 2.12, z + 0.59], [x, y + 2.5, z + 0.49], 0.026);
  }
  const stone = b.mesh(),
    glyph = r.mesh();
  glyph.material.emissive.setHex(0x29ffdc).multiplyScalar(1.8);
  stone.add(glyph);
  return stone;
}
