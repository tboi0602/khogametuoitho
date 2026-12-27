import { detach } from "../ragdoll/grab";
import type { Fighter, Round } from "./round";

export const ESCAPE_PRESSES = 20;
export const ESCAPE_PAUSE = 0.7;

// Only joints from another player's hands qualify. The museum carry is a scripted arrest.
function heldByHand(r: Round, f: Fighter) {
  if (f.out || f.person.away || f.health.stunnedUntil > r.seconds) return false;
  if (r.phase !== "fight" && !(r.phase === "done" && (r.orchard || r.train))) return false;
  if (r.museum?.carries.some((carry) => carry.thiefId === f.person.id)) return false;
  return r.fighters.some((other) => {
    if (other === f || other.out || other.person.away) return false;
    for (const side of ["L", "R"] as const) {
      const grip = other.pilot.grips[side];
      if (grip && !grip.carried && f.doll.bodies.includes(grip.body)) return true;
    }
    return false;
  });
}

// Undefined hides the prompt, zero shows an empty ring ready for the first press.
export function escapeProgress(r: Round, f: Fighter) {
  if (!heldByHand(r, f)) return undefined;
  return f.struggle && r.seconds - f.struggle.last < ESCAPE_PAUSE - 1e-6 ? f.struggle.count : 0;
}

export function pressEscape(r: Round, f: Fighter) {
  const presses = escapeProgress(r, f);
  if (presses === undefined) return false;
  if (presses + 1 < ESCAPE_PRESSES) {
    f.struggle = { count: presses + 1, last: r.seconds };
  } else {
    f.struggle = undefined;
    detach(r.world, r.fighters.map((p) => p.pilot), f.doll.bodies);
  }
  return true;
}

export function clearBrokenStruggles(r: Round) {
  for (const f of r.fighters) {
    if (f.struggle && !escapeProgress(r, f)) f.struggle = undefined;
  }
}
