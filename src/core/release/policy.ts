import { games, getGame } from "../../games/catalog";

export type Policy = Record<string, string[]>;
export const lockedText = "Đang hoàn thiện";
export function localKey(count: number, options?: unknown) {
  return options && typeof options === "object" && "mode" in options && options.mode === "sprint" && count === 1
    ? "sprint" : "local-" + count;
}

export function supported(id: string) {
  const game = getGame(id);
  if (!game || game.status !== "available") return [];
  const keys = game.localPlayers.map(n => localKey(n));
  if (id === "block-duel") keys.push("sprint");
  if (game.online !== false) {
    for (let n = game.minPlayers; n <= game.maxPlayers; n++) keys.push("online-" + n);
  }
  return keys;
}

export const testPolicy: Policy = Object.fromEntries(games.map(g => [g.id, supported(g.id)]));
export function available(policy: Policy, id: string) {
  const keys = supported(id).filter(key => policy[id]?.includes(key));
  const online = keys.filter(k => k.startsWith("online-")).map(k => Number(k.slice(7)));
  return { keys, online, max: online.at(-1) ?? 0, local: keys.some(k => !k.startsWith("online-")) };
}
export function canPlay(policy: Policy, id: string, key: string) {
  return supported(id).includes(key) && policy[id]?.includes(key) === true;
}
export function canSeat(policy: Policy, id: string, seated: number, playing: boolean) {
  const { online, max } = available(policy, id);
  return playing ? online.includes(seated) : seated < max;
}
