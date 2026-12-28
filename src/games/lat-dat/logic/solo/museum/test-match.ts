import { v3 } from "../../math";
import type { SoloConfig } from "../../mode";
import type { SoloAction } from "../actions";
import { soloRules, type SoloState } from "../rules";

export function act(state: SoloState, id: string, action: SoloAction) {
  soloRules.apply(state, id, action, 0);
}

export function startMuseumMatch(
  players: { id: string; name: string; seat: number }[],
  settings: Partial<SoloConfig> = {},
) {
  let seed = 0.25;
  const random = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const state = soloRules.create({
    matchId: "m-test",
    players,
    settings: { mode: "solo", map: "museum-heist", maxHp: 100, target: 3, ...settings },
    random,
  });
  for (const p of players) {
    act(state, p.id, { type: "ready", round: state.round });
  }
  for (let i = 0; i < 200 && state.game.phase !== "fight"; i++) {
    soloRules.step(state, 1 / 60, 0);
  }
  return state;
}

export function moveFighterTo(state: SoloState, id: string, x: number, y: number, z: number) {
  const f = state.game.fighters.find((item) => item.person.id === id)!;
  const cur = f.doll.part("pelvis").translation();
  const dx = x - cur.x;
  const dy = y + 0.65 - cur.y;
  const dz = z - cur.z;
  for (const body of f.doll.bodies) {
    const p = body.translation();
    body.setTranslation(v3(p.x + dx, p.y + dy, p.z + dz), true);
    body.setLinvel(v3(0, 0, 0), true);
  }
}
