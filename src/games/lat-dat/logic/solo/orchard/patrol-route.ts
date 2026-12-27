import type { Flat, Garden } from "../maps/orchard";
import { COOP, HALF_DEPTH, HALF_WIDTH } from "../maps/orchard-coop";
import { FRONT } from "../maps/orchard-fence";

// A shared half-metre walking grid for the dogs and computer-controlled
// neighbors. Leave room to round the corners of the house and bamboo screens.
export function patrolRoutes(garden: Garden) {
  const { edge } = garden;
  const cols = edge * 4 + 1, rows = Math.ceil((FRONT + edge) * 2) + 1;
  const walls = new Uint8Array(cols * rows);
  const queue = new Int32Array(walls.length);
  const parent = new Int32Array(walls.length);
  const point = (index: number) => ({ x: (index % cols) / 2 - edge, z: Math.floor(index / cols) / 2 - edge });
  const cell = (x: number, z: number) =>
    Math.min(cols - 2, Math.max(1, Math.round((x + edge) * 2))) +
    Math.min(rows - 2, Math.max(1, Math.round((z + edge) * 2))) * cols;
  function block(x: number, z: number, w: number, d: number) {
    const left = Math.max(0, Math.ceil((edge + x - w / 2 - 0.42) * 2));
    const right = Math.min(cols - 1, Math.floor((edge + x + w / 2 + 0.42) * 2));
    if (left > right) return;
    const top = Math.max(0, Math.ceil((edge + z - d / 2 - 0.42) * 2));
    const bottom = Math.min(rows - 1, Math.floor((edge + z + d / 2 + 0.42) * 2));
    for (let row = top; row <= bottom; row++) walls.fill(1, row * cols + left, row * cols + right + 1);
  }
  for (const { at, size } of garden.obstacles) block(at[0], at[2], size[0], size[2]);
  block(COOP.x, COOP.z, HALF_WIDTH * 2, HALF_DEPTH * 2);
  // Close the three gates for patrols even when a thief is just outside.
  block(0, FRONT, edge * 2, 0.3);

  function clear(a: Flat, b: Flat) {
    const dx = b.x - a.x, dz = b.z - a.z;
    const steps = Math.ceil(Math.hypot(dx, dz) * 4);
    for (let i = 1; i <= steps; i++) {
      if (walls[cell(a.x + dx * i / steps, a.z + dz * i / steps)]) return false;
    }
    return true;
  }

  // Search only on a blocked approach. If the goal is a trunk or platform,
  // stop at the closest walkable point instead of trying to enter the prop.
  const directions = [1, -1, cols, -cols];
  function detour(p: Flat, dest: Flat) {
    const start = cell(p.x, p.z), end = cell(dest.x, dest.z);
    parent.fill(-1);
    queue[0] = parent[start] = start;
    let best = start, closest = Infinity;
    for (let i = 0, count = 1; i < count; i++) {
      const at = queue[i];
      const dx = at % cols - end % cols, dz = Math.floor(at / cols) - Math.floor(end / cols);
      const d = dx * dx + dz * dz;
      if (d < closest) {
        closest = d;
        best = at;
        if (d === 0 || (walls[end] && d <= 4)) break;
      }
      for (const offset of directions) {
        const next = at + offset;
        if (walls[next] || parent[next] !== -1) continue;
        parent[next] = at;
        queue[count++] = next;
      }
    }
    let waypoint = best;
    while (parent[waypoint] !== start && !clear(p, point(waypoint))) waypoint = parent[waypoint];
    return best === start ? dest : point(waypoint);
  }

  const cache = new WeakMap<object, { x: number; z: number; waypoint: Flat; until: number }>();
  return (agent: object, p: Flat, dest: Flat, seconds: number) => {
    if (clear(p, dest)) return dest;
    const last = cache.get(agent);
    if (last && last.until > seconds && Math.hypot(last.x - dest.x, last.z - dest.z) < 1.5 &&
        Math.hypot(p.x - last.waypoint.x, p.z - last.waypoint.z) > 0.45) return last.waypoint;
    const waypoint = detour(p, dest);
    cache.set(agent, { x: dest.x, z: dest.z, waypoint, until: seconds + 0.65 });
    return waypoint;
  };
}
