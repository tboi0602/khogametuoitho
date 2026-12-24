import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { createGameRuntime } from "@/core/game/runtime";
import type { Transport } from "@/core/network/transport";
import { initPhysics } from "../logic/physics";
import { disposeState, latDatRules, type View, type State, type Settings } from "../logic/rules";
import type { Action } from "../logic/actions";
import { course } from "../logic/levels/courses";
import { progress } from "../logic/levels/progress";
import { latestSave, progressWriter } from "./progress-store";
import { snapshotBuffer } from "./rendering/interpolation";
import { inputSender } from "./controls/input-sender";

beforeAll(() => initPhysics());
afterEach(() => vi.unstubAllGlobals());

function storage() {
  const data: Record<string, string> = {};
  vi.stubGlobal(
    "localStorage",
    Object.assign(data, {
      getItem: (k: string) => data[k] ?? null,
      setItem: (k: string, v: string) => {
        data[k] = v;
      },
      removeItem: (k: string) => {
        delete data[k];
      },
    }),
  );
}

it.each([2, 3, 4])("restores only a checkpoint received by a guest in a room of %i", (n) => {
  storage();
  const level = course("relay");
  const players = Array.from({ length: n }, (_, seat) => ({ seat, name: "Bạn", id: String(seat) }));
  const inbox: Record<string, (data: unknown) => void> = {};
  const packets: unknown[] = [];
  function transport(id: string): Transport {
    return {
      status: "connected",
      subscribe(fn) {
        inbox[id] = fn;
        return () => {
          delete inbox[id];
        };
      },
      subscribeStatus: () => () => {},
      close() {},
      send(data) {
        inbox["0"]({ ...(data as object), senderId: id });
      },
      sendTo(pid, data) {
        if (pid === "1") packets.push(JSON.parse(JSON.stringify(data)));
      },
    };
  }
  const shared = {
    rules: latDatRules,
    players,
    settings: { map: level.id },
    matchId: "original",
    sessionId: "s",
    random: Math.random,
  };
  const host = createGameRuntime<State, Action, View, Settings>({
    ...shared,
    mode: "host",
    playerId: "0",
    transport: transport("0"),
    onView: () => {},
  });
  const warn = vi.fn();
  const buffer = snapshotBuffer();
  const save = progressWriter(level, "original", warn);
  const guest = createGameRuntime<State, Action, View, Settings>({
    ...shared,
    mode: "guest",
    playerId: "1",
    transport: transport("1"),
    onView(v) {
      save(v);
      buffer.push(v, v.tick * 16);
    },
  });
  try {
    for (const packet of packets.splice(0)) inbox["1"](packet);
    expect(latestSave(level)).toBeNull();
    const s = host.state!;
    s.checkpoint = 1;
    s.latches.mill.locked = true;
    host.step(1 / 60, 16);
    host.publish();
    const first = packets.shift();
    inbox["1"](first);
    expect(latestSave(level)?.checkpoint).toBe(1);
    s.checkpoint = 2;
    host.step(1 / 60, 32);
    host.publish();
    // A delayed older packet cannot overwrite progress. Lose the pending newer one.
    inbox["1"](first);
    expect(buffer.latest()?.checkpoint).toBe(1);
    const next = latDatRules.create({ ...shared, matchId: "new", settings: { map: level.id, resume: latestSave(level)! } });
    expect(next.checkpoint).toBe(1);
    expect(next.latches.mill.locked).toBe(true);
    expect(next.racers.every((r) => !r.pilot.grips.L && !r.pilot.grips.R)).toBe(true);
    disposeState(next);
    expect(warn).not.toHaveBeenCalled();
    save({ ...buffer.latest()!, phase: "done" });
    expect(latestSave(level)).toBeNull();
  } finally {
    guest.dispose();
    host.dispose();
    disposeState(host.state!);
  }
});

it("reports blocked storage and ignores incomplete lock state", () => {
  const level = course("relay");
  const warn = vi.fn(),
    save = progressWriter(level, "m", warn);
  const snapshot = { ...progress(level, 1), latches: {}, phase: "play" } as const;
  save({ ...snapshot, latches: {} });
  expect(warn).not.toHaveBeenCalled();
  vi.stubGlobal("localStorage", {
    setItem() {
      throw new Error("blocked");
    },
  });
  save({ ...snapshot, latches: { mill: { locked: true, near: false, far: false, held: 0 } } });
  expect(warn).toHaveBeenCalledOnce();
});

it("sends tap edges immediately within a single 33 ms window", () => {
  const send = vi.fn(),
    push = inputSender(send);
  const input = { type: "input", mx: 0, mz: 0, yaw: 0, pitch: 0, l: false, r: false, j: false } as const;
  push(input, 0);
  push({ ...input, l: true }, 5);
  push(input, 12);
  expect(send.mock.calls.map(([a]) => [a.seq, a.l])).toEqual([
    [1, false],
    [2, true],
    [3, false],
  ]);
});
