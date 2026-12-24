import { describe, expect, it } from "vitest";
import { admitQueue, disconnectRoomMember, enqueueForNextRound } from "./round-queue";
import { type RoomMember, type RoomState } from "./room";

const member = (id: string, seat: number): RoomMember => ({ id, name: id, seat, host: seat === 0, connected: true });
const room = (): RoomState => ({ code: "0427", sessionId: "session", gameId: "tank-maze", phase: "playing", minPlayers: 2, maxPlayers: 3, members: [member("host", 0), member("guest", 1)] });
describe("next-round queue", () => {
  it("admits people waiting when a finished match starts again", () => {
    const current = { ...room(), phase: "finished" as const, queue: [member("late", -1)] };
    expect(admitQueue(current).room.members.map(({ id, seat }) => [id, seat])).toEqual([["host", 0], ["guest", 1], ["late", 2]]);
  });
  it("automatically admits a Mist Herd arrival at the next boundary", () => {
    const current = { ...room(), gameId: "mist-herd", maxPlayers: 2, inLounge: true };
    const queued = enqueueForNextRound(current, member("returning", -1));
    expect(queued.members).toBe(current.members);
    expect(admitQueue(queued).admitted).toEqual([]);
    const disconnected = disconnectRoomMember(queued, "guest");
    const next = admitQueue(disconnected);
    expect(next.admitted.map(m => m.id)).toEqual(["returning"]);
    expect(next.room.members.map(m => m.id)).toEqual(["host", "returning"]);
    expect(next.room.sessionId).toBe(current.sessionId);
    expect(next.room.queue).toEqual([]);
  });
  it("queues a mid-round arrival without touching the roster, then admits it at the boundary", () => {
    const before = room();
    const next = enqueueForNextRound(before, member("new", 2));
    expect(next.members).toBe(before.members);
    expect(next.queue?.[0]).toMatchObject({ id: "new", seat: -1, host: false });
    const boundary = admitQueue(next);
    expect(boundary.room.members.map(p => p.id)).toEqual(["host", "guest", "new"]);
    expect(boundary.admitted[0].seat).toBe(2);
    expect(boundary.room.queue).toEqual([]);
    expect(admitQueue(boundary.room).admitted).toEqual([]);
  });
  it("waits while full and admits FIFO into disconnected seats at the boundary", () => {
    const full = { ...room(), maxPlayers: 2, queue: [member("first", -1), member("second", -1)] };
    expect(admitQueue(full).admitted).toEqual([]);
    const left = disconnectRoomMember(full, "guest");
    expect(left.members.find(p => p.id === "guest")?.connected).toBe(false);
    const boundary = admitQueue(left);
    expect(boundary.room.members.map(p => p.id)).toEqual(["host", "first"]);
    expect(boundary.admitted[0].seat).toBe(1);
    expect(boundary.room.queue?.map(p => p.id)).toEqual(["second"]);
  });
  it("drops people who left without admitting anyone while the queue is closed", () => {
    const next = disconnectRoomMember(enqueueForNextRound(room(), member("first", -1)), "guest");
    const closed = admitQueue(next, false);
    expect(closed.admitted).toEqual([]);
    expect(closed.room.members.map(p => p.id)).toEqual(["host"]);
    expect(closed.room.queue?.map(p => p.id)).toEqual(["first"]);
    expect(disconnectRoomMember(next, "first").queue).toEqual([]);
  });
  it("bounds the queue, rejects other phases, and deduplicates membership", () => {
    let next = room();
    for (const id of ["one", "two", "three"]) next = enqueueForNextRound(next, member(id, -1));
    expect(enqueueForNextRound(next, member("one", -1))).toBe(next);
    expect(enqueueForNextRound(next, member("host", -1))).toBe(next);
    expect(() => enqueueForNextRound(next, member("four", -1))).toThrow("QUEUE_FULL");
    expect(() => enqueueForNextRound({ ...room(), phase: "finished" }, member("one", -1))).toThrow();
    expect(admitQueue({ ...next, phase: "waiting" }).admitted).toEqual([]);
  });
});
