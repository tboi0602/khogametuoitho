import { afterEach, expect, it, vi } from "vitest";
import { PairRoom } from "../../../cloudflare/pair-room";
import type { View } from "../../games/tron-trong-tranh/logic/rules";

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it.each(["again", "lounge"])("broadcasts %s from the results screen to both seats", action => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  const sockets: Socket[] = [];
  class Socket {
    readyState = 1;
    views: View[] = [];
    closed = false;
    listeners = new Map<string, (event: { data: string }) => void>();
    accept() {}
    close() { this.closed = true; }
    addEventListener(name: string, fn: (event: { data: string }) => void) { this.listeners.set(name, fn); }
    input(packet: unknown[]) { this.listeners.get("message")?.({ data: JSON.stringify(packet) }); }
    send(raw: string) {
      const [kind, data] = JSON.parse(raw);
      if (kind === "ping") this.input(["pong", data]);
      if (kind === "snapshot") this.views.push(data.view);
    }
  }
  vi.stubGlobal("WebSocketPair", class {
    0 = {};
    1 = new Socket();
    constructor() { sockets.push(this[1]); }
  });
  vi.stubGlobal("Response", class {});
  const room = new PairRoom();
  const players = [0, 1].map(seat => ({ id: `p${seat}`, name: `P${seat}`, seat }));
  for (const { seat } of players) {
    room.fetch(new Request(`https://example.org/api/pair/tron-trong-tranh/m/${seat}?seats=6`));
    sockets[seat].input(["hello", crypto.randomUUID(), 0, { players, settings: {} }]);
  }
  // Let the synchronization deadline end the round without browser rendering.
  for (let i = 0; i < 600 && sockets[0].views.at(-1)?.phase !== "end"; i++) vi.advanceTimersByTime(1000);
  expect(sockets[0].views.at(-1)?.phase).toBe("end");
  const before = sockets.map(s => s.views.length);
  sockets[1].input(["action", 1, 1, { type: action }]);
  for (const [i, socket] of sockets.entries()) {
    expect(socket.closed).toBe(false);
    expect(socket.views).toHaveLength(before[i] + 1);
    expect(socket.views.at(-1)).toMatchObject(action === "again" ? { again: ["p1"] } : { loungeRequested: true });
  }
  // Repeated votes must not generate extra broadcasts.
  sockets[1].input(["action", 2, 1, { type: action }]);
  expect(sockets.map(s => s.views.length)).toEqual(before.map(n => n + 1));
  if (action === "again") {
    sockets[0].input(["action", 1, 1, { type: "again" }]);
    for (const socket of sockets) expect(socket.views.at(-1)?.again).toEqual(["p1", "p0"]);
  }
});
