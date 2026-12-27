import type { Fighter, Round } from "../round";
import { GUARD_STARTS, nearCoop, orchard } from "../maps/orchard";
import { reviveAt } from "../respawn";
import { shove } from "../train-combat";
import { botKeeper, dropFruit, guardFor, harvest, position, type Orchard } from "./harvest";
import { autoKeeper, patrol, setTrap, throwSandal } from "./patrol";
import { releasePrisoner, updatePrisoner, walkOut } from "./coop";

export function prepareOrchard(r: Round, g: Orchard, f: Fighter) {
  const guard = guardFor(g, f.person.id);
  const auto = guard && (botKeeper(f.person.id) || f.person.away);
  const hands = g.bags.get(f.person.id)!.hands;
  f.pilot.speedScale = auto ? 0.81 : 1 - hands.filter(Boolean).length * 0.035;
  if (auto) autoKeeper(r, g, f);
  if (!guard) walkOut(r, g.coop, f);
  f.pilot.carrying = { L: !!hands[0], R: !!hands[1] };
}

export function orchardAction(r: Round, g: Orchard, f: Fighter, action: "throw" | "escape") {
  if (guardFor(g, f.person.id)) {
    if (action === "throw") throwSandal(r, g, f);
    else if (!g.winnerTeam) setTrap(r, g, f);
    return;
  }
  if (action === "escape") {
    if (!nearCoop(position(f))) return;
    for (const prisoner of r.fighters) releasePrisoner(r, g.coop, prisoner);
    return;
  }
  shove(r, f, (other) => !!guardFor(g, other.person.id));
}

export function inspectOrchard(r: Round, g: Orchard, dt: number) {
  harvest(r, g);
  patrol(r, g, dt);
  for (const f of r.fighters)
    if (f.out?.at === undefined && (f.out || f.health.stunnedUntil > r.seconds)) dropFruit(r, g, f);
}

export function harvestRank(g: Orchard, id: string) {
  return (guardFor(g, id) ? "neighbors" : "thieves") === g.winnerTeam ? 1 : 2;
}

export function finishOrchardStep(r: Round, g: Orchard) {
  const { duration, goal, jail } = g.garden.settings;
  for (const f of r.fighters) {
    if (!f.out) continue;
    g.bags.get(f.person.id)!.hidden = false;
    const keeper = guardFor(g, f.person.id);
    if (f.person.away && !keeper) continue;
    if (f.out.cause === "caught") {
      if (g.winnerTeam) releasePrisoner(r, g.coop, f);
      else updatePrisoner(r, g.coop, f, jail);
    } else if (g.winnerTeam || r.seconds + 1e-6 >= (f.out.at ?? r.seconds) + 3)
      reviveAt(r, f, keeper ? GUARD_STARTS : orchard.starts, keeper ? 0 : Math.PI);
  }
  if (g.winnerTeam) return;
  const thieves = r.fighters.filter((f) => !f.person.away && !guardFor(g, f.person.id));
  g.swept = !jail && thieves.length > 0 && thieves.every((f) => f.out?.cause === "caught");
  if (g.score < goal && !g.swept && r.seconds + 1e-6 < duration) return;
  r.seconds = Math.min(duration, r.seconds);
  g.winnerTeam = g.score >= goal ? "thieves" : "neighbors";
  r.phase = "done";
  r.remaining = 8;
  g.traps.length = 0;
  g.coop.holdUntil = r.seconds + r.remaining;
}
