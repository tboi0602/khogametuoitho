import { expect, it } from "vitest";
import { returnToLounge, type RoomState } from "./room";

it("keeps the room and connected players when returning to configuration", () => {
  const room: RoomState = {
    code: "1234", sessionId: "session", gameId: "mist-herd",
    phase: "playing", minPlayers: 2, maxPlayers: 3, rulesConfig: { map: "oak" },
    members: [
      { id: "host", name: "Host", seat: 0, host: true, connected: true },
      { id: "guest", name: "Guest", seat: 1, host: false, connected: true },
      { id: "gone", name: "Gone", seat: 2, host: false, connected: false },
    ],
    queue: [{ id: "queued", name: "Queued", seat: -1, host: false, connected: true }],
  };
  const next = returnToLounge(room);
  expect(next.code).toBe(room.code);
  expect(next.sessionId).toBe(room.sessionId);
  expect(next.rulesConfig).toBe(room.rulesConfig);
  expect(next.phase).toBe("waiting");
  expect(next.inLounge).toBe(true);
  expect(next.members.map(m => m.id)).toEqual(["host", "guest", "queued"]);
  expect(next.members.map(m => m.seat)).toEqual([0, 1, 2]);
  expect(room.phase).toBe("playing");
});
