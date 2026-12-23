import type { State } from "./rules";
import { icy } from "./landforms";
import { travel } from "./forest";
import { keepDeerOutsideCabin } from "./deer-cabin";

// Every role, including bots, uses the same terrain and obstacle checks.
export function moveCharacter(
  s: State,
  a: State["actors"][number],
  dt: number,
  hiding: boolean,
) {
  const u = a.input;
  a.gas = Math.max(0, a.gas - dt);
  if (a.target && !s.night && u.dash && !a.gas) {
    a.gas = s.timers.dash;
    a.boostYaw = u.yaw + Math.atan2(u.side, u.forward);
    a.leap = 0.95;
  }
  u.dash = false;
  const speed = a.hunter
    ? u.run
      ? 5
      : 3
    : a.target && s.night
      ? 7
      : u.run
        ? 6
        : 2.1;
  a.moving = !!(u.forward || u.side);
  if (a.hunter && a.moving) s.seated = false;
  const ice = icy(a, s.map);
  const heading = u.yaw + Math.atan2(u.side, u.forward);
  if (a.moving) a.facing = heading;
  const target = speed * Math.min(1, Math.hypot(u.side, u.forward));
  const blend = ice ? 1 - Math.exp(-dt * (a.moving ? 6 : 4)) : 1;
  a.glideX += (Math.sin(heading) * target - a.glideX) * blend;
  a.glideZ += (-Math.cos(heading) * target - a.glideZ) * blend;
  if (a.gas > s.timers.dash - 0.32 && !s.night) {
    travel(a, a.boostYaw, dt * 15, false, s.map, s.edge);
    if (ice) {
      a.glideX = 6 * Math.sin(a.boostYaw);
      a.glideZ = -6 * Math.cos(a.boostYaw);
    }
  } else if (ice) {
    const pace = Math.hypot(a.glideX, a.glideZ);
    if (pace > 0.09)
      travel(a, Math.atan2(a.glideX, -a.glideZ), pace * dt, false, s.map, s.edge);
  } else if (a.moving)
    travel(
      a,
      heading,
      target * dt,
      !hiding && s.open && (a.hunter || (a.target && s.night)),
      s.map,
      s.edge,
    );
  if (a.hunter) return;
  if (!s.night) keepDeerOutsideCabin(a, a.facing);
  a.leap = Math.max(0, a.leap - dt);
  if (a.target && u.jump && !a.leap) a.leap = 0.95;
  a.eating = u.use && !s.night && !u.run && a.leap <= 0.25;
}
