import * as T from "three";
import type { Scenery } from "../scenery";
import { backroomsSize, cell } from "../../../../logic/maps/backrooms";

// Backrooms dressing: a grid of buzzing fluorescent panels, damp carpet
// stains and skirting boards.
export function backroomsDecor(room: T.Group, { box }: Scenery) {
  const { left, right, front, back, height: h } = backroomsSize;
  const lit = new T.MeshStandardMaterial({ color: 0xfffbe6, emissive: 0xfff3c0, emissiveIntensity: 1.25 });
  const panel = new T.BoxGeometry(1.2, 0.03, 0.6);
  const panels = new T.InstancedMesh(panel, lit, 96);
  let count = 0;
  const m = new T.Matrix4();
  for (let x = left + cell / 2; x < right; x += cell)
    for (let z = front + cell / 2; z < back; z += cell) {
      // A few tubes are dead, like the real thing.
      if ((Math.floor(x * 7 + z * 3) & 7) === 0) continue;
      m.makeTranslation(x, h - 0.02, z);
      panels.setMatrixAt(count++, m);
    }
  panels.count = count;
  room.add(panels);
  // Ceiling tile grid.
  for (let x = left; x <= right; x += 1.2) box(x, h - 0.005, (front + back) / 2, 0.03, 0.01, back - front, 0xb8ae88, "plaster");
  for (let z = front; z <= back; z += 1.2) box((left + right) / 2, h - 0.005, z, right - left, 0.01, 0.03, 0xb8ae88, "plaster");
  // Damp stains on the carpet.
  let seed = 41;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 18; i++)
    box(left + rand() * (right - left), 0.004, front + rand() * (back - front), 0.8 + rand() * 1.6, 0.008, 0.6 + rand() * 1.4, 0x9c8d5f, "carpet");
  // Skirting along the outer walls.
  box((left + right) / 2, 0.06, front + 0.02, right - left, 0.12, 0.04, 0xe9dfb8, "plaster");
  box((left + right) / 2, 0.06, back - 0.02, right - left, 0.12, 0.04, 0xe9dfb8, "plaster");
  box(left + 0.02, 0.06, (front + back) / 2, 0.04, 0.12, back - front, 0xe9dfb8, "plaster");
  box(right - 0.02, 0.06, (front + back) / 2, 0.04, 0.12, back - front, 0xe9dfb8, "plaster");
}
