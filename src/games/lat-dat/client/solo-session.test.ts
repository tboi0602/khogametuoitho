import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { createGameRuntime } from "@/core/game/runtime";
import { createLocalTransportPair } from "@/core/network/local-adapter";
import { defaultLook } from "../logic/look";
import { initPhysics } from "../logic/physics";
import { soloRules } from "../logic/solo/rules";
import type { SoloView } from "../logic/solo/snapshot";
import { startSolo } from "./solo-session";

const draw = vi.hoisted(() => vi.fn<(view: SoloView) => void>());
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

it("waits for the first guest snapshot, a sized canvas and the first draw before allowing start", async () => {
  const [a, b] = createLocalTransportPair();
  a.sendTo = (_, packet) => a.send(packet);
  const players = [
    { id: "a", name: "An", seat: 0 },
    { id: "b", name: "Bình", seat: 1 },
  ];
  const settings = { mode: "solo", target: 3, maxHp: 500, map: "sky-ruins" } as const;
  const match = { players, sessionId: "room", matchId: "match" };
  const host = createGameRuntime({
    ...match,
    settings,
    mode: "host",
    playerId: "a",
    transport: a,
    rules: soloRules,
    random: () => 0.5,
    publicView: true,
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
  } finally {
    game.dispose();
    host.dispose();
    host.state!.game.world.free();
    a.close();
    b.close();
  }
});
