import { expect, it } from "vitest";
import { games } from "../src/games/catalog";
import { connectionOf } from "../src/games/connections";
import { GroupMatch, groupSettings, type GroupGame } from "./group-match";
import { PairMatch } from "./pair-match";
import { upgradePair } from "./pair-room";

const cloudGames = games.filter((game) => connectionOf(game.id)?.cloud);
const matchGames = cloudGames.filter((game) => connectionOf(game.id)!.cloud!.room !== "fight");

// Registering a room in games/connections.ts only shows the choice. This fails until the Worker can run it.
it.each(matchGames)("runs a server match for $id", (game) => {
  const players = Array.from({ length: game.minPlayers }, (_, seat) => ({ id: "p" + seat, name: "P" + seat, seat }));
  const id = game.id as GroupGame;
  expect(() => connectionOf(game.id)!.cloud!.room === "pair"
    ? new PairMatch("caro", players, "match")
    : new GroupMatch(id, players, "match", groupSettings(id, undefined))).not.toThrow();
});

it.each(cloudGames)("registers $id with a seat count the room can hold", (game) => {
  const { seats } = connectionOf(game.id)!.cloud!;
  expect(seats).toBeGreaterThanOrEqual(game.minPlayers);
  expect(seats).toBeLessThanOrEqual(Math.min(10, game.maxPlayers));
});

it("opens a socket room only for games registered with a match room", () => {
  const opened: string[] = [];
  const rooms = {
    idFromName: (name: string) => name,
    get: (id: unknown) => ({ fetch: async () => { opened.push(String(id)); return new Response(null); } }),
  };
  const open = (game: string, seat: number) => upgradePair(new Request(
    `https://site/api/pair/${game}/${"a".repeat(64)}/${seat}`,
    { headers: { Origin: "https://site", Upgrade: "websocket" } },
  ), rooms, true);

  for (const game of ["lat-dat", "bleach-vs-naruto", "unknown"]) expect((open(game, 0) as Response).status).toBe(403);
  expect((open("tron-trong-tranh", 6) as Response).status).toBe(403);
  open("tron-trong-tranh", 5);
  expect(opened).toEqual(["tron-trong-tranh/" + "a".repeat(64)]);
});
