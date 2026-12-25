import { afterEach, expect, it, vi } from "vitest";
import { PairRoom } from "../../../cloudflare/pair-room";
import { createViewSync } from "../../games/ve-doan-tu/client/view-sync";
import type { Action, View } from "../../games/ve-doan-tu/logic/types";

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// Exercise the real room handler and client delta sync over delayed sockets.
it.each([2, 4, 6, 10].flatMap(count => [60, 100, 200].map(rtt => ({ count, rtt }))))(
  "keeps $count players connected at $rtt ms RTT while drawing and guessing", ({ count, rtt }) => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  const sockets: Socket[] = [];
  class Socket {
    readyState = 1;
    closed: number[] = [];
    listeners = new Map<string, (event: { data: string }) => void>();
    receive: (packet: unknown[]) => void = () => {};
    accept() {}
    addEventListener(name: string, fn: (event: { data: string }) => void) { this.listeners.set(name, fn); }
    send(data: string) { setTimeout(() => this.receive(JSON.parse(data)), rtt / 2); }
    close(code: number) { this.readyState = 3; this.closed.push(code); }
    input(packet: unknown[]) {
      setTimeout(() => this.listeners.get("message")?.({ data: JSON.stringify(packet) }), rtt / 2);
    }
  }
  vi.stubGlobal("WebSocketPair", class {
    0 = {};
    1 = new Socket();
    constructor() { sockets.push(this[1]); }
  });
  vi.stubGlobal("Response", class {});
  const room = new PairRoom();
  const players = Array.from({ length: count }, (_, seat) => ({ id: `p${seat}`, name: `P${seat}`, seat }));
  const peak = players.map(() => 0);
  const traffic = players.map(() => new Map<number, number>());
  const received = players.map(() => 0);
  const lengths = players.map(() => 0);
  const actions: ((action: Action) => void)[] = [];
  const syncs = players.map((_, side) => {
    room.fetch(new Request(`https://example.org/api/pair/ve-doan-tu/m/${side}?seats=10`));
    const socket = sockets[side];
    let seq = 0;
    let round = 1;
    const send = (packet: unknown[]) => {
      const second = Math.floor(Date.now() / 1000);
      const count = (traffic[side].get(second) ?? 0) + 1;
      traffic[side].set(second, count);
      peak[side] = Math.max(peak[side], count);
      socket.input(packet);
    };
    const dispatch = (action: Action) => send(["action", ++seq, round, action]);
    actions.push(dispatch);
    const sync = createViewSync(dispatch);
    socket.receive = ([kind, data]) => {
      if (kind === "ping") send(["pong", data]);
      if (kind === "snapshot") {
        const snapshot = data as { round: number; view: View };
        round = snapshot.round;
        received[side]++;
        lengths[side] = sync.receive(snapshot.view).ops.length;
      }
    };
    send(["hello", crypto.randomUUID(), 0, { players, settings: { choices: "1" } }]);
    if (side === 0) {
      vi.advanceTimersByTime(rtt);
      expect(received[0]).toBe(1);
      dispatch({ type: "op", ops: [["p", 1, 1]] });
      vi.advanceTimersByTime(rtt);
      expect(lengths[0]).toBe(1);
    }
    return sync;
  });
  vi.advanceTimersByTime(1000);
  // Three seconds of strokes at the actual board's 40 ms flush cadence.
  for (let i = 0; i < 75; i++) {
    actions[0]({ type: "op", ops: [["p", 1, 1]] });
    if (i % 15 === 0) actions.slice(1).forEach(dispatch => dispatch({ type: "guess", text: "zzzz-test" }));
    vi.advanceTimersByTime(40);
  }
  vi.advanceTimersByTime(1500);
  expect(lengths).toEqual(players.map(() => 76));
  expect(Math.max(...peak)).toBeLessThanOrEqual(40);
  const before = [...received];
  vi.advanceTimersByTime(3000);
  expect(received.map((n, i) => n - before[i])).toEqual(players.map(() => 3));
  expect(sockets.map(s => s.closed)).toEqual(players.map(() => []));
  syncs.forEach(s => s.dispose());
});
