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

/** Gives every role in `order` at least one of `people`, splitting roles when there are more people. */
function deal(order: readonly DubRole[], people: readonly PlayerId[], count: (id: string) => number, random: () => number) {
  const owners: Record<string, PlayerId[]> = {};
  if (!order.length || !people.length) return owners;
  if (order.length >= people.length) {
    order.forEach((role, index) => { owners[role.id] = [people[index % people.length]]; });
    return owners;
  }
  order.forEach((role, index) => { owners[role.id] = [people[index]]; });
  for (const person of people.slice(order.length)) {
    // The role with the most lines per player, among those with a line left to give.
    const open = order.filter(role => count(role.id) > owners[role.id].length);
    if (!open.length) break;
    const best = Math.max(...open.map(role => count(role.id) / owners[role.id].length));
    const ties = open.filter(role => count(role.id) / owners[role.id].length === best);
    owners[ties[Math.floor(random() * ties.length)].id].push(person);
  }
  return owners;
}

/**
 * Deals the roles. The host may give some roles to a chosen player (`fixed`, roleId → player);
 * every other role with lines is dealt at random, first to players the host left without a role.
 * More roles than players: some players take two or more roles.
 * Fewer roles than players: a role's lines are split, in turn, among the players sharing it.
 */
export function assignLines(lines: readonly DubLine[], roles: readonly DubRole[], players: readonly PlayerId[], random: () => number, fixed: Readonly<Record<string, PlayerId>> = {}) {
  const used = speakingRoles({ roles: [...roles], lines: [...lines] });
  const assignment: Record<string, PlayerId> = {};
  if (!used.length || !players.length) return { assignment, roleOwners: {} as Record<string, PlayerId[]> };
  const count = (id: string) => lines.filter(line => line.role === id).length;
  const chosen = used.filter(role => players.includes(fixed[role.id]));
  const owners: Record<string, PlayerId[]> = Object.fromEntries(chosen.map(role => [role.id, [fixed[role.id]]]));
  const rest = used.filter(role => !owners[role.id]);
  if (rest.length) {
    const free = players.filter(id => !chosen.some(role => fixed[role.id] === id));
    const people = shuffle(free.length ? free : players, random);
    Object.assign(owners, deal(shuffle(rest, random), people, count, random));
  }
  for (const role of used) {
    const sharers = owners[role.id];
    lines.filter(line => line.role === role.id).forEach((line, index) => { assignment[line.id] = sharers[index % sharers.length]; });
  }
  return { assignment, roleOwners: owners };
}
