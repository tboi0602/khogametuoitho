import type { Fitting } from "../maps/school/fittings";
import { point } from "../maps/school/plan";
import type { Position } from "../maps/school/walk";
import type { Campus } from "./movement";

export type SchoolSeat = {
  /** World [x, floorY, z] seat cushion center where hips settle. */
  at: [number, number, number];
  /** World Y height of the top of the seat cushion so thighs rest flush on the surface. */
  seatTop: number;
  /** Seated facing yaw (`+sin(yaw), +cos(yaw)` is forward where legs hang). */
  yaw: number;
  label: string;
  /** World point slightly above seat cushion where the floating [Q] prompt anchors. */
  anchor: [number, number, number];
  /**
   * Ordered world `[x, z]` waypoints the ragdoll walks through BEFORE sitting down.
   * When pressing `Q` behind a backed bench/chair, routes cleanly around the nearer open end
   * to the open front/side entry spot — never trying to sit through the backrest!
   */
  waypoints: [number, number][];
  /** Guaranteed unobstructed world `[x, floorY, z]` spot to step out to when standing up. */
  exit: [number, number, number];
};

const SEAT_KINDS = new Set<Fitting["kind"]>(["bench", "readingBench", "chair", "seat"]);
const PASSABLE_KINDS = new Set<Fitting["kind"]>(["garden", "meadow", "flowers", "sprinkler", "flagBed", "stools"]);

function isSpotClear(
  props: readonly Fitting[],
  space: Campus | undefined,
  x: number,
  z: number,
  y: number,
  ignore?: Fitting,
  radius = 0.21,
) {
  if (space) {
    const floor = space.floorAt(x, z, y);
    if (floor === null || Math.abs(floor - y) > 0.42) return false;
  }
  for (const other of props) {
    if (other === ignore || PASSABLE_KINDS.has(other.kind)) continue;
    if (Math.abs(other.y - y) > 0.75) continue;
    const swap = other.turn % 2;
    const hw = (swap ? other.d : other.w) * 0.5 + radius;
    const hd = (swap ? other.w : other.d) * 0.5 + radius;
    if (Math.abs(x - other.x) < hw && Math.abs(z - other.z) < hd) return false;
  }
  return true;
}

function pushUnique(list: [number, number][], x: number, z: number, minGap = 0.34) {
  const prev = list[list.length - 1];
  if (prev && Math.hypot(prev[0] - x, prev[1] - z) < minGap) return;
  list.push([x, z]);
}

/**
 * Finds the nearest reachable campus bench or chair, computing:
 * - an unobstructed front/side entry & stand-up exit point (even for tight table-paired benches/chairs),
 * - automatic walk-around waypoints when approached from behind the backrest so the player
 *   physically walks around to the front before sitting instead of jamming into the backrest.
 */
export function findNearestSeat(
  props: readonly Fitting[],
  p: Position,
  maxDist = 2.25,
  space?: Campus,
): SchoolSeat | null {
  let best: SchoolSeat | null = null;
  let bestDist = maxDist;

  for (const item of props) {
    if (!SEAT_KINDS.has(item.kind)) continue;
    if (Math.abs(item.y - p.y) > 0.75) continue;

    const span = Math.max(item.w, item.d) * 0.5 + maxDist;
    if (Math.abs(item.x - p.x) > span || Math.abs(item.z - p.z) > span) continue;

    // Transform player into seat's local frame (local X along width, local +Z faces outward from backrest)
    const invTurn = ((4 - item.turn) % 4) as 0 | 1 | 2 | 3;
    const local = point({ x: 0, z: 0, turn: invTurn }, p.x - item.x, p.z - item.z);

    const halfLen = item.w > 1.1 ? Math.max(0, item.w * 0.5 - 0.36) : 0;
    let along = Math.max(-halfLen, Math.min(halfLen, local.x));
    const initialSpot = point(item, along, 0);
    const dist = Math.hypot(initialSpot.x - p.x, initialSpot.z - p.z);
    if (dist > bestDist) continue;

    // Never offer a seat through a solid classroom wall or closed door!
    if (
      space &&
      !space.clearSight(
        { x: p.x, y: p.y + 1.15, z: p.z },
        { x: initialSpot.x, y: item.y + 1.15, z: initialSpot.z },
      )
    ) {
      continue;
    }

    const seatTop = item.y + (item.kind === "chair" ? 0.46 : item.kind === "seat" ? item.h : 0.5);
    const preferredSide = local.x >= 0 ? 1 : -1;
    let yaw = (item.turn * Math.PI) / 2;
    let entryLocalX = along;
    let entryLocalZ = 0.56;
    let entryPt: { x: number; z: number } | null = null;
    const waypoints: [number, number][] = [];

    if (item.kind === "seat") {
      // Backless canteen bench: check both sides so we always enter/exit from the open outer side
      // and sit facing the dining table when one side has a table!
      const plus = point(item, along, 0.56);
      const minus = point(item, along, -0.56);
      const plusClear = isSpotClear(props, space, plus.x, plus.z, item.y, item, 0.2);
      const minusClear = isSpotClear(props, space, minus.x, minus.z, item.y, item, 0.2);
      if (!plusClear && !minusClear) continue;

      if (plusClear && !minusClear) {
        entryPt = plus;
        entryLocalZ = 0.56;
        yaw = (item.turn * Math.PI) / 2 + Math.PI; // face table on -Z
      } else if (minusClear && !plusClear) {
        entryPt = minus;
        entryLocalZ = -0.56;
        yaw = (item.turn * Math.PI) / 2; // face table on +Z
      } else {
        const side = local.z < 0 ? -1 : 1;
        entryPt = side > 0 ? plus : minus;
        entryLocalZ = side * 0.56;
        if (side < 0) yaw += Math.PI;
      }

      // If standing on the blocked/opposite side of the backless bench, walk around an end first
      if (local.z * Math.sign(entryLocalZ) < -0.05) {
        for (const side of [preferredSide, -preferredSide]) {
          const endX = side * (item.w * 0.5 + 0.52);
          const corner = point(item, endX, entryLocalZ);
          if (isSpotClear(props, space, corner.x, corner.z, item.y, item, 0.16)) {
            if (Math.abs(local.x) < item.w * 0.5 + 0.25) {
              const back = point(item, endX, -entryLocalZ * 0.75);
              if (isSpotClear(props, space, back.x, back.z, item.y, item, 0.16)) pushUnique(waypoints, back.x, back.z);
            }
            pushUnique(waypoints, corner.x, corner.z);
            break;
          }
        }
      }
      if (waypoints.length > 0 || Math.hypot(entryPt.x - p.x, entryPt.z - p.z) > 0.44) {
        pushUnique(waypoints, entryPt.x, entryPt.z);
      }
    } else {
      // Backed seat (`bench`, `readingBench`, `chair`): front is ALWAYS local +Z!
      // 1. Prefer standing cleanly in front of the seat (works for courtyard, corridor, guardhouse, front/shelter stone sets)
      for (const frontDist of [0.58, 0.52]) {
        const cand = point(item, along, frontDist);
        if (isSpotClear(props, space, cand.x, cand.z, item.y, item, 0.19)) {
          entryPt = cand;
          entryLocalX = along;
          entryLocalZ = frontDist;
          break;
        }
      }

      // 2. Tight table-paired seat (e.g. `readingBench` beside `readingTable`, or `chair` tucked under a desk/table):
      //    pick an open side / end-of-bench entry — and if approaching from behind the backrest,
      //    verify that the SAME side has a clear wrap-around path (e.g. skipping a palm tree at one end)!
      if (!entryPt) {
        const sideOffset = item.w * 0.5 + 0.5;
        const sideZOptions = item.w > 1.0 ? [0.3, 0.08, -0.22] : [0.14, -0.14];
        const needWrapBack = local.z < -0.1 && Math.abs(local.x) < item.w * 0.5 + 0.28;
        outer: for (const side of [preferredSide, -preferredSide]) {
          if (needWrapBack) {
            const wrapX = side * (item.w * 0.5 + 0.54);
            const backChk = point(item, wrapX, Math.min(-0.46, local.z));
            if (!isSpotClear(props, space, backChk.x, backChk.z, item.y, item, 0.2)) continue;
          }
          for (const sz of sideZOptions) {
            const cand = point(item, side * sideOffset, sz);
            if (isSpotClear(props, space, cand.x, cand.z, item.y, item, 0.18)) {
              entryPt = cand;
              entryLocalX = side * sideOffset;
              entryLocalZ = sz;
              // On long tight benches (Thư viện xanh), sit cleanly near the entered end so glide is short & natural!
              if (item.w > 1.0) {
                along = side * Math.max(halfLen * 0.5, Math.min(halfLen, Math.abs(along)));
              }
              break outer;
            }
          }
        }
      }

      // 3. Middle chair flanked on both sides by adjacent chairs + table in front (e.g. middle chair in Principal's office)
      if (!entryPt && item.w <= 0.7) {
        const behind = point(item, 0, -(item.d * 0.5 + 0.52));
        if (isSpotClear(props, space, behind.x, behind.z, item.y, item, 0.18)) {
          entryPt = behind;
          entryLocalX = 0;
          entryLocalZ = -(item.d * 0.5 + 0.52);
        }
      }

      if (!entryPt) continue;

      // If the player is BEHIND the backrest (`local.z < 0.08`) and entry is in FRONT/SIDE (`entryLocalZ > -0.05`),
      // route physically AROUND the nearer unobstructed end so they NEVER try to sit through the backrest!
      const behindBackrest = local.z < 0.08 && entryLocalZ > -0.05;
      if (behindBackrest) {
        const needBackTurn = Math.abs(local.x) < item.w * 0.5 + 0.28 && local.z < -0.1;
        let routed = false;
        const sideOrder =
          entryLocalX > item.w * 0.5
            ? [1, -1]
            : entryLocalX < -item.w * 0.5
              ? [-1, 1]
              : [preferredSide, -preferredSide];
        for (const side of sideOrder) {
          const endX = side * (item.w * 0.5 + 0.54);
          const frontZ = Math.abs(entryLocalX) > item.w * 0.5 ? entryLocalZ : Math.max(0.46, entryLocalZ);
          const cornerFront = point(item, endX, frontZ);
          if (!isSpotClear(props, space, cornerFront.x, cornerFront.z, item.y, item, 0.16)) continue;
          if (needBackTurn) {
            const cornerBack = point(item, endX, Math.min(-0.46, local.z));
            if (!isSpotClear(props, space, cornerBack.x, cornerBack.z, item.y, item, 0.15)) continue;
            pushUnique(waypoints, cornerBack.x, cornerBack.z);
          }
          pushUnique(waypoints, cornerFront.x, cornerFront.z);
          pushUnique(waypoints, entryPt.x, entryPt.z);
          routed = true;
          break;
        }
        // If no walkable wrap-around path exists (e.g. wedged corner), do not allow sitting from behind the backrest!
        if (!routed) continue;
      } else if (Math.hypot(entryPt.x - p.x, entryPt.z - p.z) > 0.44) {
        pushUnique(waypoints, entryPt.x, entryPt.z);
      }
    }

    const worldSpot = point(item, along, 0);
    bestDist = dist;
    best = {
      at: [worldSpot.x, item.y, worldSpot.z],
      seatTop,
      yaw,
      label: item.kind === "chair" ? "Ngồi ghế" : "Ngồi ghế đá",
      anchor: [worldSpot.x, item.y + 0.88, worldSpot.z],
      waypoints,
      exit: [entryPt.x, item.y, entryPt.z],
    };
  }

  return best;
}
