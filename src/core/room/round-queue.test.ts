import { describe, expect, it } from "vitest";
import { admitReadyQueue, disconnectRoomMember, enqueueForNextRound } from "./round-queue";
import { setReady, type RoomMember, type RoomState } from "./room";

const member = (id: string, seat: number, ready = true): RoomMember => ({ id, name: id, seat, ready, host: seat === 0, connected: true });
const room = (): RoomState => ({ code: "0427", sessionId: "session", gameId: "tank-maze", phase: "playing", minPlayers: 2, maxPlayers: 3, members: [member("host", 0), member("guest", 1)] });
describe("next-round queue", () => {
  it("automatically admits a Mist Herd arrival at the next boundary without a ready click", () => {
    const current = { ...room(), gameId: "mist-herd", maxPlayers: 2, inLounge: true };
    const queued = enqueueForNextRound(current, member("returning", -1), true);
    expect(queued.members).toBe(current.members);
    expect(queued.queue?.[0].ready).toBe(true);
    expect(admitReadyQueue(queued).admitted).toEqual([]);
    const disconnected = disconnectRoomMember(queued, "guest");
    const next = admitReadyQueue(disconnected);
    expect(next.admitted.map(m => m.id)).toEqual(["returning"]);
    expect(next.room.members.map(m => m.id)).toEqual(["host", "returning"]);
    expect(next.room.sessionId).toBe(current.sessionId);
    expect(next.room.queue).toEqual([]);
  });
  it("queues a mid-round arrival without touching current ready flags or roster", () => {
    const before = room();
    const next = enqueueForNextRound(before, member("new", 2));
    expect(next.members).toBe(before.members);
    expect(next.queue?.[0]).toMatchObject({ id: "new", seat: -1, ready: false, host: false });
    expect(admitReadyQueue(next).admitted).toEqual([]);
    const ready = setReady(next, "new", true);
    expect(ready.members).toBe(before.members);
    expect(ready.queue?.[0].ready).toBe(true);
    const boundary = admitReadyQueue(ready);
    expect(boundary.room.members.map(p => p.id)).toEqual(["host", "guest", "new"]);
    expect(boundary.admitted[0].seat).toBe(2);
    expect(boundary.room.queue).toEqual([]);
    expect(admitReadyQueue(boundary.room).admitted).toEqual([]);
  });
  it("waits while full and admits ready FIFO into disconnected seats at the boundary", () => {
    const full = { ...room(), maxPlayers: 2, queue: [member("first", -1), member("second", -1)] };
    expect(admitReadyQueue(full).admitted).toEqual([]);
    const left = disconnectRoomMember(full, "guest");
    expect(left.members.find(p => p.id === "guest")?.connected).toBe(false);
    const boundary = admitReadyQueue(left);
    expect(boundary.room.members.map(p => p.id)).toEqual(["host", "first"]);
    expect(boundary.admitted[0].seat).toBe(1);
    expect(boundary.room.queue?.map(p => p.id)).toEqual(["second"]);
  });
  it("skips unready arrivals, honors cancelled ready and removes disconnected queue entries", () => {
    let next = enqueueForNextRound(room(), member("first", -1));
    next = enqueueForNextRound(next, member("second", -1));
    next = setReady(next, "first", true);
    next = setReady(next, "first", false);
    next = setReady(next, "second", true);
    expect(admitReadyQueue(next).admitted.map(p => p.id)).toEqual(["second"]);
    expect(disconnectRoomMember(next, "first").queue?.map(p => p.id)).toEqual(["second"]);
  });
  it("bounds the queue, rejects other phases, and deduplicates membership", () => {
    let next = room();
    for (const id of ["one", "two", "three"]) next = enqueueForNextRound(next, member(id, -1));
    expect(enqueueForNextRound(next, member("one", -1))).toBe(next);
    expect(enqueueForNextRound(next, member("host", -1))).toBe(next);
    expect(() => enqueueForNextRound(next, member("four", -1))).toThrow("QUEUE_FULL");
    expect(() => enqueueForNextRound({ ...room(), phase: "finished" }, member("one", -1))).toThrow();
    expect(admitReadyQueue({ ...next, phase: "finished" }).admitted).toEqual([]);
  });
  it("cannot alter ready flags for players already in the active round", () => {
    expect(setReady(room(), "host", false).members).toEqual(room().members);
  });
});
