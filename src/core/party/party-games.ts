import { available, lockedText, type Policy } from "@/core/release/policy";
import { games, type GameCatalogItem } from "@/games/catalog";

export type PartyGameChoice = { game: GameCatalogItem; open: boolean; fits: boolean; note: string };

/** The games a group of `count` can start now, with a short reason for the ones it cannot. */
export function partyGameChoices(policy: Policy, count: number, waiting: string | null = null): PartyGameChoice[] {
  return games.filter((game) => game.status === "available" && game.online !== false).map((game) => {
    const { online } = available(policy, game.id);
    const open = online.length > 0;
    const low = online[0] ?? game.minPlayers;
    const high = online.at(-1) ?? game.maxPlayers;
    const range = low === high ? `${low} người` : `${low}–${high} người`;
    const fits = open && online.includes(count);
    const note = !open ? waiting ?? lockedText : fits ? range : count < low ? `Cần ít nhất ${low} người` : `Tối đa ${high} người`;
    return { game, open, fits, note };
  });
}
