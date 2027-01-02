import { describe, expect, it } from "vitest";
import { getCourse } from "./maps";
import { FINISH_PROGRESS, GAS_MAX, raftRadiusForPlayers, stepPhysics } from "./physics";
import { fartTogetherRules } from "./rules";
import { DEFAULT_RULES } from "./settings";

function createTestState(playerCount = 2, overrides?: Partial<typeof DEFAULT_RULES>) {
  const players = Array.from({ length: playerCount }, (_, seat) => ({
    id: `p-${seat + 1}`,
    name: `Hà mã ${seat + 1}`,
    seat,
  }));
  const state = fartTogetherRules.create({
    matchId: "test-match",
    players,
    settings: { ...DEFAULT_RULES, ...overrides, seed: 42 },
    random: () => 0.5,
  });
  state.phase = "playing";
  state.countdown = 0;
  return state;
}

describe("Fart Together physics & long courses", () => {
  it("generates three epic long courses (>28,000px, >=9 checkpoints) safe even for 8-player mega-rafts", () => {
    const megaRadius = raftRadiusForPlayers(8);
    for (const id of ["jungle-rapids", "mill-gorge", "croc-volcano"] as const) {
      const course = getCourse(id);
      expect(course.totalLength).toBeGreaterThan(28_000);
      expect(course.checkpoints.length).toBeGreaterThanOrEqual(10); // start + >=9 checkpoints
      expect(course.geysers.length).toBeGreaterThanOrEqual(8);
      expect(course.crocZones.length).toBeGreaterThanOrEqual(3);
      for (const pt of course.points) {
        expect(pt.halfWidth).toBeGreaterThanOrEqual(megaRadius * 1.8);
      }
    }
  });

  it("sustains continuous fart propulsion for ~3 seconds while holding the fart key", () => {
    const state = createTestState(1);
    state.raft.angle = -Math.PI / 2;
    state.hippos[0].localAngle = Math.PI;
    const startY = state.raft.y;

    fartTogetherRules.apply(state, "p-1", { move: 0, fart: true, slap: false, seq: 1 }, 0);
    // Hold for 2.0 seconds -> should STILL be actively farting with gas left!
    for (let i = 0; i < 120; i++) stepPhysics(state, 1 / 60);

    expect(state.hippos[0].farting).toBe(true);
    expect(state.hippos[0].gas).toBeGreaterThan(15);
    expect(state.hippos[0].gas).toBeLessThan(GAS_MAX - 50);
    expect(state.raft.y).toBeLessThan(startY - 200);
  });

  it("generates angular torque when farting while moving along the rim", () => {
    const state = createTestState(2);
    state.raft.omega = 0;
    state.hippos[0].localAngle = Math.PI * 0.75;
    state.hippos[1].localAngle = -Math.PI * 0.25;

    fartTogetherRules.apply(state, "p-1", { move: 1, fart: true, slap: false, seq: 1 }, 0);
    fartTogetherRules.apply(state, "p-2", { move: 0, fart: false, slap: false, seq: 1 }, 0);
    for (let i = 0; i < 20; i++) stepPhysics(state, 1 / 60);

    expect(Math.abs(state.raft.omega)).toBeGreaterThan(0.15);
  });

  it("jostles crowded hippos apart on the circular rim for 8-player comedy", () => {
    const state = createTestState(8);
    expect(state.raft.radius).toBe(raftRadiusForPlayers(8));
    // Crowd two hippos right onto the exact same angle
    state.hippos[0].localAngle = Math.PI;
    state.hippos[1].localAngle = Math.PI + 0.02;

    for (let i = 0; i < 25; i++) stepPhysics(state, 1 / 60);

    const diff = Math.abs(state.hippos[0].localAngle - state.hippos[1].localAngle);
    expect(diff).toBeGreaterThan(0.15);
  });

  it("triggers a co-op sync boost when two aligned teammates burst together", () => {
    const state = createTestState(2, { syncBonus: true });
    state.hippos[0].localAngle = Math.PI - 0.15;
    state.hippos[1].localAngle = Math.PI + 0.15;

    fartTogetherRules.apply(state, "p-1", { move: 0, fart: true, slap: false, seq: 1 }, 0);
    fartTogetherRules.apply(state, "p-2", { move: 0, fart: true, slap: false, seq: 1 }, 0);
    stepPhysics(state, 1 / 60);

    expect(state.syncCount).toBe(1);
    expect(state.events.some((e) => e.kind === "sync")).toBe(true);
  });

  it("triggers a poop accident if a player keeps holding fart after gas hits zero", () => {
    const state = createTestState(1);
    state.hippos[0].gas = 0;
    fartTogetherRules.apply(state, "p-1", { move: 0, fart: true, slap: false, seq: 1 }, 0);

    for (let i = 0; i < 40; i++) stepPhysics(state, 1 / 60);

    expect(state.hippos[0].poops).toBe(1);
    expect(state.poops.length).toBe(1);
    expect(state.raft.poopSlow).toBeGreaterThan(0);
    expect(state.hippos[0].stun).toBeGreaterThan(0);
  });

  it("allows slapping a nearby teammate along the rim and knocking them aside", () => {
    const state = createTestState(2, { slapEnabled: true });
    state.hippos[0].localAngle = Math.PI - 0.2;
    state.hippos[1].localAngle = Math.PI + 0.2;
    const beforeAngle = state.hippos[1].localAngle;

    fartTogetherRules.apply(state, "p-1", { move: 0, fart: false, slap: true, seq: 1 }, 0);
    stepPhysics(state, 1 / 60);

    expect(state.hippos[0].slaps).toBe(1);
    expect(state.hippos[1].stun).toBeGreaterThan(0);
    expect(state.hippos[1].localAngle).not.toBeCloseTo(beforeAngle, 2);
  });

  it("finishes on Nightmare difficulty and keeps 8-player snapshots compact (< 5 KB)", () => {
    const state = createTestState(8, { difficulty: "nightmare" });
    expect(state.raft.maxHp).toBe(1);

    for (let i = 0; i < 40; i++) stepPhysics(state, 1 / 60);
    const view = fartTogetherRules.getPlayerView(state, "p-1");
    const bytes = new TextEncoder().encode(JSON.stringify(view)).byteLength;
    expect(bytes).toBeLessThan(5000);

    const lastPt = state.course.points.at(-2)!;
    state.raft.x = lastPt.x;
    state.raft.y = lastPt.y;
    stepPhysics(state, 1 / 60);

    expect(state.progress).toBeGreaterThanOrEqual(FINISH_PROGRESS);
    expect(state.phase).toBe("finished");
    expect(fartTogetherRules.getResult(state)?.outcome).toBe("completed");
  });
});
