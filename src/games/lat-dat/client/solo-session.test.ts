import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { createGameRuntime } from "@/core/game/runtime";
import { createLocalTransportPair } from "@/core/network/local-adapter";
import { defaultLook } from "../logic/look";
import { initPhysics, RAPIER } from "../logic/physics";
import { v3 } from "../logic/math";
import { soloRules } from "../logic/solo/rules";
import type { SoloView } from "../logic/solo/snapshot";
import { startSolo } from "./solo-session";

const draw = vi.hoisted(() => vi.fn<(view: SoloView, ...args: unknown[]) => void>());
vi.mock("./rendering/assets/models", () => ({ loadDollMesh: async () => ({}) }));
vi.mock("./rendering/solo-renderer", () => ({
  soloRenderer: () => ({
    stats: { quality: "low" },
    render: draw,
    resize() {},
    dispose() {},
    portraits: () => new Map(),
  }),
}));

beforeAll(() => initPhysics());
afterEach(() => {
  draw.mockReset();
  vi.unstubAllGlobals();
});

it.each(["sky-ruins", "mango-orchard", "coal-express"] as const)("enables guest controls after first draw, counts escape presses and keeps input live after a win on %s", async map => {
  const [a, b] = createLocalTransportPair();
  a.sendTo = (_, packet) => a.send(packet);
  const players = [
    { id: "a", name: "An", seat: 0 },
    { id: "b", name: "Bình", seat: 1 },
  ];
  const settings = { mode: "solo", target: 3, maxHp: 500, map } as const;
  const match = { players, sessionId: "room", matchId: "match" };
  const host = createGameRuntime({
    ...match,
    settings,
    mode: "host",
    playerId: "a",
    transport: a,
    rules: soloRules,
    random: () => 0.5,
    publicView: map !== "mango-orchard",
    replaceable: true,
    onView() {},
  });
  const look = { ...defaultLook(), hat: 5, shirt: 3 };
  const order: string[] = [];
  draw.mockImplementation(() => {
    order.push("draw");
  });
  const lock = vi.fn(),
    error = vi.fn();
  let tick: FrameRequestCallback | undefined;
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("Element", class {});
  vi.stubGlobal("document", new EventTarget());
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    tick = cb;
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  const canvas = Object.assign(new EventTarget(), { clientWidth: 0, clientHeight: 590 });
  const game = startSolo(
    canvas as HTMLCanvasElement,
    canvas as HTMLCanvasElement,
    () => ({ ...match, seed: 1, mode: "guest", playerId: "b", transport: b, options: { look }, onExit() {} }),
    settings,
    {
      state: () => order.push("hud"),
      loaded: () => order.push("loaded"),
      lock,
      error,
      perf() {},
    },
  );
  try {
    await vi.waitFor(() => expect(tick).toBeDefined());
    game.resume();
    expect(lock).not.toHaveBeenCalled();
    const now = performance.now();
    canvas.clientWidth = 900;
    tick!(now);
    expect(order).toEqual([]);
    canvas.clientWidth = 0;
    host.publish();
    await Promise.resolve();
    tick!(now + 50);
    expect(order).toEqual([]);
    canvas.clientWidth = 900;
    tick!(now + 100);
    expect(error).not.toHaveBeenCalled();
    expect(order).toEqual(["draw", "hud", "loaded"]);
    expect(draw.mock.calls[0][0].scores[1].look).toEqual(look);
    tick!(now + 150);
    expect(order.filter((x) => x === "loaded")).toHaveLength(1);
    game.resume();
    expect(lock).toHaveBeenCalledWith(true);
    // The room transport normally tags incoming actions with the guest's identity.
    const send = b.send.bind(b);
    b.send = (packet) => send({ ...(packet as object), senderId: "b" });
    const r = host.state!.game;
    r.phase = "fight";
    const [holder, guest] = r.fighters;
    const body = guest.doll.part("chest");
    const joint = r.world.createImpulseJoint(
      RAPIER.JointData.spherical(v3(), v3()), holder.doll.part("lowerArmR"), body, true,
    );
    holder.pilot.grips.R = { joint, body };
    host.state!.tick += 6;
    host.publish();
    await Promise.resolve();
    tick!(now + 300);
    expect(draw.mock.lastCall?.[0].fighters[1].escapePresses).toBe(0);
    expect(draw.mock.lastCall?.[0].phase).toBe("fight");
    expect(lock).toHaveBeenLastCalledWith(true);
    const sent = vi.spyOn(b, "send");
    const key = (repeat = false) =>
      window.dispatchEvent(Object.assign(new Event("keydown"), { code: "KeyE", key: "e", repeat }));
    key();
    for (let n = 0; n < 25; n++) key(true);
    await Promise.resolve();
    expect(sent).toHaveBeenCalledTimes(1);
    expect(sent.mock.calls[0][0]).toMatchObject({ payload: { type: "struggle", round: 1 } });
    expect(guest.ack).toBeGreaterThan(0);
    expect(guest.struggle?.count).toBe(1);
    for (let n = 0; n < 18; n++) key();
    await Promise.resolve();
    expect(guest.struggle?.count).toBe(19);
    expect(holder.pilot.grips.R).not.toBeNull();
    key();
    await Promise.resolve();
    expect(holder.pilot.grips.R).toBeNull();
    expect(guest.struggle).toBeUndefined();
    if (map === "coal-express") {
      guest.out = { cause: "fall", by: "", at: r.seconds };
      host.state!.tick += 6;
      host.publish();
      await Promise.resolve();
      window.dispatchEvent(Object.assign(new Event("keydown"), { code: "KeyW" }));
      tick!(now + 400);
      await Promise.resolve();
      expect(draw.mock.lastCall?.[4]).toMatchObject({ mz: 1 });
      expect(guest.pilot.input.mz).toBe(0);
      window.dispatchEvent(Object.assign(new Event("keyup"), { code: "KeyW" }));
      guest.out = null;
      host.state!.tick += 6;
      host.publish();
      await Promise.resolve();
      tick!(now + 450);
      expect(draw.mock.lastCall?.[4]).toBeUndefined();
    }
    r.phase = "done";
    r.remaining = 8;
    host.state!.tick += 6;
    host.publish();
    await Promise.resolve();
    window.dispatchEvent(Object.assign(new Event("keydown"), { code: "KeyW" }));
    tick!(now + 500);
    await Promise.resolve();
    expect(draw.mock.lastCall?.[0].phase).toBe("done");
    expect(guest.pilot.input.mz).toBe(1);
    window.dispatchEvent(Object.assign(new Event("keyup"), { code: "KeyW" }));
    tick!(now + 550);
    await Promise.resolve();
    expect(guest.pilot.input.mz).toBe(0);
  } finally {
    game.dispose();
    host.dispose();
    host.state!.game.world.free();
    a.close();
    b.close();
  }
});
