import { afterEach, expect, it, vi } from "vitest";

const GAMES = ["mist-herd", "tank-maze", "tron-trong-tranh", "lat-dat", "ve-doan-tu", "tien-len", "caro"];

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function serverSeats(build: string | undefined) {
  vi.stubEnv("NEXT_PUBLIC_MATCH_TRANSPORT", build);
  // Old machine or CI settings must not silently change the connection type.
  for (const name of ["GROUP", "PAIR", "FIGHT"]) vi.stubEnv("NEXT_PUBLIC_" + name + "_SERVER", "1");
  const { usesPairServer } = await import("./pair-runtime");
  const { usesFightServer } = await import("./room-connection");
  expect(usesFightServer()).toBe(false);
  const { hostPeerId } = await import("../room/room");
  const seats = Object.fromEntries(GAMES.map(game => [game,
    Array.from({ length: 11 }, (_, count) => count).filter(count => usesPairServer(game, count))]).filter(([, counts]) => counts.length));
  return { seats, peer: hostPeerId("0427") };
}

it.each(["mixed", undefined, "unknown"])("runs only turn-based games on the server in normal builds (%s)", async build => {
  expect(await serverSeats(build)).toEqual({
    seats: { "ve-doan-tu": [2, 3, 4, 5, 6, 7, 8, 9, 10], "tien-len": [2, 3, 4], caro: [2] },
    // Tabs of the older all-P2P build must not join these rooms.
    peer: "kgt-prod-mixed-0427",
  });
});

it("keeps every game on the room channel in P2P builds and in next dev", async () => {
  const p2p = { seats: {}, peer: "kgt-prod-p2p-0427" };
  expect(await serverSeats("p2p")).toEqual(p2p);
  vi.resetModules();
  vi.stubEnv("NODE_ENV", "development");
  expect(await serverSeats(undefined)).toEqual(p2p);
});

/** Who runs each game's matches in a room that was opened with the given connection. */
async function roomServers(build: string, connection: string) {
  vi.stubEnv("NEXT_PUBLIC_MATCH_TRANSPORT", build);
  const { usesPairServer } = await import("./pair-runtime");
  const { setRoomConnection, usesFightServer } = await import("./room-connection");
  return Object.fromEntries([...GAMES, "bleach-vs-naruto"].map(game => {
    setRoomConnection({ gameId: game, connection });
    const server = game === "bleach-vs-naruto" ? usesFightServer() : usesPairServer(game, 2);
    return [game, server];
  }));
}

it("follows the room's connection for every game that has a server room", async () => {
  const cloud = await roomServers("mixed", "cloud");
  expect(cloud).toMatchObject({ "mist-herd": true, "tank-maze": true, "tron-trong-tranh": true, caro: true, "bleach-vs-naruto": true, "lat-dat": false });
  expect(Object.values(await roomServers("mixed", "p2p")).every(server => !server)).toBe(true);
});

it("ignores the room's connection in P2P builds", async () => {
  expect(Object.values(await roomServers("p2p", "cloud")).every(server => !server)).toBe(true);
});

it("keeps a room above the server's seats on P2P", async () => {
  const { usesPairServer } = await import("./pair-runtime");
  const { setRoomConnection } = await import("./room-connection");
  setRoomConnection({ gameId: "tron-trong-tranh", connection: "cloud" });
  expect(usesPairServer("tron-trong-tranh", 6)).toBe(true);
  expect(usesPairServer("tron-trong-tranh", 7)).toBe(false);
});
