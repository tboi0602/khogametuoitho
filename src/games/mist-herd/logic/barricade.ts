import { doorway, inside, nearDoor } from "./forest";
import type { State } from "./rules";

export const BARRICADE_MAX_HP = 3;

type Actor = State["actors"][number];

export function canBarricade(s: State, a: Actor): boolean {
  return (
    s.features.barricade &&
    s.night &&
    !s.change &&
    !s.winner &&
    a.hunter &&
    a.alive &&
    !s.open &&
    !s.barricadeUsed &&
    s.barricadeHp === 0 &&
    inside(a) &&
    nearDoor(a)
  );
}

export function applyBarricade(s: State, a: Actor): boolean {
  if (!canBarricade(s, a)) return false;
  s.barricadeUsed = true;
  s.barricadeHp = BARRICADE_MAX_HP;
  s.barricadeHit++;
  a.doorAction = 0.55;
  a.barricaded = true;
  s.latch = 0.9;
  s.flash = 1.2;
  s.feedback = `Đã chốt cửa nhà gỗ! (${BARRICADE_MAX_HP}/${BARRICADE_MAX_HP})`;
  return true;
}

export function facingBarricade(s: State, a: Actor): boolean {
  if (s.barricadeHp <= 0 || s.open || inside(a) || !nearDoor(a)) return false;
  const dx = doorway.x - a.x;
  const dz = doorway.z - a.z;
  const d = Math.hypot(dx, dz);
  if (d > 2.65) return false;
  if (d < 0.2) return true;
  const forward = dx * Math.sin(a.input.yaw) - dz * Math.cos(a.input.yaw);
  return forward >= d * 0.2;
}

export function damageBarricade(s: State, a: Actor): boolean {
  if (!facingBarricade(s, a)) return false;
  s.barricadeHp = Math.max(0, s.barricadeHp - 1);
  s.barricadeHit++;
  s.flash = 1.1;
  if (s.barricadeHp > 0) {
    s.feedback = `Quỷ đang phá chốt cửa! (${s.barricadeHp}/${BARRICADE_MAX_HP})`;
  } else {
    s.open = true;
    s.latch = 1.25;
    s.feedback = "Chốt cửa đã bị phá vỡ!";
  }
  return true;
}
