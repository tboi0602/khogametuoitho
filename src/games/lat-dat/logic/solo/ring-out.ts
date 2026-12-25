import type { Fighter } from "./round";

export function ringOut(f: Fighter, killY: number, now: number, dt: number) {
  const pelvis = f.doll.part("pelvis");
  const v = pelvis.linvel();
  const h = f.health;
  h.steady = f.pilot.grounded && Math.hypot(v.x, v.y, v.z) < 3 ? h.steady + dt : 0;
  if (h.steady > 0.55 || now - h.pushedAt > 3) h.lastPush = "";
  return pelvis.translation().y < killY;
}
