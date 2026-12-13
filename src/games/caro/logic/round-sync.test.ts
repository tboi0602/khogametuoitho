import { expect, it } from "vitest";
import { createGameRuntime } from "@/core/game/runtime";
import type { Transport } from "@/core/network/transport";
import { caroRules } from "./rules";
import type { CaroView } from "./types";

it("synchronizes a guest surrender and both rematches over the room protocol", () => {
  const players = ["a", "b"].map((id, seat) => ({ id, seat, name: id }));
  const config = { rules: caroRules, matchId: "m", sessionId: "s", players, settings: { winLength: 5 }, random: Math.random };
  const listeners = new Map<string, (message: unknown) => void>();
  const views = new Map<string, CaroView>();
  function connect(playerId: string, mode: "host" | "guest") {
    const transport: Transport = {
      status: "connected",
      subscribe(fn) { listeners.set(playerId, fn); return () => listeners.delete(playerId); },
      subscribeStatus: () => () => {},
      close() {},
      send(packet) { listeners.get("a")?.({ ...Object(packet), senderId: playerId }); },
      sendTo(id, packet) { listeners.get(id)?.(structuredClone(packet)); },
    };
    return createGameRuntime({ ...config, mode, playerId, transport, onView: view => views.set(playerId, view) });
  }
  const host = connect("a", "host");
  const guest = connect("b", "guest");
  try {
    guest.dispatch({ type: "surrender", round: 1 });
    expect(views.get("b")).toEqual(views.get("a"));
    expect(views.get("b")).toMatchObject({ winnerId: "a", surrenderedBy: "b" });
    guest.dispatch({ type: "rematch" });
    expect(views.get("b")?.currentPlayerId).toBe("b");
    guest.dispatch({ type: "place", x: 1, y: 2 });
    expect(views.get("a")?.marks["1,2"]).toBe("o");
    host.dispatch({ type: "surrender", round: 2 });
    host.dispatch({ type: "rematch" });
    expect(views.get("b")).toEqual(views.get("a"));
    expect(views.get("a")).toMatchObject({ round: 3, scores: { a: 1, b: 1 }, currentPlayerId: "a" });
  } finally {
    guest.dispose();
    host.dispose();
  }
});
