import { expect, it } from "vitest";
import { preserveMatchSettings } from "./preserve-match-settings";
import type { RoomState } from "./room";

const room: RoomState = { code: "0001", sessionId: "s", gameId: "ve-doan-tu", phase: "playing", minPlayers: 2, maxPlayers: 10, members: [], rulesConfig: { rounds: 5 } };

it("keeps the active game's setup stable across repeated final-screen updates", () => {
  let current = room;
  for (let i = 0; i < 10; i++) {
    const incoming = structuredClone({ ...current, phase: "finished" as const });
    current = preserveMatchSettings(current, incoming, true);
    expect(current.phase).toBe("finished");
    expect(current.rulesConfig).toBe(room.rulesConfig);
  }
});

it("accepts new configuration in the lounge, another session, or without an active match", () => {
  const incoming = { ...room, rulesConfig: { rounds: 2 } };
  expect(preserveMatchSettings(room, incoming, true)).toBe(incoming);
  expect(preserveMatchSettings(room, incoming, false)).toBe(incoming);
  const lounge = { ...incoming, phase: "waiting" as const };
  expect(preserveMatchSettings(room, lounge, true)).toBe(lounge);
  const other = { ...incoming, sessionId: "other" };
  expect(preserveMatchSettings(room, other, true)).toBe(other);
});
