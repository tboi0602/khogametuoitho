import { sub } from "../../math";
import { RAPIER, solidQueryGroups } from "../../physics";
import { CAMERA_AIM_HEIGHT, launch, latest } from "../handling";
import type { Fighter, Round } from "../round";
import type { BombTagState } from "./state";

// A chasing bot may use an item along its path. The normal hand, line-of-sight
// and throw code still applies, including the delay while its arm comes up.
export function botThrow(r: Round, b: BombTagState, bot: Fighter, target: Fighter) {
  const input = bot.pilot.input;
  const chest = bot.doll.part("chest").translation();
  const to = sub(target.doll.part("chest").translation(), chest);
  const range = Math.hypot(to.x, to.z);
  if (!b.stunSeconds || r.phase !== "fight" || target.health.immuneUntil > r.seconds || range < 2.4) return;
  const w = latest(r, bot);
  if (!w) {
    if (bot.pilot.grounded && r.seconds >= (b.nextThrow.get(bot.person.id) ?? 0)) {
      input.left = r.weapons.some((item) => {
        if (item.owner || item.thrownUntil > r.seconds) return false;
        const d = sub(item.body.translation(), chest);
        return d.x * to.x + d.z * to.z > 0 && d.x * d.x + d.z * d.z < 1.55 && Math.abs(d.y) < 1.2;
      });
      if (input.left) b.nextThrow.set(bot.person.id, r.seconds + 0.32);
    }
    return;
  }
  input.left = true;
  input.pitch = Math.atan2(to.y - CAMERA_AIM_HEIGHT, range);
  if (range > 8 || r.seconds < (b.nextThrow.get(bot.person.id) ?? 0)) return;
  if (r.world.castRay(new RAPIER.Ray(chest, to), 1, true, RAPIER.QueryFilterFlags.ONLY_FIXED, solidQueryGroups)) return;
  launch(r, bot);
  input.left = false;
  b.nextThrow.set(bot.person.id, r.seconds + 2);
}
