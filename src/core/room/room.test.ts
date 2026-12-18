import { describe, expect, it } from "vitest";
import { addMember, canStartRoom, createRoomCode, getRematchRoom, normalizeRoomCode, type RoomState } from "./room";
import { games } from "@/games/catalog";

describe("room", () => {
  for (const game of games) {
    it(`enforces ${game.id} player limits from the catalog`, () => {
      const makeRoom = (count: number): RoomState => ({
        code: "ABCD2345", sessionId: "s", gameId: game.id, phase: "waiting",
        minPlayers: game.minPlayers, maxPlayers: game.maxPlayers,
        members: Array.from({ length: count }, (_, seat) => ({
          id: `p${seat}`, name: `P${seat}`, seat, ready: true, connected: true, host: seat === 0,
        })),
      });
      expect(canStartRoom(makeRoom(game.minPlayers - 1))).toBe(false);
      expect(canStartRoom(makeRoom(game.minPlayers))).toBe(true);
      expect(canStartRoom(makeRoom(game.maxPlayers))).toBe(true);
      expect(canStartRoom(makeRoom(game.maxPlayers + 1))).toBe(false);
      const room = makeRoom(game.minPlayers);
      expect(canStartRoom({ ...room, phase: "playing" })).toBe(false);
      expect(() => addMember({ ...room, phase: "playing" }, room.members[0])).toThrow("ROOM_STARTED");
      expect(canStartRoom({ ...room, members: room.members.map((m, i) => i === 0 ? { ...m, connected: false } : m) })).toBe(false);
    });
  }
  it("creates four-digit room IDs", () => {
    const code = createRoomCode();
    expect(code).toMatch(/^[0-9]{4}$/);
  });

  it("normalizes pasted room codes", () => {
    expect(normalizeRoomCode(" 0-427 ")).toBe("0427");
    expect(normalizeRoomCode("0000")).toBe("0000");
    expect(normalizeRoomCode("12ab345")).toBe("1234");
  });

  it("only starts with two connected ready players", () => {
    const room: RoomState = {
      code: "ABCD2345", sessionId: "s", gameId: "tank-maze", phase: "waiting", minPlayers: 2, maxPlayers: 2,
      members: [
        { id: "a", name: "An", seat: 0, ready: true, host: true, connected: true },
        { id: "b", name: "Bình", seat: 1, ready: true, host: false, connected: true },
      ],
    };
    expect(canStartRoom(room)).toBe(true);
    expect(canStartRoom({ ...room, members: room.members.map((m, i) => i ? { ...m, ready: false } : m) })).toBe(false);
  });

  it("reuses a playing room for the connected players without another ready check", () => {
    const room: RoomState = {
      code: "0427", sessionId: "s", gameId: "tien-len", phase: "playing", minPlayers: 2, maxPlayers: 4,
      members: [true, false, true].map((connected, seat) => ({
        id: `p${seat}`, name: `P${seat}`, seat, ready: false, host: seat === 0, connected,
      })),
    };
    expect(getRematchRoom(room)).toEqual({ ...room, members: [room.members[0], room.members[2]] });
    const finished = { ...room, phase: "finished" as const };
    expect(getRematchRoom(finished)).toEqual({ ...finished, members: [room.members[0], room.members[2]] });
    expect(getRematchRoom({ ...finished, members: room.members.slice(0, 2) })).toBeNull();
    expect(getRematchRoom({ ...room, members: room.members.slice(0, 2) })).toBeNull();
    expect(getRematchRoom({ ...room, phase: "waiting" })).toBeNull();
  });
});
