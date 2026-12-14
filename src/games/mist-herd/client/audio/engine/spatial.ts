import { inside, type Point } from "../../../logic/forest";
export type Listener = Point & { yaw: number; y?: number };
export type Source = Point & { y?: number };
export function spatial(
  ear: Listener,
  p: Source,
  radius: number,
  open: boolean,
) {
  const x = p.x - ear.x,
    z = p.z - ear.z,
    d = Math.hypot(x, z, (p.y ?? ear.y ?? 0) - (ear.y ?? 0));
  const through = inside(ear) !== inside(p);
  const t = Math.min(1, d / radius);
  return {
    pan: Math.max(
      -1,
      Math.min(
        1,
        (x * Math.cos(ear.yaw) + z * Math.sin(ear.yaw)) / Math.max(1, d),
      ),
    ),
    gain: (1 - t) ** 1.35 * (through ? (open ? 0.78 : 0.398) : 1),
    hz: Math.min(
      through ? (open ? 3800 : 700) : 18000,
      1300 + 15000 * (1 - t) ** 2,
    ),
  };
}
