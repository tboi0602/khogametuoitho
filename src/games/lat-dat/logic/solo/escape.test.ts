import { afterEach, beforeAll, expect, it } from "vitest";
import { initPhysics, RAPIER } from "../physics";
import { v3 } from "../math";
import { releaseAll } from "../ragdoll/grab";
import type { ArenaId } from "../mode";
import { soloRules, type SoloState } from "./rules";
import { soloView } from "./snapshot";
import { markAway } from "./round";

let state: SoloState;
beforeAll(() => initPhysics());
afterEach(() => state.game.world.free());

function start(map: ArenaId) {
  state = soloRules.create({
    matchId: "grabs",
    settings: { mode: "solo", target: 3, maxHp: 200, map },
    random: () => 0,
    players: ["a", "b", "c"].map((id, seat) => ({ id, name: id, seat })),
  });
  state.game.phase = "fight";
  return state.game;
}

function grab(holder = 0, side: "L" | "R" = "L", victim = 1) {
  const { world, fighters } = state.game;
  const body = fighters[victim].doll.part("chest");
  const hand = fighters[holder].doll.part(`lowerArm${side}`);
  const joint = world.createImpulseJoint(RAPIER.JointData.spherical(v3(), v3()), hand, body, true);
  fighters[holder].pilot.grips[side] = { joint, body };
}

const presses = () => soloView(state, "b").fighters[1].escapePresses;
const press = (seq: number) => soloRules.apply(state, "b", { type: "struggle", round: state.round, seq }, 0);

it.each(["sky-ruins", "coal-express", "mango-orchard", "museum-heist"] as const)(
  "requires 20 distinct presses and detaches only hands holding the player in %s", (map) => {
    const r = start(map);
    expect(presses()).toBeUndefined();
    grab();
    grab(0, "R");
    grab(2);
    grab(1, "R", 0);
    expect(presses()).toBe(0);
    expect(press(1)).toBe(true);
    expect(press(1)).toBe(false);
    for (let seq = 2; seq <= 19; seq++) {
      r.seconds += 0.16;
      expect(press(seq)).toBe(true);
    }
    expect(presses()).toBe(19);
    expect(r.fighters[0].pilot.grips.R).not.toBeNull();
    expect(press(20)).toBe(true);
    expect(presses()).toBeUndefined();
    expect(r.fighters[0].pilot.grips).toEqual({ L: null, R: null });
    expect(r.fighters[0].pilot.blocked).toEqual({ L: true, R: true });
    expect(r.fighters[2].pilot.grips.L).toBeNull();
    expect(r.fighters[1].pilot.grips.R).not.toBeNull();
    expect(press(21)).toBe(false);
  },
);

it("clears partial progress on a pause, grip release or disconnect, and ignores held items", () => {
  const r = start("sky-ruins");
  grab();
  const holder = r.fighters[0].pilot;
  holder.grips.L!.carried = true;
  expect(presses()).toBeUndefined();
  holder.grips.L!.carried = false;
  soloRules.apply(state, "b", { type: "escape", round: 1 }, 0);
  expect(presses()).toBe(1);
  r.seconds += 0.69;
  expect(presses()).toBe(1);
  r.seconds += 0.01;
  expect(presses()).toBe(0);
  press(1);
  expect(presses()).toBe(1);
  releaseAll(r.world, holder);
  soloRules.step(state, 1 / 60, 0);
  expect(presses()).toBeUndefined();
  grab();
  expect(presses()).toBe(0);
  press(2);
  markAway(r, state.people, ["b"]);
  markAway(r, state.people, []);
  expect(presses()).toBe(0);
});

it("does not use E to break scripted museum carries or escape a stun", () => {
  const r = start("museum-heist");
  grab();
  r.museum!.carries.push({ grips: [], officerId: "a", thiefId: "b", startedAt: 0 });
  expect(presses()).toBeUndefined();
  for (let seq = 1; seq <= 20; seq++) expect(press(seq)).toBe(false);
  expect(r.museum!.carries).toHaveLength(1);
  r.museum!.carries.length = 0;
  r.fighters[1].health.stunnedUntil = 1;
  expect(presses()).toBeUndefined();
  expect(press(21)).toBe(false);
  r.seconds = 1.1;
  expect(presses()).toBe(0);
});
