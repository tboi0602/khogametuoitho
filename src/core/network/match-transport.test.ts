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
  const { serverEnabled } = await import("../../games/bleach-vs-naruto/client/server-channel");
  expect(serverEnabled).toBe(false);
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
