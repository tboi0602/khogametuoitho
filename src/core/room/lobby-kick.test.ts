import { afterEach, expect, it, vi } from "vitest";
import type { Transport } from "../network/transport";
import { createLobbyKick } from "./lobby-kick";
import type { RoomState } from "./room";

const channel = (): Transport => ({
  status: "connected", send: vi.fn(), close: vi.fn(), subscribe: () => () => {}, subscribeStatus: () => () => {},
});

function setup(hostId = "host") {
  const room: RoomState = {
    code: "1234", sessionId: "session", gameId: "ve-doan-tu", phase: "waiting", minPlayers: 2, maxPlayers: 4,
    members: [
      { id: "host", name: "An", seat: 0, connected: true, host: true },
      { id: "live", name: "Bình", seat: 1, connected: true, host: false },
      { id: "away", name: "Lan", seat: 2, connected: true, host: false, away: true },
    ],
    queue: [{ id: "queued", name: "Minh", seat: -1, connected: true, host: false, away: true }],
  };
  const live = channel();
  const guests = new Map([["live", live]]);
  const tokens = new Map([["a", "live"], ["b", "away"], ["c", "queued"]]);
  const cancel = vi.fn();
  const broadcast = vi.fn();
  return { room, guests, tokens, live, cancel, broadcast, ...createLobbyKick(hostId, guests, tokens, cancel, broadcast) };
}

afterEach(() => { vi.useRealTimers(); });

it("removes a live guest before broadcasting, notifies them and ignores trailing messages", () => {
  vi.useFakeTimers();
  const { room, guests, live, kick, reject, broadcast } = setup();
  kick(room, "live");
  expect(guests.has("live")).toBe(false);
  expect(live.send).toHaveBeenCalledWith(expect.objectContaining({ type: "ERROR", payload: expect.objectContaining({ code: "KICKED" }) }));
  expect(reject(live, room.sessionId)).toBe(true);
  expect(broadcast.mock.calls[0][0].members).toEqual([room.members[0], room.members[2]]);
  vi.advanceTimersByTime(300);
  expect(live.close).toHaveBeenCalledOnce();
});

it.each([["away", "b"], ["queued", "c"]])("revokes %s even without a live channel", (id, token) => {
  vi.useFakeTimers();
  const { room, cancel, tokens, kick, reject, broadcast } = setup();
  kick(room, id);
  expect(cancel).toHaveBeenCalledWith(id);
  expect(tokens.has(token)).toBe(false);
  const updated: RoomState = broadcast.mock.calls[0][0];
  expect([...updated.members, ...updated.queue!].some(m => m.id === id)).toBe(false);
  expect(reject(channel(), room.sessionId, token)).toBe(true);
  expect(reject(channel(), room.sessionId, "a")).toBe(false);
  expect(reject(channel(), room.sessionId)).toBe(false);
});

it("prevents guest actions, self-kick and stale confirmations after the match starts", () => {
  const host = setup();
  const guest = setup("live");
  host.kick(host.room, "host");
  host.kick({ ...host.room, phase: "playing" }, "live");
  host.kick(host.room, "unknown");
  guest.kick(guest.room, "away");
  expect(host.broadcast).not.toHaveBeenCalled();
  expect(guest.broadcast).not.toHaveBeenCalled();
});
