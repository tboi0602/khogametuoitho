import { describe, expect, it } from "vitest";
import type { Action } from "../../logic/actions";
import { rules } from "../../logic/rules";
import { selfPrediction } from "./predict-self";

const FRAME = 1000 / 60;
const players = [{ id: "a", seat: 0, name: "a" }, { id: "b", seat: 1, name: "b" }];
function freeze<T>(value: T): T {
  if (value && typeof value === "object") Object.values(value).forEach(freeze);
  return Object.freeze(value);
}

/** Guest "b" walks in a real match, `oneWay` milliseconds away from the host. */
function play(phase: "lobby" | "hide", walk: { dx: number; dz: number; jump?: boolean }, oneWay = 100) {
  const state = rules.create({ players, settings: { hide: 90, seek: 120, round: 0 }, matchId: "sync", random: () => 0 });
  if (phase === "hide") { rules.step(state, 10, 0); rules.step(state, 3.4, 0); }
  expect(state.phase).toBe(phase);
  const self = selfPrediction("b", state.config.map ?? "mansion");
  const mine = (view: ReturnType<typeof rules.getPlayerView>) => (phase === "lobby" ? view.lobby : view.dolls).find((d) => d.id === "b")!;
  // The host view shares some objects with its state, so give the guest its own copy.
  const publish = () => freeze(structuredClone(rules.getPlayerView(state, "b")));
  const toHost: Array<{ at: number; action: Action }> = [];
  const toGuest: Array<{ at: number; view: ReturnType<typeof publish> }> = [];
  let latest = publish();
  const shown: Array<{ x: number; y?: number; z: number }> = [];
  for (let frame = 0; frame < 240; frame++) {
    const now = frame * FRAME, held = frame >= 30 && frame < 90;
    const action: Action = { type: "move", dx: held ? walk.dx : 0, dz: held ? walk.dz : 0, jump: held && frame < 34 && !!walk.jump, yaw: 0, pitch: 0 };
    toHost.push({ at: now + oneWay, action });
    while (toHost.length && toHost[0].at <= now) rules.apply(state, "b", toHost.shift()!.action, now);
    rules.step(state, 1 / 60, now);
    if (frame % 3 === 0) toGuest.push({ at: now + oneWay, view: publish() });
    while (toGuest.length && toGuest[0].at <= now) {
      latest = toGuest.shift()!.view;
      self.correct(latest, oneWay * 2 / 1000 + 0.04);
    }
    self.input(action, now);
    self.step(latest, FRAME / 1000, now);
    const drawn = self.apply(latest);
    // Everyone else is drawn exactly as the host reported them.
    for (const other of (phase === "lobby" ? drawn.lobby : drawn.dolls).filter((d) => d.id !== "b"))
      expect(other).toEqual((phase === "lobby" ? latest.lobby : latest.dolls).find((d) => d.id === other.id));
    shown.push(mine(drawn));
  }
  const truth = mine(rules.getPlayerView(state, "b"));
  const steps = shown.slice(1).map((p, i) => Math.hypot(p.x - shown[i].x, p.z - shown[i].z));
  return { shown, truth, steps };
}

describe("guest self prediction", () => {
  for (const phase of ["lobby", "hide"] as const) it(`walks at once in the ${phase}, without jumps, and ends where the host has it`, () => {
    const { shown, truth, steps } = play(phase, { dx: 0, dz: -1 });
    const start = shown[29];
    expect(Math.hypot(shown[30].x - start.x, shown[30].z - start.z)).toBeGreaterThan(0.02);
    expect(Math.max(...steps)).toBeLessThan((2.85 / 60) * 2);
    expect(shown.at(-1)!.x).toBeCloseTo(truth.x, 1);
    expect(shown.at(-1)!.z).toBeCloseTo(truth.z, 1);
  });
  it("jumps at once and lands where the host lands", () => {
    const { shown, truth } = play("hide", { dx: 0, dz: 0, jump: true });
    expect(shown[31].y!).toBeGreaterThan(shown[29].y!);
    expect(shown.at(-1)!.y!).toBeCloseTo((truth as unknown as { y: number }).y, 1);
  });
});
