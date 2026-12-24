import { describe, expect, it } from "vitest";
import { addMember, canStartRoom, createRoomCode, getRematchRoom, startFromCharacterSelect, normalizeRoomCode, type RoomState } from "./room";
import { games } from "@/games/catalog";

describe("room", () => {
  for (const game of games) {
    it(`enforces ${game.id} player limits from the catalog`, () => {
      const makeRoom = (count: number): RoomState => ({
        code: "ABCD2345", sessionId: "s", gameId: game.id, phase: "waiting",
        minPlayers: game.minPlayers, maxPlayers: game.maxPlayers,
        members: Array.from({ length: count }, (_, seat) => ({
          id: `p${seat}`, name: `P${seat}`, seat, connected: true, host: seat === 0,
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

  it("starts whenever two people are connected", () => {
    const room: RoomState = {
      code: "ABCD2345", sessionId: "s", gameId: "tank-maze", phase: "waiting", minPlayers: 2, maxPlayers: 2,
      members: [
        { id: "a", name: "An", seat: 0, host: true, connected: true },
        { id: "b", name: "Bình", seat: 1, host: false, connected: true },
      ],
    };
    expect(canStartRoom(room)).toBe(true);
    expect(canStartRoom({ ...room, members: room.members.map((m, i) => i ? { ...m, connected: false } : m) })).toBe(false);
  });

  it("reuses a playing room for the connected players", () => {
    const room: RoomState = {
      code: "0427", sessionId: "s", gameId: "tien-len", phase: "playing", minPlayers: 2, maxPlayers: 4,
      members: [true, false, true].map((connected, seat) => ({
        id: `p${seat}`, name: `P${seat}`, seat, host: seat === 0, connected,
      })),
    };
    expect(getRematchRoom(room)).toEqual({ ...room, members: [room.members[0], room.members[2]] });
    const finished = { ...room, phase: "finished" as const };
    expect(getRematchRoom(finished)).toEqual({ ...finished, members: [room.members[0], room.members[2]] });
    expect(getRematchRoom({ ...finished, members: room.members.slice(0, 2) })).toBeNull();
    expect(getRematchRoom({ ...room, members: room.members.slice(0, 2) })).toBeNull();
    expect(getRematchRoom({ ...room, phase: "waiting" })).toBeNull();
  });

  it("lets the host start from character select without waiting for picks", () => {
    const member = (seat: number, connected = true) => ({ id: `p${seat}`, name: `P${seat}`, seat, host: seat === 0, connected });
    const room: RoomState = {
      code: "0427", sessionId: "s", gameId: "tank-maze", phase: "character-select", minPlayers: 2, maxPlayers: 4,
      members: [{ ...member(0), character: "luffy" }, member(1), member(2, false)],
    };
    expect(startFromCharacterSelect(room)).toEqual({ ...room, phase: "playing", members: room.members.slice(0, 2) });
    expect(startFromCharacterSelect({ ...room, members: [member(0), member(1, false)] })).toBeNull();
    expect(startFromCharacterSelect({ ...room, phase: "waiting" })).toBeNull();
  });
});
