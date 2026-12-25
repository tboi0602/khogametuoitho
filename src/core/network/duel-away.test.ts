import { afterEach, expect, it, vi } from "vitest";
import { PairRoom } from "../../../cloudflare/pair-room";

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

class Socket {
  readyState = 1;
  seen: Array<{ revision: number }> = [];
  waiting: number[][] = [];
  listeners = new Map<string, (event: { data: string }) => void>();
  accept() {}
  addEventListener(name: string, fn: (event: { data: string }) => void) { this.listeners.set(name, fn); }
  close() { this.readyState = 3; }
  input(packet: unknown[]) { this.listeners.get("message")?.({ data: JSON.stringify(packet) }); }
  send(raw: string) {
    const [kind, data, , away] = JSON.parse(raw);
    // Answer at once: queued work does not run while fake timers are advanced in one go.
    if (kind === "ping") this.input(["pong", data]);
    if (kind === "snapshot") this.seen.push(data);
    if (kind === "status") this.waiting.push(away);
  }
}

it.each([["caro", 2], ["tien-len", 3]] as const)("tells %s players who is away and keeps the others going", async (game, count) => {
  vi.useFakeTimers();
  vi.setSystemTime(10000);
  const sockets: Socket[] = [];
  vi.stubGlobal("WebSocketPair", class { 0 = {}; 1 = new Socket(); constructor() { sockets.push(this[1]); } });
  vi.stubGlobal("Response", class {});
  const room = new PairRoom();
  const players = Array.from({ length: count }, (_, seat) => ({ id: `p${seat}`, name: `P${seat}`, seat }));
  for (const { seat } of players) {
    room.fetch(new Request(`https://example.org/api/pair/${game}/m/${seat}?seats=10`));
    sockets[seat].input(["hello", crypto.randomUUID(), 0, game === "caro" ? players : { players, settings: {} }]);
  }
  sockets[count - 1].listeners.get("close")!({ data: "" });
  expect(sockets[0].waiting.at(-1)).toEqual([count - 1]);
  // Long past the old twenty second limit: no forfeit, and the seat takes its player back.
  vi.advanceTimersByTime(60000);
  expect(sockets[0].readyState).toBe(1);
  if (game !== "caro") return;
  // The connected player is still heard while the other is away.
  const before = sockets[0].seen.length;
  const round = (sockets[0].seen.at(-1) as unknown as { round: number }).round;
  sockets[0].input(["action", 1, round, { type: "surrender", round }]);
  expect(sockets[0].seen.length).toBeGreaterThan(before);
});

it("starts drawing on the first connection and admits late players without restarting", () => {
  vi.useFakeTimers();
  vi.setSystemTime(10000);
  const sockets: Socket[] = [];
  vi.stubGlobal("WebSocketPair", class { 0 = {}; 1 = new Socket(); constructor() { sockets.push(this[1]); } });
  vi.stubGlobal("Response", class {});
  const room = new PairRoom();
  const players = [0, 1, 2].map((seat) => ({ id: `p${seat}`, name: `P${seat}`, seat }));
  const join = (seat: number) => {
    room.fetch(new Request(`https://example.org/api/pair/ve-doan-tu/m/${seat}?seats=10`));
    sockets.at(-1)!.input(["hello", crypto.randomUUID(), 0, { players, settings: {} }]);
  };
  join(0);
  expect(sockets[0].seen.length).toBeGreaterThan(0);
  expect(sockets[0].waiting.at(-1)).toEqual([1, 2]);
  join(1);
  expect(sockets[1].seen.length).toBeGreaterThan(0);
  expect(sockets[0].waiting.at(-1)).toEqual([2]);
  const revision = sockets[0].seen.at(-1)!.revision;
  vi.advanceTimersByTime(11000);
  expect(sockets[0].seen.at(-1)!.revision).toBeGreaterThan(revision);
  expect(sockets[0].waiting.at(-1)).toEqual([2]);
  join(2);
  expect(sockets[2].seen.at(-1)!.revision).toBe(sockets[0].seen.at(-1)!.revision);
  expect(sockets[0].waiting.at(-1)).toEqual([]);
});
