import { turfHeight } from "./turf";
import { blockedByPanel, pickPanel, panelRay, type Panel } from "./panels";
import { cupboardBody, schoolOpenings } from "./openings";
import { bicycleRow, bicycleSpots, rackPosts, type Fitting } from "./fittings";
import { prepareRoofs, pushOutOfRoofs, roofRayDistance } from "./roofs";
import {
  backWall,
  facade,
  gate,
  left,
  rear,
  flagBase,
  guardhouse,
  lawns,
  canteen,
  gardenCenter,
  shelter,
  volleyball,
  parkingBays,
  point,
  roomsOf,
  services,
  wings,
} from "./plan";
import type { Solid } from "./structures";
import { boysSide, restrooms, students } from "./washrooms";

export type Position = { x: number; y: number; z: number };
const radius = 0.23;
function stepAt(x: number, z: number) {
  return Math.abs(x - flagBase.x) < flagBase.w / 2 + 0.5 && Math.abs(z - flagBase.z) < flagBase.d / 2 + 0.5
    ? flagBase.rise + 0.005
    : 0.195;
}
const height = 1.72;
const cell = 4;
const classrooms = wings.flatMap((wing) => roomsOf(wing).map((room) => ({ ...room, title: wing.title })));

export function location(p: Position) {
  for (const room of classrooms) {
    const local = point({ turn: ((4 - room.turn) % 4) as 0 | 1 | 2 | 3, x: 0, z: 0 }, p.x - room.x, p.z - room.z);
    if (
      Math.abs(room.y - p.y) < 0.35 &&
      Math.abs(local.x) < room.width / 2 &&
      local.z > backWall(room) &&
      local.z < facade
    )
      return room.title === room.name ? room.name : room.title + "  /  " + room.name;
  }
  for (const s of services) {
    if (Math.abs(p.x - s.x) < s.depth / 2 + 1 && Math.abs(p.z - s.z) < s.width / 2 + 1) return s.title;
  }
  for (const s of restrooms) {
    const local = point({ turn: s.turn === 1 ? 3 : 2, x: 0, z: 0 }, p.x - s.x, p.z - s.z);
    if (Math.abs(local.x) < s.width / 2 && Math.abs(local.z) < s.depth / 2)
      return s.title + "  /  " + (Math.sign(local.x) === boysSide ? "Nam" : "Nữ");
    if (
      Math.abs(local.x) < s.width / 2 + 1 &&
      local.z > s.depth / 2 - 0.1 &&
      local.z < s.depth / 2 + (s.staff ? 3 : 6.5)
    )
      return s.title;
  }
  if (Math.abs(p.z - flagBase.z) < flagBase.d / 2 && Math.abs(p.x - flagBase.x) < flagBase.w / 2) return "Bệ chào cờ";
  if (Math.abs(p.x - gardenCenter.x) < 23.5 && Math.abs(p.z - gardenCenter.z) < 4.2)
    return "Sau thư viện  /  Vườn rau và thuốc";
  if (Math.abs(p.x - shelter.x) < 4.8 && Math.abs(p.z - shelter.z) < 3.6) return "Mái che cạnh phòng Âm nhạc";
  if (
    parkingBays.some(
      (bay) => Math.abs(p.x - bay.x) <= (bay.turn ? 4 : 7) && Math.abs(p.z - bay.z) <= (bay.turn ? 7 : 4),
    )
  )
    return "Nhà xe";
  if (p.x < students.x - students.width / 2 && p.z > canteen.z + canteen.width / 2) return "Vườn chuối";
  if (p.x > gate.x - 3 && p.z > gate.z + gate.shared && p.z < gate.z + gate.post) return "Cổng học sinh";
  if (p.x > guardhouse.x - 6 && Math.abs(p.z - guardhouse.z) < 3) return guardhouse.title;
  if (p.x < left.x - 6.45 && p.z < 25) return p.z < volleyball.z + 10.5 ? "Sân bóng chuyền" : "Sân thể dục";
  if (p.z > 37) return "Sau hè tòa chính";
  if (p.z > 25 || (p.z > 22 && Math.abs(p.x) < 6)) return p.y > 4 ? "Dãy chính  /  Lầu 1" : "Dãy chính";
  if (p.z < rear.z + 10 && p.x > rear.x - rear.span / 2 - 1) return p.x >= 9.5 ? "Thư viện" : "Dãy cuối";
  if (p.x < left.x + 7.8) return "Dãy trái";
  if (p.x > 22 && Math.abs(p.z - gate.z) < 7) return "Cổng trường";
  for (const a of lawns) if (Math.abs(p.x - a.x) <= a.w / 2 && Math.abs(p.z - a.z) <= a.d / 2) return "Bãi cỏ";
  return p.z < -38 ? "Vườn trường" : "Sân chào cờ";
}

type Barrier = Omit<Solid, "finish"> & { finish?: Solid["finish"] };
function rayDistance(b: Barrier, origin: Position, dir: Position, distance: number, padding = 0) {
  let tMin = -Infinity,
    tMax = distance - 0.004;
  for (const axis of ["x", "z", "y"] as const) {
    const start = axis === "y" ? b.bottom : b[axis] - (axis === "x" ? b.w : b.d) / 2;
    const end = axis === "y" ? b.top : start + (axis === "x" ? b.w : b.d);
    const d = dir[axis],
      v = origin[axis];
    if (Math.abs(d) < 1e-6) {
      if (v < start - padding || v > end + padding) return distance;
    } else {
      const a = (start - padding - v) / d,
        c = (end + padding - v) / d;
      tMin = Math.max(tMin, Math.min(a, c));
      tMax = Math.min(tMax, Math.max(a, c));
      if (tMin >= tMax) return distance;
    }
  }
  if (tMax <= 0) return distance;
  if (tMin >= 0) return tMin;
  // Origin starts inside the padded buffer: block if inside the solid core OR heading deeper into the wall.
  if (padding <= 0) return 0;
  const cx = Math.max(b.x - b.w / 2, Math.min(b.x + b.w / 2, origin.x));
  const cy = Math.max(b.bottom, Math.min(b.top, origin.y));
  const cz = Math.max(b.z - b.d / 2, Math.min(b.z + b.d / 2, origin.z));
  const dx = cx - origin.x,
    dy = cy - origin.y,
    dz = cz - origin.z;
  const insideCore = dx * dx + dy * dy + dz * dz < 1e-6;
  if (insideCore || dir.x * dx + dir.y * dy + dir.z * dz > 1e-4) return 0;
  return distance;
}
const index = (x: number, z: number) => Math.floor(x / cell) * 100 + Math.floor(z / cell);
export function walkSpace(parts: Solid[], props: Fitting[], panels = schoolOpenings(props)) {
  const roofs = prepareRoofs();
  const grid = new Map<number, Barrier[]>();
  function insert(b: Barrier) {
    for (let x = Math.floor((b.x - b.w / 2 - radius) / cell); x <= (b.x + b.w / 2 + radius) / cell; x++)
      for (let z = Math.floor((b.z - b.d / 2 - radius) / cell); z <= (b.z + b.d / 2 + radius) / cell; z++) {
        const key = x * 100 + z;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key)!.push(b);
      }
  }
  parts.forEach(insert);
  for (const p of props) {
    const swap = p.turn % 2;
    if (p.kind === "meadow" || p.kind === "garden") continue;
    if (p.kind === "cupboard") {
      for (const part of cupboardBody(p)) {
        const bottom = p.y + part.y - part.h / 2;
        insert({
          ...point(p, part.x, part.z),
          w: swap ? part.d : part.w,
          d: swap ? part.w : part.d,
          bottom,
          top: bottom + part.h,
        });
      }
      continue;
    }
    if (p.kind === "goal") {
      for (const side of [-1, 1]) insert({ ...point(p, side * 2, 0), w: 0.1, d: p.d, bottom: 0, top: p.h });
      insert({ ...point(p, 0, -0.76), w: p.w, d: 0.075, bottom: 0, top: p.h });
      continue;
    }
    if (p.kind === "bikeRack") {
      for (const x of rackPosts)
        for (const side of [-1, 1]) {
          insert({ ...point(p, x, side * 2.58), w: 0.1, d: 0.1, bottom: 0, top: 2.8 });
        }
      const row = bicycleRow(p);
      for (const x of bicycleSpots)
        insert({ ...point(row, x, 0), w: swap ? 1.82 : 0.5, d: swap ? 0.5 : 1.82, bottom: 0, top: 1.08 });
      continue;
    }
    insert({ ...p, w: swap ? p.d : p.w, d: swap ? p.w : p.d, bottom: p.y, top: p.y + p.h });
  }
  function floorAt(x: number, z: number, y: number) {
    if (blockedByPanel(panels, x, z, y, radius)) return null;
    let floor = 0;
    for (const a of lawns) {
      if (Math.abs(x - a.x) <= a.w / 2 && Math.abs(z - a.z) <= a.d / 2)
        floor = turfHeight((x - a.x) / a.w, (z - a.z) / a.d, a.rolling);
    }
    for (const b of grid.get(index(x, z)) ?? []) {
      if (b.bottom >= y + height || b.top <= floor) continue;
      const u = Math.max(0, Math.abs(x - b.x) - b.w / 2);
      const v = Math.max(0, Math.abs(z - b.z) - b.d / 2);
      if (u * u + v * v >= radius * radius) continue;
      if (b.top > y + stepAt(x, z)) return null;
      floor = b.top;
    }
    return floor;
  }
  function move(p: Position, dx: number, dz: number) {
    const count = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.09));
    for (let i = 0; i < count; i++) {
      for (const axis of ["x", "z"] as const) {
        const next = p[axis] + (axis === "x" ? dx : dz) / count;
        const floor = floorAt(axis === "x" ? next : p.x, axis === "z" ? next : p.z, p.y);
        if (floor === null || p.y - floor > stepAt(p.x, p.z)) continue;
        p[axis] = next;
        p.y = floor;
      }
    }
  }
  function solidDistance(eye: Position, dir: Position, distance: number, item?: Panel, padding = 0) {
    const endX = eye.x + dir.x * distance,
      endZ = eye.z + dir.z * distance;
    const pad = padding + 0.25;
    for (
      let x = Math.floor((Math.min(eye.x, endX) - pad) / cell);
      x <= Math.floor((Math.max(eye.x, endX) + pad) / cell);
      x++
    )
      for (
        let z = Math.floor((Math.min(eye.z, endZ) - pad) / cell);
        z <= Math.floor((Math.max(eye.z, endZ) + pad) / cell);
        z++
      )
        for (const b of grid.get(x * 100 + z) ?? []) {
          if (item?.style === "window" && b.finish === "pane") continue;
          distance = Math.min(distance, rayDistance(b, eye, dir, distance, padding));
        }
    return distance;
  }
  const visible = (eye: Position, dir: Position, distance: number, item?: Panel) =>
    solidDistance(eye, dir, distance, item) >= distance;
  function cameraDistance(eye: Position, dir: Position, distance: number) {
    const pad = 0.22;
    let limit = solidDistance(eye, dir, distance, undefined, pad);
    limit = roofRayDistance(roofs, eye, dir, limit, pad);
    const leaf = panelRay(panels, eye, dir, limit);
    if (leaf.hit) limit = Math.max(0, leaf.distance - 0.24);
    if (dir.y < 0) {
      limit = Math.min(limit, Math.max(0, (eye.y - 0.22) / -dir.y));
      for (let t = 0.16; t < limit; t += 0.16) {
        const x = eye.x + dir.x * t,
          z = eye.z + dir.z * t;
        for (const a of lawns) {
          const u = (x - a.x) / a.w,
            v = (z - a.z) / a.d;
          if (Math.abs(u) < 0.5 && Math.abs(v) < 0.5 && eye.y + t * dir.y < turfHeight(u, v, a.rolling) + 0.22)
            return Math.max(0, t - 0.22);
        }
      }
    }
    return limit;
  }
  /**
   * Ensures a camera position (or lifted orbit anchor) stays strictly outside every wall, ceiling,
   * pitched roof, and closed door/window panel so the near clip plane never X-rays through geometry.
   */
  function safeCameraPoint(anchor: Position, desired: Position, clearance = 0.17): Position {
    const out = { x: desired.x, y: desired.y, z: desired.z };
    const dx = out.x - anchor.x,
      dy = out.y - anchor.y,
      dz = out.z - anchor.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > 1e-4) {
      const dir = { x: dx / dist, y: dy / dist, z: dz / dist };
      const allowed = cameraDistance(anchor, dir, dist);
      if (allowed < dist) {
        out.x = anchor.x + dir.x * allowed;
        out.y = anchor.y + dir.y * allowed;
        out.z = anchor.z + dir.z * allowed;
      }
    }
    // Final minimum-penetration push-out in case anchor itself sits right beside a wall/ceiling trim.
    for (let pass = 0; pass < 2; pass++) {
      const seen = new Set<Barrier>();
      for (
        let gx = Math.floor((out.x - clearance - 0.25) / cell);
        gx <= Math.floor((out.x + clearance + 0.25) / cell);
        gx++
      )
        for (
          let gz = Math.floor((out.z - clearance - 0.25) / cell);
          gz <= Math.floor((out.z + clearance + 0.25) / cell);
          gz++
        )
          for (const b of grid.get(gx * 100 + gz) ?? []) {
            if (seen.has(b)) continue;
            seen.add(b);
            const minX = b.x - b.w / 2 - clearance,
              maxX = b.x + b.w / 2 + clearance;
            const minY = b.bottom - clearance,
              maxY = b.top + clearance;
            const minZ = b.z - b.d / 2 - clearance,
              maxZ = b.z + b.d / 2 + clearance;
            if (out.x <= minX || out.x >= maxX || out.y <= minY || out.y >= maxY || out.z <= minZ || out.z >= maxZ)
              continue;
            const ox = out.x - minX < maxX - out.x ? minX - out.x : maxX - out.x;
            const oy = out.y - minY < maxY - out.y ? minY - out.y : maxY - out.y;
            const oz = out.z - minZ < maxZ - out.z ? minZ - out.z : maxZ - out.z;
            if (Math.abs(ox) <= Math.abs(oy) && Math.abs(ox) <= Math.abs(oz)) out.x += ox;
            else if (Math.abs(oz) <= Math.abs(oy)) out.z += oz;
            else out.y += oy;
          }
      pushOutOfRoofs(roofs, out, clearance);
    }
    if (out.y < 0.2) out.y = 0.2;
    return out;
  }
  const cupboards = panels.filter((s) => s.cabinet);
  function hidingPlace(position: Position) {
    return cupboards.find(({ cabinet: p }) => {
      if (!p) return false;
      const dx = Math.abs(p.x - position.x),
        dz = Math.abs(p.z - position.z);
      return Math.abs(position.y - p.y) < 0.2 && dx < (p.turn % 2 ? p.d : p.w) / 2 && dz < (p.turn % 2 ? p.w : p.d) / 2;
    })?.cabinet;
  }
  function target(eye: Position, dir: Position, player: Position) {
    const inside = hidingPlace(player);
    if (inside) {
      // The latch stays within reach even when facing the back of a cramped cabinet.
      return cupboards.find((s) => s.cabinet === inside);
    }
    return pickPanel(panels, eye, dir, visible);
  }
  function clearSight(eye: Position, end: Position) {
    const x = end.x - eye.x,
      y = end.y - eye.y,
      z = end.z - eye.z;
    const distance = Math.hypot(x, y, z);
    if (distance < 0.001) return true;
    const dir = { x: x / distance, y: y / distance, z: z / distance };
    return visible(eye, dir, distance) && !panelRay(panels, eye, dir, distance).hit;
  }
  return { move, floorAt, panels, target, hidingPlace, clearSight, cameraDistance, safeCameraPoint };
}
