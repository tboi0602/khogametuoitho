import { expect, it } from "vitest";
import { createGameRuntime } from "@/core/game/runtime";
import { createLocalTransportPair } from "@/core/network/local-adapter";
import { parseProtocolMessage } from "@/core/protocol/messages";
import type { PlayerView } from "./protocol";
import { tienLenRules } from "./rules";
import { normalizeSettings } from "./settings";

it("uses private P2P views and rejects a stale second action for the same turn", async () => {
  const [hostWire, guestWire] = createLocalTransportPair();
  const players = [{ id: "an", seat: 0, name: "An" }, { id: "binh", seat: 1, name: "Bình" }];
  const config = {
    rules: tienLenRules, players, sessionId: "room", matchId: "round",
    random: () => 0, settings: { settings: normalizeSettings({ white: "off" }), now: () => performance.now() },
  };
  const hostViews: PlayerView[] = [];
  const guestViews: PlayerView[] = [];
  const host = createGameRuntime({
    ...config, mode: "host", playerId: "an", onView: (view) => hostViews.push(view),
    transport: {
      status: hostWire.status,
      send() { throw new Error("A host hand must never be broadcast."); },
      sendTo(id, raw) {
        expect(id).toBe("binh");
        expect(parseProtocolMessage(raw)?.type).toBe("GAME_STATE");
        hostWire.send(raw);
      },
      subscribe: (listener) => hostWire.subscribe((raw) => {
        if (parseProtocolMessage(raw)) listener({ ...(raw as object), senderId: "binh" });
      }),
      subscribeStatus: (listener) => hostWire.subscribeStatus(listener),
      close: () => hostWire.close(),
    },
  });
  const guest = createGameRuntime({
    ...config, mode: "guest", playerId: "binh", transport: guestWire,
    onView: (view) => guestViews.push(view),
  });
  try {
    await Promise.resolve();
    const hostView = hostViews[0];
    const guestView = guestViews[0];
    expect(hostView.match.hand).toHaveLength(13);
    expect(guestView.match.hand).toHaveLength(13);
    expect(new Set([...hostView.match.hand, ...guestView.match.hand]).size).toBe(26);
    expect(guestView.match.players.every((player) => player.count === 13 && !("hand" in player))).toBe(true);
    expect(guestView.match.required).toBeNull();
    host.dispatch({ type: "play", cards: [hostView.match.required!], number: 1, revision: 0 });
    await Promise.resolve();
    const cards = [guestView.match.hand[0]];
    guest.dispatch({ type: "play", cards, number: 1, revision: 1 });
    guest.dispatch({ type: "play", cards, number: 1, revision: 1 });
    await Promise.resolve();
    await Promise.resolve();
    expect(guestViews.at(-1)?.match.revision).toBe(2);
    expect(guestViews.at(-1)?.match.hand).toHaveLength(12);
    expect(guestViews.at(-1)?.error).toContain("Bàn bài đã đổi");
    expect(hostViews.at(-1)?.error).toBe("");
  } finally {
    host.dispose();
    guest.dispose();
  }
});
