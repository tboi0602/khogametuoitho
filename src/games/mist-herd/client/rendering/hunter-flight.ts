import * as T from "three";
import {
  clearPath,
  inside,
  obstacles,
  border,
  limit,
  type Point,
} from "../../logic/forest";
import { duration, warningEnd, morphEnd } from "../../logic/transformation";
import { elevation } from "../../logic/water";
import type { View } from "../../logic/rules";

const ease = T.MathUtils.smoothstep;
const mix = T.MathUtils.lerp;

// Sample only once per event. Prefer the approach side, then rotate around
// the subject until the whole silhouette fits between nearby objects.
export function vantage(v: View, spot: Point, aspect: number) {
  const h = v.actors[v.me];
  const bearing = Math.atan2(h.x - spot.x, h.z - spot.z);
  const blockers = [...obstacles[v.map], ...border];
  const radius = Math.min(6.2, Math.max(4.35, 2.65 / aspect));
  let best = -Infinity;
  const end = new T.Vector3();
  for (let i = 0; i < 32; i++) {
    const angle =
      bearing + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 16;
    const dx = Math.sin(angle),
      dz = Math.cos(angle);
    const pos = { x: spot.x + dx * radius, z: spot.z + dz * radius };
    if (
      inside(pos, 0.65) ||
      Math.max(Math.abs(pos.x), Math.abs(pos.z)) > limit + 0.5
    )
      continue;
    let score = clearPath(spot, pos, false, v.map) ? 0 : -100;
    const gap = (p: Point, r: number) => {
      const x = p.x - spot.x,
        z = p.z - spot.z;
      const along = T.MathUtils.clamp(x * dx + z * dz, 0, radius);
      return Math.hypot(x - dx * along, z - dz * along) - r;
    };
    for (const b of blockers) {
      if (
        Math.abs(b.x - spot.x) > radius + b.radius + 1 ||
        Math.abs(b.z - spot.z) > radius + b.radius + 1
      )
        continue;
      const space = gap(b, b.radius + 0.28);
      score -= Math.max(0, 0.4 - space) * 10;
    }
    for (const a of v.actors) {
      if (
        !a.alive ||
        a === h ||
        (Math.abs(a.x - spot.x) < 0.01 && Math.abs(a.z - spot.z) < 0.01)
      )
        continue;
      if (gap(a, 0.78) < 0) score -= 4;
    }
    score -= i * 0.12;
    if (score > best) {
      best = score;
      end.set(pos.x, Math.max(1.72, elevation(spot, v.map) + 2.14), pos.z);
    }
    if (score === 0) break;
  }
  return end;
}

export function hunterFlight() {
  const home = new T.Vector3(),
    end = new T.Vector3(),
    start = new T.Quaternion();
  const aim = new T.PerspectiveCamera();
  let stamp = -1,
    lift = 0;
  function fly(camera: T.PerspectiveCamera, v: View, age: number) {
    const event = v.change;
    if (!event?.spot) return 65;
    const spot = event.spot;
    if (stamp !== event.tick) {
      stamp = event.tick;
      home.copy(camera.position);
      start.copy(camera.quaternion);
      end.copy(vantage(v, spot, camera.aspect));
      const fromHouse = inside(home, 0.36);
      aim.position.copy(end);
      aim.lookAt(spot.x, end.y, spot.z);
      const length = home.distanceTo(end);
      const obstructed = fromHouse || !clearPath(home, end, false, v.map);
      lift = obstructed ? 10.5 : Math.min(9, 0.22 * length);
    }
    const u = ease(age, 0, warningEnd) * (1 - ease(age, morphEnd, duration));
    // Slow horizontal motion near each endpoint so the camera clears the roof
    // and canopy before travelling the long part of a blocked path.
    const path = lift > 9 ? ease(u, 0, 1) : u;
    camera.position.lerpVectors(home, end, path);
    const height = lift * 4 * u * (1 - u);
    camera.position.y += height;
    const morph = ease(age, warningEnd, morphEnd);
    const focus = elevation(spot, v.map) + mix(1.34, 1.82, morph);
    const range = Math.hypot(end.x - spot.x, end.z - spot.z);
    // Keep the horizon stable even when the destination is behind the hunter.
    camera.quaternion.copy(start).slerp(aim.quaternion, u);
    camera.rotateX(
      u * Math.atan2(focus - end.y, range) -
        Math.atan2(height, 4.5 + home.distanceTo(end) * (1 - path)) * 0.62,
    );
    return (
      mix(
        65,
        Math.max(
          57,
          (2 *
            Math.atan(1.48 / (Math.max(0.25, camera.aspect) * range)) *
            180) /
            Math.PI,
        ),
        u,
      ) +
      6 * Math.sin(Math.PI * u)
    );
  }
  return fly;
}
