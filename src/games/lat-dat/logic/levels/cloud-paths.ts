import type { Block, Breeze, Machine, Vec } from "./cloud-isle";

export const amber = "#ffc04a";
export const rope = "#b67a49";
type Port = [string, Vec, number, number];

// Angles, sizes and colours describe the same solid for both Rapier and Three.
export function buildPaths(ports: Port[], blocks: Block[], wind: Breeze[], machines: Machine[], marks: Vec[]) {
  function solid(at: Vec, size: Vec, paint: string, yaw = 0, pitch = 0) {
    blocks.push({ at, size, paint, yaw, pitch, tone: "wood" });
  }
  function plank(a: Vec, b: Vec, width: number, color = rope) {
    const [x, y, z] = a,
      dx = b[0] - x,
      dy = b[1] - y,
      dz = b[2] - z;
    const yaw = Math.atan2(dx, dz),
      pitch = -Math.atan2(dy, Math.hypot(dx, dz));
    const length = Math.hypot(dx, dy, dz);
    solid([x + dx / 2, y + dy / 2 - 0.14, z + dz / 2], [width, 0.28, length + 0.16], color, yaw, pitch);
    for (const side of [-1, 1]) {
      const shift = side * (width / 2 - 0.09);
      solid(
        [x + dx / 2 + Math.cos(yaw) * shift, y + dy / 2 - 0.04, z + dz / 2 - Math.sin(yaw) * shift],
        [0.16, 0.16, length],
        "#fff0bc",
        yaw,
        pitch,
      );
    }
  }
  function fan(at: Vec, flow: Vec, radius = 6, height = 13) {
    wind.push({ at, flow, radius, height });
  }
  function machine(id: string, kind: Machine["kind"], at: Vec, size: Vec, travel = 0) {
    machines.push({ id, kind, at, size, travel });
  }
  function between(a: number, b: number, width: number, secret = false) {
    const [, [x, y, z], w, d] = ports[a],
      [, [u, v, t], w2, d2] = ports[b];
    const dx = u - x,
      dz = t - z;
    // Start on the lawn and span the void. A landing at either end clears the sheer cliff.
    let first = Math.min(0.43, (w / 2 - 0.1) / Math.abs(dx), (d / 2 - 0.1) / dz);
    let last = Math.min(0.43, (w2 / 2 - 0.1) / Math.abs(dx), (d2 / 2 - 0.1) / dz);
    // Run the high end to the lip, extend the low end back onto its lawn.
    // Account for the missing metre in the middle of jumping bridges.
    const run = (Math.abs(v - y) / 0.395 + 1.2) / Math.hypot(dx, dz);
    if (v > y) first = Math.max(0.06, Math.min(first, 1 - last - run));
    if (v < y) last = Math.max(0.06, Math.min(last, 1 - first - run));
    const point = (f: number, h: number): Vec => [x + dx * f, h, z + dz * f];
    const start = point(first, y + 0.06),
      end = point(1 - last, v + 0.06);
    const color = secret ? "#9075b5" : rope;
    const mid = point((first + 1 - last) / 2, (y + v) / 2);
    // Narrow traverses alternate with wide rest areas. Provide a jump or a glide on long spans.
    const gap = secret ? 0.52 : a === 4 || a === 6 || a === 10 || a === 13 ? 0.45 : 0;
    if (gap) {
      const k = gap / Math.hypot(end[0] - start[0], end[2] - start[2]);
      const half = (sign: number): Vec => [
        mid[0] + sign * (end[0] - start[0]) * k,
        mid[1],
        mid[2] + sign * (end[2] - start[2]) * k,
      ];
      plank(start, half(-1), width, color);
      plank(half(1), end, width, color);
    } else plank(start, end, width, color);
    if (!secret && [2, 4, 5, 6, 8, 10, 13, 14].includes(a)) {
      // Strike across the route, never through a lawn or through the spawn.
      const section = Math.floor(a / 4),
        sweeping = [2, 6, 8, 14].includes(a);
      const yaw = Math.atan2(dx, dz),
        pitch = -Math.atan2(v - y, Math.hypot(dx, dz) * (1 - last - first) - gap * 2);
      const offset = sweeping ? 2.45 : 0;
      const center: Vec = [
        mid[0] + offset * Math.cos(yaw),
        mid[1] + (sweeping ? 0.67 : 1.15),
        mid[2] - offset * Math.sin(yaw),
      ];
      if (sweeping) solid([center[0], center[1] - 0.88, center[2]], [1.6, 0.4, 1.4], "#58697a", yaw, pitch);
      machines.push({
        id: "guard-" + a,
        kind: sweeping ? "sweeper" : "ram",
        section,
        at: center,
        yaw,
        pitch,
        size: sweeping ? [8.7, 0.48, 0.46] : [1.25, 2.1, 1],
        travel: sweeping ? 1.55 + section * 0.22 : 4.3,
      });
    }
    if (secret) {
      solid([start[0], y + 0.1, start[2]], [1.2, 0.2, 1.2], "#bd8bed", Math.PI / 4);
      fan(mid, [Math.sign(dx) * 1.8, 7, 2.6], 5);
    }
  }
  solid([-6.8, 14.06, 137], [1.6, 0.12, 1.6], "#dc663d");
  // Three choices per region. The lift corridors align with the shortcut validation gates.
  for (let j = 0; j < 4; j++) {
    const i = j * 4 + 1;
    between(i, 16 + j, 2.6, true);
    between(16 + j, i + 2, 2.8, true);
    const [, [x, y, z]] = ports[i],
      [, [u, v, t]] = ports[i + 2];
    const side = [1, 1, 1, -1][j];
    const offset = side * [5, 4.3, 5.4, 6.2][j];
    const gate: Vec = [(x + u) / 2 + offset, (y + v) / 2 + [3.3, 7.1, 4, 5.8][j], (z + t) / 2];
    marks.push(gate);
    for (let k = 0; k < 5; k++) {
      const f = 0.15 + k * 0.165;
      fan(
        [x + (u - x) * f + offset * Math.sin(Math.PI * f), y + (v - y) * f - 1, z + (t - z) * f],
        [k < 2 ? side * 1.5 : -side * 1.8, j === 2 ? [9.8, 10.2, 10.2, 10.1, 8.9][k] : k < 3 ? 8 : 5, 5.5],
        8.5,
        j === 2 ? 13 : 11,
      );
    }
    if (j) {
      // A moving blocker forces an approach above, below or beside the red bar.
      machines.push({ id: "sky-guard-" + j, kind: "ram", section: j, at: gate, size: [1.35, 5.4, 1.1], travel: 5.3 });
    }
  }
  // First flight: a separate sloped return from the mesh underneath the gap.
  plank([0, 0, 5.5], [0, 3, 13], 4);
  solid([-6, -0.7, 33.5], [17, 0.3, 7], "#487c79");
  plank([-13, -0.5, 34], [-13, 3, 24], 2.8);
  plank([-13, 3, 24], [-10, 3, 24], 2.8);
  plank([-3.5, 3, 28], [-5, 4.15, 31.3], 4);
  machine("float", "raft", [-6, 4.38, 34], [6, 0.36, 5.6]);
  between(2, 3, 2.7);
  between(3, 4, 3.4);
  machine("windbreak", "cart", [2, 12.2, 103], [4.2, 2.4, 0.3], 4.6);
  fan([1, 11, 103], [6, 0, 0], 6, 4);
  between(4, 5, 3.4);
  solid([-4, 14.09, 137], [3, 0.18, 3], amber);
  machine("mill", "wheel", [-17, 21, 144], [1, 14, 0.42], 0.45);
  solid([-17, 17, 145], [1, 8, 1], "#b4543a");
  solid([-9, 14.06, 136], [2, 0.12, 2], "#dc663d");
  between(5, 6, 2.8);
  between(6, 7, 2.45);
  between(7, 8, 4);
  between(8, 9, 3.5);
  machine("lift", "basket", [-10, 27.75, 286], [7, 0.5, 7], 9);
  plank([-10, 28, 280], [-10, 28, 282.5], 4);
  plank([-10, 37, 289.5], [-13, 37, 294], 3.7);
  // Maintenance route for a missed lift.
  plank([-15, 28, 272], [-24, 37, 292], 2.6);
  fan([-18, 32, 289], [-4, 6, 3.8], 7);
  between(10, 11, 2.35);
  machine("drift", "ferry", [-22, 39.6, 325], [5, 0.45, 6], 6);
  machine("veil", "shutter", [-2, 44.8, 360], [9, 3.2, 0.5], 4.1);
  between(11, 12, 3.4);
  machine("stone-a", "sink", [-4, 46, 394], [7, 0.65, 8], 1.3);
  machine("stone-b", "sink", [-1, 49, 401], [6, 0.65, 6], 1.6);
  fan([-4, 45, 393], [0, 8, 3.6], 8);
  // Low steps around the sinking rocks.
  plank([-11, 45, 378], [-11, 54, 401], 2.8);
  between(13, 14, 3.3);
  between(14, 15, 2.25);
  fan([-20, 49, 449], [3.6, 8, 4.5], 9);
  fan([0, 59, 505], [0, 8, 4.6], 8, 10);
  fan([0, 60, 513], [0, 6.2, 3], 7, 8);
  machines.push({ id: "final-guard", kind: "ram", section: 3, at: [0, 64.9, 511], size: [1.7, 4.6, 1.4], travel: 6.4 });
  machine("beacon", "ring", [0, 63.75, 517], [10, 0.5, 10], 0.28);
  solid([0, 63, 527], [15, 2, 10], "#f5d295");
  solid([4.4, 64.06, 524], [2, 0.12, 2], "#dc663d");
  // Catch below the last flight and ramp back to the take-off platform.
  solid([0, 56, 515], [25, 0.45, 16], "#518888");
  plank([11, 56.23, 519], [11, 60.08, 507], 2.8);
}
