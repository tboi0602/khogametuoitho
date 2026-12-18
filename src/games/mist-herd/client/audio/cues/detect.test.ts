import { it, expect } from "vitest";
import { rules } from "../../../logic/rules";
import { detectCues } from "./detect";
import { footsteps } from "./footsteps";
function state() {
  return rules.create({
    matchId: "forest",
    players: ["0", "1"].map((id, seat) => ({ id, name: id, seat })),
    random: () => 0,
    settings: { soloDeer: false },
  });
}
it("does not replay hidden deer when the countdown ends", () => {
  const s = state(),
    get = () => rules.getPlayerView(s, "0");
  const old = get();
  s.actors[1].call = s.timers.call;
  s.actors[1].eating = true;
  s.hide = 0;
  expect(old.actors).toHaveLength(1);
  expect(detectCues(old, get())).toEqual([]);
  expect(footsteps()(old, get(), true)).toEqual([]);
});
it("emits actions once and only from supplied actor records", () => {
  const s = state();
  s.hide = 0;
  const a = rules.getPlayerView(s, "1"),
    b = structuredClone(a);
  b.open = true;
  b.actors[0].action = "draw";
  b.actors[1].eating = true;
  b.actors[1].calling = true;
  expect(detectCues(a, b).map((c) => c.kind)).toEqual([
    "open",
    "creak",
    "draw",
    "eat",
    "call",
  ]);
  expect(detectCues(b, b)).toEqual([]);
  const c = structuredClone(b);
  c.shot++;
  c.hit++;
  c.actors[0].action = "release";
  c.actors[1].alive = false;
  c.feedback = "Đã bắt hươu giả!";
  expect(detectCues(b, c).map((c) => c.kind)).toEqual([
    "release",
    "decoy",
    "call",
  ]);
  c.marks.push({
    id: 1,
    x: 1,
    y: 2,
    z: 3,
    yaw: 0,
    pitch: 0,
    surface: "rock",
    open: true,
  });
  expect(detectCues(b, c).some((e) => e.kind === "rock")).toBe(true);
});
it("follows night transitions, independent of actor counts", () => {
  const s = state(),
    a = rules.getPlayerView(s, "1"),
    b = structuredClone(a);
  b.night = true;
  b.change = { phase: "morph", age: 1.4, tick: 4, spot: null };
  b.actors[1].spirit = true;
  expect(detectCues(a, b).map((c) => c.kind)).toEqual([
    "roar",
    "night",
    "morph",
  ]);
});
it("emits rustle on eaten berries and hungry growl when fake deer food < 30%", () => {
  const s = state();
  s.hide = 0;
  const a = rules.getPlayerView(s, "0"),
    b = structuredClone(a);
  b.berries[0] = false;
  b.actors[1].hungry = true;
  const kinds = detectCues(a, b).map((c) => c.kind);
  expect(kinds).toContain("rustle");
  expect(kinds).toContain("hungry");
});
it.each([false, true])(
  "spaces steps by distance and plays a landing once (running=%s)",
  (running) => {
    function interval(delta: number) {
      const a = rules.getPlayerView(state(), "1"),
        b = structuredClone(a),
        steps = footsteps();
      Object.assign(b.actors[0], { moving: true, running });
      for (let i = 1; i <= 2000; i++) {
        a.actors[0].x = (i - 1) * delta;
        b.actors[0].x = i * delta;
        const events = steps(a, b, true);
        if (events.length) {
          expect(events).toHaveLength(1);
          return i * delta;
        }
      }
      throw new Error("No footstep");
    }
    const stride = interval(0.05);
    expect(stride).toBeGreaterThan(0.1);
    expect(Math.abs(interval(0.025) - stride)).toBeLessThan(0.051);
    const b = rules.getPlayerView(state(), "1"),
      steps = footsteps();
    Object.assign(b.actors[0], { moving: true, running });
    const c = structuredClone(b);
    c.actors[0].jump = 0.3;
    expect(steps(c, b, true).some((c) => c.kind === "land")).toBe(true);
    expect(steps(c, b, false)).toEqual([]);
    c.actors[0].jump = 0;
    c.actors[0].x += 8;
    expect(steps(b, c, true)).toEqual([]);
  },
);
it("plays only a splash when a deer lands in the pond", () => {
  const a = rules.getPlayerView(state(), "1");
  Object.assign(a.actors[1], { x: 30, z: -13, jump: 0.2 });
  const b = structuredClone(a);
  b.actors[1].jump = 0;
  expect(footsteps()(a, b, false).map((c) => c.kind)).toEqual(["water"]);
});

it("keeps the hunter's successful hit audible beyond spatial impact range", () => {
  const s = state();
  s.hide = 0;
  const a = rules.getPlayerView(s, "0");
  expect(a.hunter).toBe(true);
  const b = structuredClone(a);
  b.hit++;
  b.feedback = "Đã bắt hươu giả!";
  b.actors[1].alive = false;
  b.actors[1].x = 39;
  const hit = detectCues(a, b).find((c) => c.kind === "decoy");
  expect(hit?.volume).toBeGreaterThan(1);
  expect(hit?.at).toBeUndefined();
});
