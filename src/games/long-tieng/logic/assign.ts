import type { PlayerId } from "@/core/game/contracts";
import type { DubLine, DubRole } from "./types";
import { speakingRoles } from "./pack";

export function seededRandom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: readonly T[], random: () => number) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * The game deals roles; nobody picks. Every role with lines gets a player.
 * More roles than players: some players take two or more roles.
 * Fewer roles than players: a role's lines are split, in turn, among the players sharing it.
 */
export function assignLines(lines: readonly DubLine[], roles: readonly DubRole[], players: readonly PlayerId[], random: () => number) {
  const used = speakingRoles({ roles: [...roles], lines: [...lines] });
  const owners: Record<string, PlayerId[]> = {};
  const assignment: Record<string, PlayerId> = {};
  if (!used.length || !players.length) return { assignment, roleOwners: owners };
  const people = shuffle(players, random);
  const order = shuffle(used, random);
  const count = (id: string) => lines.filter(line => line.role === id).length;
  if (order.length >= people.length) {
    order.forEach((role, index) => { owners[role.id] = [people[index % people.length]]; });
  } else {
    order.forEach((role, index) => { owners[role.id] = [people[index]]; });
    for (const person of people.slice(order.length)) {
      // The role with the most lines per player, among those with a line left to give.
      const open = order.filter(role => count(role.id) > owners[role.id].length);
      if (!open.length) break;
      const best = Math.max(...open.map(role => count(role.id) / owners[role.id].length));
      const ties = open.filter(role => count(role.id) / owners[role.id].length === best);
      owners[ties[Math.floor(random() * ties.length)].id].push(person);
    }
  }
  for (const role of used) {
    const sharers = owners[role.id];
    lines.filter(line => line.role === role.id).forEach((line, index) => { assignment[line.id] = sharers[index % sharers.length]; });
  }
  return { assignment, roleOwners: owners };
}
