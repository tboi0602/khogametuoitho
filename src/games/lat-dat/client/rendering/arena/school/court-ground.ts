import { grassPatch } from "./meadow";
import { canteen, grounds, middle, volleyball } from "../../../../logic/solo/maps/school/plan";
import { seeded } from "../../../../logic/levels/seeded";
import type { CampusMesh } from "./campus-mesh";

export function sportsGround(m: CampusMesh) {
  const r = seeded(936);
  // 512x1024 uses 9x less VRAM & startup CPU than 1536x3072 while keeping crisp earthy grain!
  const surface = m.surface(
    "yard-earth",
    512,
    1024,
    (c) => {
      c.fillStyle = "#c8a97e";
      c.fillRect(0, 0, 512, 1024);
      for (let i = 0; i < 1400; i++) {
        c.fillStyle = i % 3 === 0 ? "#8d6d4812" : i % 3 === 1 ? "#ebd0a318" : "#705d3f10";
        c.beginPath();
        c.ellipse(r() * 512, r() * 1024, r() * 54, 5 + r() * 26, r() * 3, 0, Math.PI * 2);
        c.fill();
      }
      for (let i = 0; i < 3200; i++) {
        c.fillStyle = i % 2 ? "#7d5b3a22" : "#f2e1b824";
        c.fillRect(r() * 512, r() * 1024, 2 + r() * 3, 2 + r() * 3);
      }
    },
    true,
    { roughness: 0.95, bumpScale: 0.01 },
  );
  m.face(surface, -61, 0.006, middle, 44, grounds.south - grounds.north, 0, -Math.PI / 2);
  for (const [cx, cz, w, d] of [
    [-47, volleyball.z + 2.4, 1.6, 7.8],
    [-46.25, volleyball.z - 7.6, 3, 1.3],
    [-64.7, volleyball.z + 4.9, 1.1, 5.1],
    [-66.6, volleyball.z - 4.6, 2.8, 5.1],
    [-44, 10, 1.5, 5],
    [canteen.x - 3, canteen.z - canteen.width / 2 - 4.8, 1.2, 3.4],
  ]) {
    grassPatch(m, r, cx, cz, w * 2.55, d * 2.55, true);
  }
}
