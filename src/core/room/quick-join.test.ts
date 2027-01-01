import { describe, expect, it, vi } from "vitest";
import { games } from "../../games/catalog";
import { PROTOCOL_VERSION } from "../protocol/messages";
import type { Transport } from "../network/transport";
import { foundRoomUrl, identifyRoom } from "./quick-join";

function channel() {
  let receive: (message: unknown) => void = () => {};
  const stopMessages = vi.fn();
  const stopStatus = vi.fn();
  const transport: Transport = {
    status: "connected",
    send: vi.fn(),
    close: vi.fn(),
    subscribe(fn) { receive = fn; return stopMessages; },
    subscribeStatus(fn) { fn("connected"); return stopStatus; },
  };
  const reply = (gameId: string, roomCode = "0427") =>
    receive({ type: "ROOM_GAME", protocol: PROTOCOL_VERSION, roomCode, payload: { gameId } });
  return { transport, reply, stopMessages, stopStatus };
}

describe("quick room lookup", () => {
  it.each(games.filter(game => game.online !== false && game.status === "available"))(
    "recognizes $id and preserves a leading zero without occupying a seat", async ({ id }) => {
      const { transport, reply, stopMessages, stopStatus } = channel();
      const result = identifyRoom(transport, "0427", new AbortController().signal);
      expect(transport.send).toHaveBeenCalledExactlyOnceWith({
        type: "ROOM_LOOKUP", roomCode: "0427", protocol: PROTOCOL_VERSION, payload: {},
      });
      reply("unknown", "8888");
      reply(id);
      await expect(result).resolves.toBe(id);
      expect(stopMessages).toHaveBeenCalledOnce();
      expect(stopStatus).toHaveBeenCalledOnce();
      expect(transport.close).not.toHaveBeenCalled();
    },
  );

  it("recognizes the shared room and sends the player to its page", async () => {
    const { transport, reply } = channel();
    const result = identifyRoom(transport, "0427", new AbortController().signal);
    reply("party");
    await expect(result).resolves.toBe("party");
    expect(foundRoomUrl("party", "0427")).toBe("/phong-chung/?room=0427");
    expect(foundRoomUrl("caro", "0427")).toBe("/play/?game=caro&mode=join&room=0427");
  });

  it("rejects unknown game ids", async () => {
    const { transport, reply } = channel();
    const result = identifyRoom(transport, "0427", new AbortController().signal);
    reply("../other");
    await expect(result).rejects.toThrow("chưa mở");
  });

  it("unsubscribes when a code is edited mid-lookup", async () => {
    const { transport, stopMessages, stopStatus } = channel();
    const task = new AbortController();
    const result = identifyRoom(transport, "0427", task.signal);
    task.abort();
    await expect(result).rejects.toThrow();
    expect(stopMessages).toHaveBeenCalledOnce();
    expect(stopStatus).toHaveBeenCalledOnce();
  });
});
