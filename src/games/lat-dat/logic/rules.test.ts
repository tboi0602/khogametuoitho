import { cloudIsle as original } from "./levels/cloud-isle";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { initPhysics } from "./physics";
import { v3 } from "./math";
import { createState, disposeState, latDatRules, removeRacer, type State } from "./rules";
import { placeRagdoll } from "./ragdoll/body";
import { STAND_HEIGHT } from "./ragdoll/anatomy";

beforeAll(() => initPhysics());

const players = (n: number) => Array.from({ length: n }, (_, seat) => ({ id: "p" + seat, name: "Người " + seat, seat }));
let state: State | null = null;
afterEach(() => { if (state) disposeState(state); state = null; });

function start(n = 2) {
  // Regression coverage of the original ledges and shared kit gate.
  state = createState("m", players(n), original);
  return state;
}
function run(s: State, seconds: number) {
  for (let i = 0; i < seconds * 60; i++) latDatRules.step(s, 1 / 60, i);
}

describe("Lật Đật rules", () => {
  it("spawns every player standing on the first island", () => {
    const s = start(4);
    run(s, 3);
    for (const racer of s.racers) {
      const p = racer.doll.part("pelvis").translation();
      expect(Math.abs(p.y - STAND_HEIGHT)).toBeLessThan(0.2);
    }
    expect(s.checkpoint).toBe(0);
  });

  it("respawns a fallen doll at the latest checkpoint", () => {
    const s = start(1);
    const racer = s.racers[0];
    placeRagdoll(racer.doll, v3(0, 0.1, 10), 0);
    run(s, 0.5);
    expect(s.checkpoint).toBe(1);
    placeRagdoll(racer.doll, v3(0, -30, 10), 0);
    run(s, 1);
    expect(racer.falls).toBe(1);
    const p = racer.doll.part("pelvis").translation();
    expect(p.z).toBeGreaterThan(7);
    expect(p.z).toBeLessThan(12);
  });

  it("opens the gate only while something heavy rests on the plate", () => {
    const s = start(1);
    run(s, 1);
    expect(s.door).toBe(0);
    const weight = s.bodies.props.find((p) => p.id === "weight")!.body;
    const plate = s.level.plate.at;
    weight.setTranslation(v3(plate[0], plate[1] + 0.6, plate[2]), true);
    run(s, 2.5);
    expect(s.plate).toBe(true);
    expect(s.door).toBe(1);
    weight.setTranslation(v3(-2.6, 5.4, 29), true);
    run(s, 2.5);
    expect(s.plate).toBe(false);
    expect(s.door).toBe(0);
  });

  it("counts a doll standing on the plate", () => {
    const s = start(1);
    const plate = s.level.plate.at;
    placeRagdoll(s.racers[0].doll, v3(plate[0], plate[1] + 0.1, plate[2]), 0);
    run(s, 1);
    expect(s.plate).toBe(true);
  });

  it("ends when every remaining player reaches the goal", () => {
    const s = start(2);
    const goal = s.level.goal;
    const centre = v3((goal.min[0] + goal.max[0]) / 2, goal.min[1] + 0.05, (goal.min[2] + goal.max[2]) / 2);
    placeRagdoll(s.racers[0].doll, centre, 0);
    run(s, 0.5);
    expect(s.racers[0].finishedAt).not.toBeNull();
    expect(latDatRules.getResult(s)).toBeNull();
    removeRacer(s, "p1");
    run(s, 0.1);
    expect(latDatRules.getPlayerView(s, "p0").phase).toBe("done");
    expect(latDatRules.getResult(s)?.standings[0].playerId).toBe("p0");
  });

  it("validates and clamps input actions", () => {
    expect(latDatRules.parseAction({ type: "input", mx: 3, mz: -1, yaw: 7, pitch: 9, l: true, r: false, j: false }))
      .toEqual({ type: "input", mx: 1, mz: -1, yaw: Math.atan2(Math.sin(7), Math.cos(7)), pitch: 1.25, l: true, r: false, j: false });
    expect(latDatRules.parseAction({ type: "input", mx: NaN, mz: 0, yaw: 0, pitch: 0, l: true, r: false, j: false })).toBeNull();
    expect(latDatRules.parseAction({ type: "look", look: { skin: 0, hair: 0, shirt: 0, pants: 0, style: 99 } })).toBeNull();
    expect(latDatRules.parseAction({ type: "teleport" })).toBeNull();
  });

  it("lets a grabbed crate be dragged", () => {
    const s = start(1);
    const crate = s.bodies.props.find((p) => p.id === "crate")!.body;
    const c = crate.translation();
    const racer = s.racers[0];
    // Stand in front of the crate (facing −Z toward it) with both hands down on it.
    placeRagdoll(racer.doll, v3(c.x, 1.65, c.z + 1.05), Math.PI);
    run(s, 0.5);
    racer.pilot.input = { ...racer.pilot.input, yaw: Math.PI, pitch: -0.35, left: true, right: true };
    run(s, 1);
    expect(racer.pilot.grips.L ?? racer.pilot.grips.R).not.toBeNull();
    const before = crate.translation().z;
    racer.pilot.input = { ...racer.pilot.input, mz: -1 };
    run(s, 2);
    expect(crate.translation().z - before).toBeGreaterThan(1);
  });
});
