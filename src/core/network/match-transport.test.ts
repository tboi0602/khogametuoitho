import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it.each(["p2p", undefined, "unknown"])("keeps all normal builds (%s) on the room channel", async build => {
  vi.stubEnv("NEXT_PUBLIC_MATCH_TRANSPORT", build);
  // Old machine or CI settings must not silently switch a rematch back to WebSocket.
  for (const name of ["GROUP", "PAIR", "FIGHT"]) vi.stubEnv("NEXT_PUBLIC_" + name + "_SERVER", "1");
  const { usesPairServer } = await import("./pair-runtime");
  const { serverEnabled } = await import("../../games/bleach-vs-naruto/client/server-channel");
  expect(serverEnabled).toBe(false);
  for (const game of ["mist-herd", "tank-maze", "tron-trong-tranh", "ve-doan-tu", "tien-len", "caro", "lat-dat"]) {
    for (let seats = 2; seats <= 10; seats++) expect(usesPairServer(game, seats)).toBe(false);
  }
});
