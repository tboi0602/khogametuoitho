import { PART_INDEX } from "../../logic/ragdoll/anatomy";
import { readBody } from "../../logic/snapshot";
import { nearCoop } from "../../logic/solo/maps/orchard";
import type { SoloView } from "../../logic/solo/snapshot";

export function orchardHud(v: SoloView, self: string) {
  const garden = v.orchard;
  if (!garden) return;
  const neighbors = garden.guards.map((guard) => guard.id);
  const me = v.fighters.find((f) => f.id === self);
  const canRescue =
    v.phase === "fight" &&
    !!me?.b.length && !me.out && !me.stunned && me.escapePresses === undefined && !neighbors.includes(self) &&
    nearCoop(readBody(me.b, PART_INDEX.pelvis)) &&
    v.fighters.some((f) => f.out?.cause === "caught" && v.scores.some((p) => p.id === f.id && !p.away));
  return {
    goal: garden.settings.goal,
    score: garden.score,
    swept: garden.swept,
    winner: garden.winnerTeam,
    neighbors,
    canRescue,
  };
}
