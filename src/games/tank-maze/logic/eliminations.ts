import type { TankMazeState, WeaponKind } from "./types";

export function eliminate(state: TankMazeState, eliminated: Set<string>, victimId: string, sourceId: string, weapon?: WeaponKind) {
  if (!eliminated.has(victimId)) state.eliminations.push({ victimId, sourceId, weapon });
  eliminated.add(victimId);
}
