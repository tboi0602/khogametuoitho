import type { MuseumSpec, Point3 } from "./museum";

import { FLOOR2_Y } from "./museum-heights";
import { storeX } from "./museum-storage";

const FLOOR2_THRESHOLD = 3.2;

export type NavNode = {
  id: string;
  p: Point3;
  neighbors: number[];
};

export type MuseumNavGraph = {
  nodes: NavNode[];
  indexById: Map<string, number>;
};

const graphCache = new WeakMap<MuseumSpec, MuseumNavGraph>();

function dist3(a: Point3, b: Point3) {
  return Math.hypot(a.x - b.x, (a.y - b.y) * 1.4, a.z - b.z);
}

/**
 * Exact parametric 2-floor waypoint graph for `museum-heist` (`small`, `medium`, `large`).
 * Every undirected edge is a guaranteed unobstructed walkable corridor (through doorways,
 * cross-wing arches, straight up/down both staircases, around the T2 central atrium void,
 * around pedestals, and out to the Prison Annex & Disco Dance Room).
 */
export function museumNavGraph(spec: MuseumSpec): MuseumNavGraph {
  const cached = graphCache.get(spec);
  if (cached) return cached;

  const { halfW, halfD, wingX, wingCenterX, southBridgeD, stair, jail, wc, dining, kitchen, doorNorthZ, doorSouthZ, pedZ } = spec;
  const northLaneZ = (-halfD + stair.zTop) / 2;
  const southLaneZ = halfD - southBridgeD / 2;
  const stairBotZ = stair.zBottom + 1.8;
  const stairTopZ = stair.zTop - 1.8;
  const t2MidZ = (spec.upperArchNorthZ + spec.upperArchSouthZ) / 2;
  const southHallZ = Math.min(halfD - 2.4, pedZ + 3.6);
  const northClearZ = -halfD + 6.4;

  const raw: [string, Point3][] = [
    ["store_w", {x: -storeX(spec), y: 0, z: -halfD - 0.45}],
    ["store_e", {x: storeX(spec), y: 0, z: -halfD - 0.45}],
    // Tầng 1 Central Hall
    ["c_nw_door", { x: -wingX + 2.0, y: 0, z: doorNorthZ }],
    ["c_ne_door", { x: wingX - 2.0, y: 0, z: doorNorthZ }],
    ["c_n_w", { x: -3.2, y: 0, z: northClearZ }],
    ["c_n_e", { x: 3.2, y: 0, z: northClearZ }],
    ["c_n_mid", { x: 0, y: 0, z: northClearZ + 0.6 }],
    ["c_mid", { x: 0, y: 0, z: stairBotZ }],
    ["c_w_stair", { x: -stair.xOffset, y: 0, z: stairBotZ }],
    ["c_e_stair", { x: stair.xOffset, y: 0, z: stairBotZ }],
    ["c_sw_door", { x: -wingX + 2.0, y: 0, z: doorSouthZ }],
    ["c_se_door", { x: wingX - 2.0, y: 0, z: doorSouthZ }],
    ["c_s", { x: 0, y: 0, z: southHallZ }],

    // Tầng 1 West Wing + Separate Prison Annex
    ["w1_n", { x: -wingCenterX, y: 0, z: doorNorthZ }],
    ["w1_arch", { x: -wingCenterX, y: 0, z: -0.8 }],
    ["w1_s", { x: -wingCenterX, y: 0, z: doorSouthZ }],
    ["w1_corr", { x: -halfW + 1.6, y: 0, z: jail.corridorZ }],
    ["jail_vest", { x: jail.corridorXEnd - 1.6, y: 0, z: jail.corridorZ }],
    ["jail_cell", { x: jail.inside[0] + 0.8, y: 0, z: jail.corridorZ }],

    // Tầng 1 East Wing + Spacious WC Loop + Grand Royal Dining Hall + Spacious Kitchen Loop (ALL degree >= 2 -> ZERO U-turns!)
    ["e1_n", { x: wingCenterX, y: 0, z: doorNorthZ }],
    ["e1_wc", { x: halfW - 1.5, y: 0, z: wc.z }],
    ["wc_hall", { x: wc.minX + 2.4, y: 0, z: wc.z }],
    ["wc_n", { x: wc.minX + 5.2, y: 0, z: wc.z - 2.4 }],
    ["wc_s", { x: wc.minX + 5.2, y: 0, z: wc.z + 2.4 }],
    ["e1_arch", { x: wingCenterX, y: 0, z: -0.8 }],
    ["e1_s", { x: wingCenterX, y: 0, z: doorSouthZ }],
    ["e1_dining", { x: halfW - 1.5, y: 0, z: dining.z }],
    ["dining_entry", { x: dining.minX + 1.6, y: 0, z: dining.z }],
    ["dining_n", { x: dining.table.x, y: 0, z: dining.z - 3.6 }],
    ["dining_s", { x: dining.table.x, y: 0, z: dining.z + 3.6 }],
    ["kitchen_door", { x: kitchen.minX - 1.4, y: 0, z: kitchen.z }],
    ["kitchen_in", { x: kitchen.minX + 2.0, y: 0, z: kitchen.z }],
    ["kitchen_n", { x: kitchen.minX + 6.0, y: 0, z: kitchen.z - 2.2 }],
    ["kitchen_s", { x: kitchen.minX + 6.0, y: 0, z: kitchen.z + 2.2 }],

    // Tầng 2 North Balcony & Staircase Tops
    ["t2_nw", { x: -wingCenterX, y: FLOOR2_Y, z: northLaneZ }],
    ["t2_w_stair", { x: -stair.xOffset, y: FLOOR2_Y, z: stairTopZ }],
    ["t2_n_mid", { x: 0, y: FLOOR2_Y, z: northLaneZ }],
    ["t2_e_stair", { x: stair.xOffset, y: FLOOR2_Y, z: stairTopZ }],
    ["t2_ne", { x: wingCenterX, y: FLOOR2_Y, z: northLaneZ }],

    // Tầng 2 West & East Wings
    ["t2_w_an", { x: -wingCenterX, y: FLOOR2_Y, z: spec.upperArchNorthZ }],
    ["t2_w_mid", { x: -wingCenterX, y: FLOOR2_Y, z: t2MidZ }],
    ["t2_w_as", { x: -wingCenterX, y: FLOOR2_Y, z: spec.upperArchSouthZ }],
    ["t2_sw", { x: -wingCenterX, y: FLOOR2_Y, z: southLaneZ }],
    ["t2_e_an", { x: wingCenterX, y: FLOOR2_Y, z: spec.upperArchNorthZ }],
    ["t2_e_mid", { x: wingCenterX, y: FLOOR2_Y, z: t2MidZ }],
    ["t2_e_as", { x: wingCenterX, y: FLOOR2_Y, z: spec.upperArchSouthZ }],
    ["t2_se", { x: wingCenterX, y: FLOOR2_Y, z: southLaneZ }],

    // Tầng 2 South Treasure Bridge (skirts south of the center chalice pedestal!)
    ["t2_s_w", { x: -2.6, y: FLOOR2_Y, z: southLaneZ }],
    ["t2_s_pass", { x: 0, y: FLOOR2_Y, z: southLaneZ + 1.65 }],
    ["t2_s_e", { x: 2.6, y: FLOOR2_Y, z: southLaneZ }],
  ];

  const nodes: NavNode[] = raw.map(([id, p]) => ({ id, p, neighbors: [] }));
  const indexById = new Map(nodes.map((n, i) => [n.id, i]));
  const link = (a: string, b: string) => {
    const ia = indexById.get(a);
    const ib = indexById.get(b);
    if (ia === undefined || ib === undefined) return;
    if (!nodes[ia].neighbors.includes(ib)) nodes[ia].neighbors.push(ib);
    if (!nodes[ib].neighbors.includes(ia)) nodes[ib].neighbors.push(ia);
  };

  // Tầng 1 Central Hall edges
  link("c_nw_door", "c_n_w");
  link("c_n_w", "c_n_mid");
  link("c_n_mid", "c_n_e");
  link("c_n_e", "c_ne_door");
  link("c_n_mid", "c_mid");
  link("c_mid", "c_w_stair");
  link("c_mid", "c_e_stair");
  link("c_mid", "c_s");
  link("c_w_stair", "c_sw_door");
  link("c_e_stair", "c_se_door");
  link("c_sw_door", "c_s");
  link("c_se_door", "c_s");

  // Tầng 1 Wings & Annexes
  link("c_n_w", "store_w");
  link("c_n_e", "store_e");
  link("c_nw_door", "w1_n");
  link("w1_n", "w1_arch");
  link("w1_arch", "w1_s");
  link("w1_s", "c_sw_door");
  link("w1_s", "w1_corr");
  link("w1_corr", "jail_vest");
  link("jail_vest", "jail_cell");

  link("c_ne_door", "e1_n");
  link("e1_n", "e1_arch");
  link("e1_n", "e1_wc");
  link("e1_arch", "e1_wc");
  link("e1_wc", "wc_hall");
  link("wc_hall", "wc_n");
  link("wc_n", "wc_s");
  link("wc_s", "wc_hall");
  link("e1_arch", "e1_s");
  link("e1_s", "c_se_door");
  link("e1_s", "e1_dining");
  link("e1_dining", "dining_entry");
  link("dining_entry", "dining_n");
  link("dining_entry", "dining_s");
  link("dining_n", "kitchen_door");
  link("dining_s", "kitchen_door");
  link("kitchen_door", "kitchen_in");
  link("kitchen_in", "kitchen_n");
  link("kitchen_n", "kitchen_s");
  link("kitchen_s", "kitchen_in");

  // Grand Dual Staircases (straight ramps!)
  link("c_w_stair", "t2_w_stair");
  link("c_e_stair", "t2_e_stair");

  // Tầng 2 Full 360° Mezzanine Loop
  link("t2_nw", "t2_w_stair");
  link("t2_w_stair", "t2_n_mid");
  link("t2_n_mid", "t2_e_stair");
  link("t2_e_stair", "t2_ne");

  link("t2_nw", "t2_w_an");
  link("t2_w_an", "t2_w_mid");
  link("t2_w_mid", "t2_w_as");
  link("t2_w_as", "t2_sw");

  link("t2_ne", "t2_e_an");
  link("t2_e_an", "t2_e_mid");
  link("t2_e_mid", "t2_e_as");
  link("t2_e_as", "t2_se");

  link("t2_sw", "t2_s_w");
  link("t2_s_w", "t2_s_pass");
  link("t2_s_pass", "t2_s_e");
  link("t2_s_e", "t2_se");

  const graph = { nodes, indexById };
  graphCache.set(spec, graph);
  return graph;
}

type ZoneInfo = { zone: string; candidates: string[] };

/** Classify any 3D point inside the museum into its exact physical room/zone & unobstructed entry nav nodes. */
function classifyZone(p: Point3, spec: MuseumSpec): ZoneInfo {
  const { halfW, halfD, wingX, southBridgeD, stair, jail } = spec;

  // Mid-staircase detection (when actively walking up or down either Grand Staircase)
  const onStairZ = p.z >= stair.zTop - 0.35 && p.z <= stair.zBottom + 0.35;
  if (onStairZ && p.y > 0.35 && p.y < FLOOR2_Y - 0.35) {
    if (Math.abs(p.x + stair.xOffset) <= stair.width / 2 + 0.7) {
      return { zone: "stair_w", candidates: ["c_w_stair", "t2_w_stair"] };
    }
    if (Math.abs(p.x - stair.xOffset) <= stair.width / 2 + 0.7) {
      return { zone: "stair_e", candidates: ["c_e_stair", "t2_e_stair"] };
    }
  }

  // Tầng 2 zones
  if (p.y >= FLOOR2_THRESHOLD) {
    const southEdge = halfD - southBridgeD - 0.15;
    if (p.z <= stair.zTop + 0.25) {
      if (p.x < -wingX) return { zone: "t2_nw", candidates: ["t2_nw"] };
      if (p.x > wingX) return { zone: "t2_ne", candidates: ["t2_ne"] };
      return { zone: "t2_n", candidates: ["t2_w_stair", "t2_n_mid", "t2_e_stair"] };
    }
    if (p.z >= southEdge) {
      if (p.x < -wingX) return { zone: "t2_sw", candidates: ["t2_sw"] };
      if (p.x > wingX) return { zone: "t2_se", candidates: ["t2_se"] };
      return { zone: "t2_s", candidates: p.x <= 0 ? ["t2_s_w", "t2_s_pass"] : ["t2_s_e", "t2_s_pass"] };
    }
    if (p.x < 0) {
      if (p.z < spec.upperArchNorthZ) return { zone: "t2_w_n", candidates: ["t2_nw", "t2_w_an"] };
      if (p.z < spec.upperArchSouthZ) return { zone: "t2_w_m", candidates: ["t2_w_an", "t2_w_mid", "t2_w_as"] };
      return { zone: "t2_w_s", candidates: ["t2_w_as", "t2_sw"] };
    }
    if (p.z < spec.upperArchNorthZ) return { zone: "t2_e_n", candidates: ["t2_ne", "t2_e_an"] };
    if (p.z < spec.upperArchSouthZ) return { zone: "t2_e_m", candidates: ["t2_e_an", "t2_e_mid", "t2_e_as"] };
    return { zone: "t2_e_s", candidates: ["t2_e_as", "t2_se"] };
  }

  // Tầng 1 zones
  if (p.z < -halfD) {
    const zone = p.x < 0 ? "store_w" : "store_e";
    return {zone, candidates: [zone]};
  }
  if (p.x >= jail.corridorXEnd - 1.6 && p.x <= -halfW + 1.6 && Math.abs(p.z - jail.corridorZ) < 1.6) {
    return { zone: "jail_corridor", candidates: ["jail_vest", "w1_corr"] };
  }
  if (p.x < -halfW + 0.05) {
    return p.x < jail.barsX
      ? { zone: "jail_cell", candidates: ["jail_cell"] }
      : { zone: "jail_vest", candidates: ["jail_vest"] };
  }
  if (p.x > halfW - 0.05) {
    if (p.z < 2.0) return { zone: "wc", candidates: ["wc_hall", "wc_n", "wc_s", "e1_wc"] };
    if (p.x >= spec.kitchen.minX - 0.2) return { zone: "kitchen", candidates: ["kitchen_in", "kitchen_n", "kitchen_s", "kitchen_door"] };
    return p.z <= spec.dining.z
      ? { zone: "dining_n", candidates: ["dining_n", "dining_entry", "kitchen_door"] }
      : { zone: "dining_s", candidates: ["dining_s", "dining_entry", "kitchen_door"] };
  }
  if (p.x < -wingX) {
    return p.z < -0.8
      ? { zone: "w1_n", candidates: ["w1_n", "w1_arch"] }
      : { zone: "w1_s", candidates: ["w1_s", "w1_arch", "w1_corr"] };
  }
  if (p.x > wingX) {
    return p.z < -0.8
      ? { zone: "e1_n", candidates: ["e1_n", "e1_arch", "e1_wc"] }
      : { zone: "e1_s", candidates: ["e1_s", "e1_arch", "e1_dining"] };
  }
  // Tầng 1 Central Hall — split cleanly around staircases & pedestals
  if (p.z < stair.zTop) {
    return { zone: "c_n", candidates: ["c_nw_door", "c_n_w", "c_n_mid", "c_n_e", "c_ne_door"] };
  }
  if (p.z <= stair.zBottom + 2.6) {
    return { zone: "c_mid", candidates: ["c_mid", "c_w_stair", "c_e_stair", "c_n_mid"] };
  }
  return { zone: "c_s", candidates: ["c_s", "c_sw_door", "c_se_door", "c_mid"] };
}

/** Gently steer around a T1/T2 pedestal if the direct segment inside the same zone clips it. */
function dodgePedestals(from: Point3, dest: Point3, spec: MuseumSpec): Point3 {
  const up = from.y >= FLOOR2_THRESHOLD;
  const pedestals: readonly [number, number, number][] = up
    ? [[0, spec.halfD - spec.southBridgeD / 2, 1.55]]
    : [
        [-spec.pedX, spec.pedZ, 1.65],
        [spec.pedX, spec.pedZ, 1.65],
        [0, spec.catPedZ, 1.6],
      ];
  const dx = dest.x - from.x;
  const dz = dest.z - from.z;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 0.04) return dest;

  for (const [px, pz, rad] of pedestals) {
    const t = Math.max(0, Math.min(1, ((px - from.x) * dx + (pz - from.z) * dz) / lenSq));
    const cx = from.x + dx * t;
    const cz = from.z + dz * t;
    const ox = cx - px;
    const oz = cz - pz;
    const d = Math.hypot(ox, oz);
    if (d < rad && t > 0.05 && t < 0.95) {
      const len = Math.sqrt(lenSq);
      // Perpendicular tangent on the side closer to `from` or away from center
      const nx = -dz / len;
      const nz = dx / len;
      const side = ox * nx + oz * nz >= 0 ? 1 : -1;
      return {
        x: px + nx * side * (rad + 0.55),
        y: dest.y,
        z: pz + nz * side * (rad + 0.55),
      };
    }
  }
  return dest;
}

/** Return the closest unobstructed nav node to `p` in its own physical zone (used by anti-stuck recovery). */
export function nearestMuseumNavPoint(p: Point3, spec: MuseumSpec): Point3 {
  const graph = museumNavGraph(spec);
  const z = classifyZone(p, spec);
  let best = graph.nodes[graph.indexById.get(z.candidates[0]) ?? 0].p;
  let bestD = Infinity;
  for (const id of z.candidates) {
    const idx = graph.indexById.get(id);
    if (idx === undefined) continue;
    const pt = graph.nodes[idx].p;
    const d = dist3(p, pt);
    if (d < bestD) {
      bestD = d;
      best = pt;
    }
  }
  return best;
}

const VISITOR_EXCLUDED = new Set(["store_w", "store_e", "jail_vest", "jail_cell", "w1_corr"]);

/** Closest unobstructed visitor-safe nav node index in `p`'s physical room/zone. */
export function closestVisitorNavNode(p: Point3, spec: MuseumSpec): number {
  const graph = museumNavGraph(spec);
  const z = classifyZone(p, spec);
  let bestIdx = -1;
  let bestD = Infinity;
  for (const id of z.candidates) {
    if (VISITOR_EXCLUDED.has(id)) continue;
    const idx = graph.indexById.get(id);
    if (idx === undefined) continue;
    const d = dist3(p, graph.nodes[idx].p);
    if (d < bestD) {
      bestD = d;
      bestIdx = idx;
    }
  }
  if (bestIdx >= 0) return bestIdx;
  for (let i = 0; i < graph.nodes.length; i++) {
    if (VISITOR_EXCLUDED.has(graph.nodes[i].id)) continue;
    const d = dist3(p, graph.nodes[i].p);
    if (d < bestD) {
      bestD = d;
      bestIdx = i;
    }
  }
  return Math.max(0, bestIdx);
}

/**
 * Shortest forward node path `[next, ..., toIdx]` over the 2-floor museum nav graph
 * that NEVER immediately backtracks along `fromIdx -> prevIdx` (eliminating abrupt 180° U-turns!).
 */
export function museumForwardPath(
  fromIdx: number,
  toIdx: number,
  prevIdx: number,
  spec: MuseumSpec,
  forbidJail = true,
): number[] {
  if (fromIdx === toIdx) return [];
  const graph = museumNavGraph(spec);
  const n = graph.nodes.length;
  const dist = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const visited = new Uint8Array(n);

  const fromNode = graph.nodes[fromIdx];
  const canAvoidBacktrack = fromNode.neighbors.some(
    (nb) => nb !== prevIdx && (!forbidJail || !VISITOR_EXCLUDED.has(graph.nodes[nb].id)),
  );

  // Incoming forward unit direction (prevIdx -> fromIdx) so we gently prefer straight/smooth continuations
  let inDx = 0;
  let inDz = 0;
  if (prevIdx >= 0 && prevIdx < n && prevIdx !== fromIdx) {
    const pPrev = graph.nodes[prevIdx].p;
    const rawX = fromNode.p.x - pPrev.x;
    const rawZ = fromNode.p.z - pPrev.z;
    const len = Math.hypot(rawX, rawZ);
    if (len > 0.1) {
      inDx = rawX / len;
      inDz = rawZ / len;
    }
  }

  dist[fromIdx] = 0;
  for (let step = 0; step < n; step++) {
    let u = -1;
    let best = Infinity;
    for (let i = 0; i < n; i++) {
      if (!visited[i] && dist[i] < best) {
        best = dist[i];
        u = i;
      }
    }
    if (u < 0 || u === toIdx) break;
    visited[u] = 1;
    const uNode = graph.nodes[u];
    for (const v of uNode.neighbors) {
      if (visited[v]) continue;
      if (forbidJail && VISITOR_EXCLUDED.has(graph.nodes[v].id)) continue;
      // Hard rule on the first step: NEVER reverse straight back onto `prevIdx`!
      if (u === fromIdx && canAvoidBacktrack && v === prevIdx) continue;
      let cost = dist3(uNode.p, graph.nodes[v].p);
      // Slight smoothness bonus on the first leg for continuing forward rather than sharp hairpin turns
      if (u === fromIdx && (inDx !== 0 || inDz !== 0)) {
        const vx = graph.nodes[v].p.x - uNode.p.x;
        const vz = graph.nodes[v].p.z - uNode.p.z;
        const vLen = Math.hypot(vx, vz);
        if (vLen > 0.1) {
          const dot = (vx * inDx + vz * inDz) / vLen;
          if (dot < -0.25) cost += 6.0;
        }
      }
      const alt = best + cost;
      if (alt < dist[v]) {
        dist[v] = alt;
        prev[v] = u;
      }
    }
  }

  if (!Number.isFinite(dist[toIdx])) return [];
  const path: number[] = [];
  for (let cur = toIdx; cur >= 0 && cur !== fromIdx; cur = prev[cur]) {
    path.push(cur);
  }
  path.reverse();
  return path;
}

/**
 * Extend a Visitor NPC's continuous grand-tour route across distant rooms & BOTH floors
 * so NPCs roam endlessly around the entire museum without ever reversing or looping in one corner!
 */
export function extendVisitorRoute(
  fromIdx: number,
  prevIdx: number,
  spec: MuseumSpec,
  random: () => number,
  preferredTargetIdx?: number,
): number[] {
  const graph = museumNavGraph(spec);
  if (preferredTargetIdx !== undefined && preferredTargetIdx >= 0 && preferredTargetIdx < graph.nodes.length) {
    const direct = museumForwardPath(fromIdx, preferredTargetIdx, prevIdx, spec, true);
    if (direct.length > 0) return direct;
  }

  const fromNode = graph.nodes[fromIdx];
  const onFloor2 = fromNode.p.y >= FLOOR2_THRESHOLD;
  // ~45% chance to travel to the OTHER floor, otherwise pick a far room across the museum!
  const wantOtherFloor = random() < 0.45;
  const minDist = spec.hallW * 0.44;

  const farCandidates: number[] = [];
  const fallbackCandidates: number[] = [];
  for (let i = 0; i < graph.nodes.length; i++) {
    if (i === fromIdx || i === prevIdx) continue;
    const node = graph.nodes[i];
    if (VISITOR_EXCLUDED.has(node.id)) continue;
    const nodeOnF2 = node.p.y >= FLOOR2_THRESHOLD;
    const d = dist3(fromNode.p, node.p);
    if (d >= minDist && (wantOtherFloor ? nodeOnF2 !== onFloor2 : true)) {
      farCandidates.push(i);
    } else if (d >= 8.0) {
      fallbackCandidates.push(i);
    }
  }

  const pool = farCandidates.length > 0 ? farCandidates : fallbackCandidates;
  if (pool.length > 0) {
    const target = pool[Math.floor(random() * pool.length)];
    const path = museumForwardPath(fromIdx, target, prevIdx, spec, true);
    if (path.length > 0) return path;
  }

  // Last-resort forward neighbor step
  const next = fromNode.neighbors.find((nb) => nb !== prevIdx && !VISITOR_EXCLUDED.has(graph.nodes[nb].id));
  return next !== undefined ? [next] : [];
}

/**
 * Compute the next unobstructed 3D waypoint from `from` toward `dest` using shortest-path
 * Dijkstra over the exact 2-floor museum nav graph — guarantees NPCs & AI Police NEVER walk
 * into balcony balustrades, archway jambs, wing partitions, or staircase handrails!
 */
export function nextMuseumWaypoint(from: Point3, dest: Point3, spec: MuseumSpec): Point3 {
  const fromZone = classifyZone(from, spec);
  const destZone = classifyZone(dest, spec);

  // If already in the exact same room/zone (and not mid-staircase), walk directly with pedestal dodge!
  if (fromZone.zone === destZone.zone && fromZone.zone !== "stair_w" && fromZone.zone !== "stair_e") {
    return dodgePedestals(from, dest, spec);
  }

  const graph = museumNavGraph(spec);
  const n = graph.nodes.length;
  const dist = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const visited = new Uint8Array(n);

  // Seed Dijkstra with `from`'s own-zone entry nodes weighted by exact distance from `from`
  for (const cid of fromZone.candidates) {
    const idx = graph.indexById.get(cid);
    if (idx === undefined) continue;
    const d = dist3(from, graph.nodes[idx].p);
    if (d < dist[idx]) dist[idx] = d;
  }

  for (let step = 0; step < n; step++) {
    let u = -1;
    let best = Infinity;
    for (let i = 0; i < n; i++) {
      if (!visited[i] && dist[i] < best) {
        best = dist[i];
        u = i;
      }
    }
    if (u < 0) break;
    visited[u] = 1;
    const uNode = graph.nodes[u];
    for (const v of uNode.neighbors) {
      if (visited[v]) continue;
      const alt = best + dist3(uNode.p, graph.nodes[v].p);
      if (alt < dist[v]) {
        dist[v] = alt;
        prev[v] = u;
      }
    }
  }

  // Pick the destination-zone exit node with lowest total distance (path + final leg to `dest`)
  let goalIdx = -1;
  let bestTotal = Infinity;
  for (const cid of destZone.candidates) {
    const idx = graph.indexById.get(cid);
    if (idx === undefined || !Number.isFinite(dist[idx])) continue;
    const total = dist[idx] + dist3(graph.nodes[idx].p, dest);
    if (total < bestTotal) {
      bestTotal = total;
      goalIdx = idx;
    }
  }
  if (goalIdx < 0) return dest;

  // Reconstruct node path [startIdx, ..., goalIdx]
  const path: number[] = [];
  for (let cur = goalIdx; cur >= 0; cur = prev[cur]) {
    path.push(cur);
  }
  path.reverse();

  // Advance past the first node once we're already close to it (or already moving between path[0] and path[1])
  for (let i = 0; i < path.length; i++) {
    const wp = graph.nodes[path[i]].p;
    const d = Math.hypot(from.x - wp.x, from.z - wp.z);
    const sameY = Math.abs(from.y - wp.y) < 1.5;
    if (i === 0 && path.length > 1) {
      const nextWp = graph.nodes[path[1]].p;
      // If we are mid-staircase between path[0] and path[1], go straight to path[1]
      const onSameSegment =
        dist3(from, nextWp) < dist3(wp, nextWp) &&
        Math.abs(wp.y - nextWp.y) > 2.0 &&
        Math.abs(from.x - wp.x) < 1.4;
      if (onSameSegment) continue;
    }
    if (d > 1.15 || !sameY) {
      return i === 0 ? dodgePedestals(from, wp, spec) : wp;
    }
  }
  return dodgePedestals(from, dest, spec);
}
