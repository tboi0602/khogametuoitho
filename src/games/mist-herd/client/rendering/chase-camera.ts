import { clearPath, type Point } from "../../logic/forest";
import type { MapId } from "../../logic/maps";

// The visible part of a camera ray is a single interval. Only search when
// something blocks the full distance, then ease back out after clearing it.
export function chaseCamera(map: MapId) {
  let back: number | undefined;
  const end = { x: 0, z: 0 };
  return (p: Point, yaw: number, range: number, open: boolean, dt: number) => {
    const x = -Math.sin(yaw),
      z = Math.cos(yaw);
    function visible(d: number) {
      end.x = p.x + x * d;
      end.z = p.z + z * d;
      return clearPath(p, end, open, map);
    }
    let target = range;
    if (!visible(range)) {
      let lo = 0,
        hi = range;
      for (let i = 0; i < 10; i++) {
        const mid = (lo + hi) * 0.5;
        if (visible(mid)) lo = mid;
        else hi = mid;
      }
      target = Math.max(0, lo - 0.055);
    }
    back =
      back === undefined || target < back
        ? target
        : back + (target - back) * (1 - Math.exp(-dt * 9));
    return back;
  };
}
