import { afterEach, expect, it, vi } from "vitest";
import { PairRoom } from "../../../cloudflare/pair-room";

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

type Snapshot = { round: number; view: Record<string, never> };

// One guest has a 5 second round trip. Turn-based rooms must neither drop that
// seat nor hold back the others, and must still notice a seat that vanishes.
it.each([["caro", 2], ["tien-len", 2], ["tien-len", 4], ["ve-doan-tu", 2], ["ve-doan-tu", 5]] as const)(
  "keeps a 5000 ms seat in %s with %i players", (game, count) => {
  vi.useFakeTimers();
  vi.setSystemTime(10000);
  const sockets: Socket[] = [];
  class Socket {
    readyState = 1;
    delay = 0;
    silent = false;
    closed: number[] = [];
    ends: unknown[] = [];
    missing = 0;
    seen: Snapshot[] = [];
    listeners = new Map<string, (event: { data: string }) => void>();
    accept() {}
    addEventListener(name: string, fn: (event: { data: string }) => void) { this.listeners.set(name, fn); }
    close(code: number) { this.readyState = 3; this.closed.push(code); }
    input(packet: unknown[]) {
      if (this.silent) return;
      setTimeout(() => this.listeners.get("message")?.({ data: JSON.stringify(packet) }), this.delay);
    }
    send(raw: string) {
      setTimeout(() => {
        const [kind, data] = JSON.parse(raw);
        if (kind === "ping") this.input(["pong", data]);
        if (kind === "snapshot") this.seen.push(data);
        if (kind === "end" || kind === "removed") this.ends.push(kind);
        if (kind === "status" && data.some((left: unknown) => left !== null)) this.missing++;
      }, this.delay);
    }
  }
  vi.stubGlobal("WebSocketPair", class { 0 = {}; 1 = new Socket(); constructor() { sockets.push(this[1]); } });
  vi.stubGlobal("Response", class {});
  const room = new PairRoom();
  const players = Array.from({ length: count }, (_, seat) => ({ id: `p${seat}`, name: `P${seat}`, seat }));
  for (const { seat } of players) {
    room.fetch(new Request(`https://example.org/api/pair/${game}/m/${seat}?seats=10`));
    if (seat === count - 1) sockets[seat].delay = 2500;
    // The hello itself must arrive before the five second join limit.
    sockets[seat].input(["hello", crypto.randomUUID(), 0, game === "caro" ? players : { players, settings: { choices: "1" } }]);
  }
  vi.advanceTimersByTime(40000);
  expect(sockets.map(s => [s.closed, s.ends, s.missing])).toEqual(players.map(() => [[], [], 0]));
  expect(sockets.every(s => s.seen.length > 0)).toBe(true);

  if (game === "ve-doan-tu" && count > 2) {
    const before = sockets.map(s => s.seen.length);
    sockets[0].input(["action", 1, sockets[0].seen.at(-1)!.round, { type: "op", ops: [["p", 1, 1]] }, 0]);
    vi.advanceTimersByTime(50);
    // Everyone else gets the stroke at once; only the slow seat waits.
    expect(sockets.slice(1, -1).every((s, i) => s.seen.length > before[i + 1])).toBe(true);
  }

  sockets[count - 1].silent = true;
  vi.advanceTimersByTime(12000);
  expect(sockets[count - 1].closed).toContain(4001);
});
