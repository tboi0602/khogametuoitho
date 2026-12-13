import type { State } from "./rules";
import { travel } from "./forest";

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
  if (a.gas > s.timers.dash - 0.32 && !s.night)
    travel(a, a.boostYaw, dt * 15, false, s.map);
  else if (a.moving)
    travel(
      a,
      u.yaw + Math.atan2(u.side, u.forward),
      speed * dt * Math.min(1, Math.hypot(u.side, u.forward)),
      !hiding && s.open && (a.hunter || (a.target && s.night)),
      s.map,
    );
  if (a.hunter) return;
  a.leap = Math.max(0, a.leap - dt);
  if (a.target && u.jump && !a.leap) a.leap = 0.95;
  a.eating = u.use && !s.night && !u.run && a.leap <= 0.25;
}
