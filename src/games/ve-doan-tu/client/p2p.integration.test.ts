import { afterEach, expect, it, vi } from "vitest";
import { createGameRuntime } from "@/core/game/runtime";
import type { Transport } from "@/core/network/transport";
import { veDoanTuRules } from "../logic/rules";
import { DEFAULT_RULES } from "../logic/settings";
import type { View } from "../logic/types";
import { createViewSync } from "./view-sync";

// The connection type is read when the module loads.
vi.hoisted(() => { process.env.NEXT_PUBLIC_MATCH_TRANSPORT = "p2p"; });

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it.each([30, 200, 3200])("plays both seats and rematches over the same P2P link at %i ms RTT", rtt => {
  vi.useFakeTimers();
  const socket = vi.fn();
  vi.stubGlobal("WebSocket", socket);
  const players = ["Minh", "Lan"].map((name, seat) => ({ id: String(seat), name, seat }));
  const listeners = [0, 1].map(() => new Set<(packet: unknown) => void>());
  const links = players.map((_, seat): Transport => {
    const send = (packet: unknown) => {
      const received = { ...structuredClone(packet as object), senderId: String(seat) };
      setTimeout(() => listeners[1 - seat].forEach(fn => fn(received)), rtt / 2);
    };
    return {
      status: "connected", send, sendTo: (_, packet) => send(packet),
      subscribe(fn) { listeners[seat].add(fn); return () => listeners[seat].delete(fn); },
      subscribeStatus: () => () => {}, close() {},
    };
  });
  for (const matchId of ["first", "rematch"]) {
    const views: View[] = [];
    const counts: number[] = [];
    const rules = { ...DEFAULT_RULES, rounds: 1, choices: "1" as const };
    function mount(seat: number) {
      const sync = createViewSync(action => runtime.dispatch(action));
      const runtime = createGameRuntime({
        group: { game: "ve-doan-tu", settings: rules },
        rules: veDoanTuRules, mode: seat ? "guest" : "host", matchId, sessionId: "room",
        players, playerId: String(seat), transport: links[seat], replaceable: "cumulative",
        random: () => 0,
        settings: {
          rules, now: () => performance.now(),
          pool: seat ? [] : [{ t: "con mèo", c: "dong-vat", l: 1 }, { t: "con chó", c: "dong-vat", l: 1 }],
        },
        onView(view) { views[seat] = view; counts[seat] = sync.receive(view).ops.length; },
      });
      return { runtime, sync };
    }
    // The host might still be loading the word bank when P2 asks to sync.
    const guest = mount(1);
    vi.advanceTimersByTime(1100);
    const host = mount(0);
    const seats = [host, guest];
    vi.advanceTimersByTime(rtt + 150);
    expect(host.runtime.state).toBeTruthy();
    expect(guest.runtime.state).toBeNull();
    for (const drawer of [0, 1]) {
      const other = 1 - drawer;
      expect(views[drawer].drawerId).toBe(String(drawer));
      expect(views[other].word).toBeNull();
      expect(counts).toEqual([0, 0]);
      for (let i = 0; i < 30; i++) {
        seats[drawer].runtime.dispatch({ type: "op", ops: [["p", 1, 1]] });
        vi.advanceTimersByTime(32);
      }
      vi.advanceTimersByTime(rtt + 150);
      expect(counts).toEqual([30, 30]);
      seats[other].runtime.dispatch({ type: "guess", text: views[drawer].word! });
      vi.advanceTimersByTime(rtt + 150);
      expect(views.map(v => v.phase)).toEqual(["reveal", "reveal"]);
      vi.advanceTimersByTime(6100);
      host.runtime.step(0, performance.now());
      vi.advanceTimersByTime(rtt + 150);
    }
    expect(views.map(v => v.phase)).toEqual(["final", "final"]);
    expect(views[0].players).toEqual(views[1].players);
    for (const { runtime, sync } of seats) { runtime.dispose(); sync.dispose(); }
    expect(listeners.map(s => s.size)).toEqual([0, 0]);
  }
  expect(socket).not.toHaveBeenCalled();
});
