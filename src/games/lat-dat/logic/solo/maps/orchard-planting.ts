import { seeded } from "../../levels/seeded";

export function dogStarts(edge: number) {
  return [[-4, -14], [12, -15], [-18, -9.6], [4, -edge + 5], [-20, -4], [15, -4], [6, -1], [-6, -1]];
}

// Use the same planting plan on every peer, independent of the draw for roles.
// Keep three familiar trees behind the house, then scatter the rest in clumps
// with clear space between trunks, platforms, hiding spots and patrol starts.
export function backGarden(edge: number) {
  const random = seeded(37 * edge + 56);
  const size = (edge - 12) / 8;
  const rare = 2 * size + 1;
  const trees = [
    { x: 0.3, z: -12.7, gold: false },
    { x: -8.2, z: -14.25, gold: false },
    { x: 9.3, z: -13.7, gold: false },
  ];
  const hedges = [
    [-5, 4], [5, 4], [-11, -1], [11.8, -1.8], [-19, 3.5], [18, 3.5],
    [-5.2, -9], [5.2, -9], [22, -8], [-21, -8], [20.4, 14.5], [-26, 14],
  ];
  const dogs = dogStarts(edge);
  function plant(minDepth: number, maxDepth: number, target: number, gold: boolean) {
    for (let attempt = 0; attempt < 500 && trees.length < target; attempt++) {
      const x = (random() * 2 - 1) * (edge - 7);
      const z = -minDepth - random() * (maxDepth - minDepth);
      if (trees.some(t => Math.hypot(x - t.x, z - t.z) < 5.45)) continue;
      if (hedges.some(([u, v]) => Math.hypot(x - u, z - v) < 3.55)) continue;
      if (dogs.some(([u, v]) => Math.hypot(x - u, z - v) < 2.35)) continue;
      trees.push({ x, z, gold });
    }
  }
  plant(11.9, edge - 13.4, rare * (size - 1), false);
  plant(edge - 10.3, edge - 6.65, rare * size, true);

  const target = hedges.length + (size - 1) * 4;
  for (let attempt = 0; attempt < 500 && hedges.length < target; attempt++) {
    const x = (random() * 2 - 1) * (edge - 6);
    const z = -13.5 - random() * (edge - 22);
    if (trees.some(t => Math.hypot(x - t.x, z - t.z) < (t.gold ? 4.45 : 3.6))) continue;
    if (hedges.some(([u, v]) => Math.hypot(x - u, z - v) < 4.4)) continue;
    hedges.push([x, z]);
  }
  return { trees, hedges };
}
