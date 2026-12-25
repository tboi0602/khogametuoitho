import { afterEach, expect, it, vi } from "vitest";
import { PairRoom } from "../../../cloudflare/pair-room";
import { createRelaySync } from "../../games/ve-doan-tu/client/relay/relay-sync";
import type { Op } from "../../games/ve-doan-tu/logic/canvas-ops";
import type { RelayAction, RelayView } from "../../games/ve-doan-tu/logic/relay/types";

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// The real room server and client sync, over links that delay and lose actions.
it.each([
  { mode: "relay", count: 3, rtt: 60, loss: 0 }, { mode: "relay", count: 4, rtt: 200, loss: 7 }, { mode: "relay", count: 10, rtt: 100, loss: 11 },
  { mode: "stitch", count: 2, rtt: 200, loss: 7 }, { mode: "stitch", count: 10, rtt: 100, loss: 11 },
])("plays a whole $mode match with $count players, $rtt ms RTT, losing 1 in $loss actions", ({ mode, count, rtt, loss }) => {
  const stitch = mode === "stitch";
  // Stitch: the word, then one part each, up to the four parts asked for.
  const steps = stitch ? 1 + Math.min(4, count) : count;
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
      const data = JSON.stringify(packet);
      expect(data.length).toBeLessThan(24_576);
      setTimeout(() => this.listeners.get("message")?.({ data }), rtt / 2);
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
  const views: RelayView[] = [];
  const drawings: ReadonlyMap<string, readonly Op[]>[] = [];
  const syncs = players.map((_, side) => {
    room.fetch(new Request(`https://example.org/api/pair/ve-doan-tu/m/${side}?seats=10`));
    const socket = sockets[side];
    let seq = 0;
    let round = 1;
    const sync = createRelaySync((action: RelayAction) => {
      if (++seq % loss !== 0) socket.input(["action", seq, round, action, 0]);
    });
    socket.receive = ([kind, data]) => {
      if (kind === "ping") socket.input(["pong", data]);
      if (kind === "snapshot") {
        const snapshot = data as { round: number; view: RelayView };
        round = snapshot.round;
        views[side] = snapshot.view;
        drawings[side] = sync.receive(snapshot.view);
      }
    };
    socket.input(["hello", crypto.randomUUID(), 0, { players, settings: { mode, parts: 4 } }]);
    return sync;
  });
  vi.advanceTimersByTime(1000);

  const made = new Map<string, Op[]>();
  for (let step = 0; step < steps; step++) {
    expect(views.map((v) => v.step)).toEqual(players.map(() => step));
    if (views[0].phase === "guess") {
      // Each guesser holds the complete drawing of the player before them.
      vi.advanceTimersByTime(8000);
      views.forEach((v, side) => expect(drawings[side].get(v.picture!.id)).toEqual(made.get(v.picture!.id)));
    }
    if (stitch && step > 1) {
      // Each drawer holds everything needed to show the strip above the board.
      vi.advanceTimersByTime(8000);
      views.forEach((v, side) => {
        expect(v.above!.length).toBeGreaterThan(0);
        v.above!.forEach(({ id }) => expect(drawings[side].get(id)).toEqual(made.get(id)));
      });
    }
    views.forEach((v, side) => {
      if (v.phase !== "draw") return syncs[side].submitText(`từ ${step} ${side}`);
      const ops: Op[] = [["b", "pen", 0, 8, side, step]];
      if (side % 2) ops.push(["f", 4, side, step]);
      for (let i = 0; i < 60; i++) ops.push(["p", ...Array.from({ length: 128 }, (_, n) => (n * i) % 40)]);
      made.set(`${(side - (stitch ? step - 1 : step) + steps * count) % count}:${step}`, ops);
      syncs[side].draw(ops);
      syncs[side].finishDrawing(0);
    });
    vi.advanceTimersByTime(12_000);
  }
  expect(views.map((v) => v.phase)).toEqual(players.map(() => "recap"));
  // Jump to the album at once: everything left must still arrive after the end.
  while (views[0].phase !== "final") {
    sockets[0].input(["action", 100_000 + Date.now(), steps, { type: "finish" }, 0]);
    vi.advanceTimersByTime(1000);
  }
  vi.advanceTimersByTime(40_000);
  for (const [side, view] of views.entries()) {
    expect(view.recap!.chains.every((c) => c.entries.length === steps)).toBe(true);
    expect(drawings[side].size).toBe(made.size);
    for (const [id, ops] of made) expect(drawings[side].get(id)).toEqual(ops);
  }
  expect(sockets.map((s) => s.closed)).toEqual(players.map(() => []));
  syncs.forEach((s) => s.dispose());
});
