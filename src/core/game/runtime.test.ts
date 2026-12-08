import { describe, expect, it, vi } from "vitest";
import { createGameRuntime } from "./runtime";
import type { GameRules } from "./contracts";
import type { Transport } from "../network/transport";

const players = ["host", "guest", "other"].map((id, seat) => ({ id, seat, name: id }));
function channel() {
  const listeners = new Set<(message: unknown) => void>();
  const transport: Transport = {
    status: "connected", send: vi.fn(), sendTo: vi.fn(), close: vi.fn(),
    subscribe(fn) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    subscribeStatus() { return () => {}; },
  };
  return { transport, receive: (message: unknown) => listeners.forEach((fn) => fn(message)) };
}
const rules: GameRules<{ count: number }, number, { count: number; secret: string }, object> = {
  mode: "turn-based", create: () => ({ count: 0 }),
  parseAction: (raw) => typeof raw === "number" && Number.isFinite(raw) ? raw : null,
  apply(state, _id, action) { state.count += action; return true; },
  getPlayerView: (state, id) => ({ count: state.count, secret: id }), getResult: () => null,
};
const base = { players, matchId: "m", sessionId: "s", settings: {}, random: Math.random };
const message = (extra: object) => ({ protocol: 2, sessionId: "s", matchId: "m", type: "GAME_ACTION", senderId: "guest", payload: 2, ...extra });

describe("shared game runtime", () => {
  it("admits a new round roster without resetting state and rejects departed actors", () => {
    const { transport, receive } = channel();
    const runtime = createGameRuntime({ ...base, rules, transport, mode: "host", playerId: "host", onView: vi.fn() });
    receive(message({}));
    runtime.setPlayers([players[0], { id: "new", seat: 1, name: "New" }]);
    receive(message({ senderId: "guest" }));
    expect(runtime.state?.count).toBe(2);
    receive(message({ senderId: "new", payload: 3 }));
    expect(runtime.state?.count).toBe(5);
    expect(transport.sendTo).toHaveBeenCalledWith("new", expect.objectContaining({ payload: expect.objectContaining({ view: { count: 5, secret: "new" } }) }));
    runtime.dispose();
  });
  it("applies generic turn actions and sends each player only their own view", () => {
    const { transport, receive } = channel();
    const runtime = createGameRuntime({ ...base, rules, transport, mode: "host", playerId: "host", onView: vi.fn() });
    receive(message({}));
    expect(runtime.state?.count).toBe(2);
    expect(transport.send).not.toHaveBeenCalled();
    expect(transport.sendTo).toHaveBeenCalledWith("guest", expect.objectContaining({ payload: { seq: 2, view: { count: 2, secret: "guest" } } }));
    expect(transport.sendTo).toHaveBeenCalledWith("other", expect.objectContaining({ payload: { seq: 2, view: { count: 2, secret: "other" } } }));
    runtime.dispose();
  });
  it("rejects wrong sessions, matches, senders and invalid actions, and unsubscribes", () => {
    const { transport, receive } = channel();
    const runtime = createGameRuntime({ ...base, rules, transport, mode: "host", playerId: "host", onView: vi.fn() });
    for (const extra of [{ sessionId: "old" }, { matchId: "old" }, { senderId: "stranger" }, { senderId: "host" }, { payload: {} }]) receive(message(extra));
    expect(runtime.state?.count).toBe(0);
    runtime.dispose();
    receive(message({}));
    expect(runtime.state?.count).toBe(0);
  });
  it("requests an initial snapshot, dispatches actions and ignores stale snapshots", () => {
    const { transport, receive } = channel();
    const onView = vi.fn();
    const runtime = createGameRuntime({ ...base, rules, transport, mode: "guest", playerId: "guest", onView });
    expect(runtime.state).toBeNull();
    expect(transport.send).toHaveBeenCalledWith(expect.objectContaining({ type: "GAME_SYNC" }));
    runtime.dispatch(3);
    expect(transport.send).toHaveBeenCalledWith(expect.objectContaining({ type: "GAME_ACTION", payload: 3 }));
    receive(message({ type: "GAME_STATE", payload: { seq: 2, view: { count: 3, secret: "guest" } } }));
    receive(message({ type: "GAME_STATE", payload: { seq: 1, view: {} } }));
    expect(onView).toHaveBeenCalledTimes(1);
    runtime.dispose();
  });
  it("steps realtime rules and executes turn deadlines", () => {
    const realtime = createGameRuntime({ ...base, rules: { ...rules, mode: "realtime", step: (state, dt) => { state.count += dt; } }, mode: "local", playerId: "host", onView: vi.fn() });
    realtime.step(0.5, 10);
    expect(realtime.state?.count).toBe(0.5);
    realtime.dispose();
    const turn = createGameRuntime({ ...base, rules: { ...rules, mode: "turn-based", getNextDeadline: (state) => state.count === 0 ? 10 : null, onDeadline: (state) => { state.count++; } }, mode: "local", playerId: "host", onView: vi.fn() });
    turn.step(0, 9);
    expect(turn.state?.count).toBe(0);
    turn.step(0, 10);
    expect(turn.state?.count).toBe(1);
    turn.dispose();
  });
});
