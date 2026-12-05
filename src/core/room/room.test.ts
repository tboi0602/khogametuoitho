import { describe, expect, it } from "vitest";
import { canStartRoom, createRoomCode, normalizeRoomCode, type RoomState } from "./room";

describe("room", () => {
  it("creates readable eight-character codes", () => {
    const code = createRoomCode();
    expect(code).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/);
  });

  it("normalizes pasted room codes", () => {
    expect(normalizeRoomCode(" ab-cd 2345 ")).toBe("ABCD2345");
  });

  it("only starts with two connected ready players", () => {
    const room: RoomState = {
      code: "ABCD2345", sessionId: "s", gameId: "tank-maze", phase: "waiting", maxPlayers: 2,
      members: [
        { id: "a", name: "An", seat: 0, ready: true, host: true, connected: true },
        { id: "b", name: "Bình", seat: 1, ready: true, host: false, connected: true },
      ],
    };
    expect(canStartRoom(room)).toBe(true);
    expect(canStartRoom({ ...room, members: room.members.map((m, i) => i ? { ...m, ready: false } : m) })).toBe(false);
  });
});
