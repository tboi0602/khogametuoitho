import { expect, it } from "vitest";
import { parseProtocolMessage, PROTOCOL_VERSION } from "@/core/protocol/messages";
import { setAppearance, type RoomState } from "@/core/room/room";
import { parseLook } from "../../logic/look";
import { outfits } from "./wardrobe";

const room: RoomState = {
  gameId: "lat-dat", code: "1234", sessionId: "test", inLounge: true, phase: "waiting",
  minPlayers: 2, maxPlayers: 4,
  members: ["host", "guest"].map((id, seat) => ({ id, name: id, host: seat === 0, seat, ready: true, connected: true })),
};

it("shares only validated cosmetics for the sending seat and preserves readiness", () => {
  for (const { look } of outfits) {
    const msg = parseProtocolMessage({
      type: "SET_APPEARANCE", protocol: PROTOCOL_VERSION, sessionId: room.sessionId,
      payload: { appearance: { ...look, id: "host" } },
    });
    if (msg?.type !== "SET_APPEARANCE") throw new Error("Missing appearance message");
    const next = setAppearance(room, "guest", msg.payload.appearance, parseLook);
    expect(next.members[0]).toBe(room.members[0]);
    expect(next.members[1]).toEqual({ ...room.members[1], appearance: look });
    expect(setAppearance(next, "guest", look, parseLook)).toBe(next);
  }
});

it("ignores invalid looks, absent seats and changes after the lobby closes", () => {
  const look = outfits[0].look;
  expect(setAppearance(room, "guest", { ...look, hat: -1 }, parseLook)).toBe(room);
  expect(setAppearance(room, "missing", look, parseLook)).toBe(room);
  const playing = { ...room, phase: "playing" as const };
  expect(setAppearance(playing, "guest", look, parseLook)).toBe(playing);
});
