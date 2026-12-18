import { describe, expect, it } from "vitest";
import { rules } from "./rules";
import { lodge, doorway } from "./forest";
import { advanceSpell } from "./spell";
import { keepDeerOutsideCabin } from "./deer-cabin";

function setup(x: number, z: number, yaw: number) {
  const s = rules.create({
    players: ["hunter", "deer"].map((id, seat) => ({ id, name: id, seat })),
    matchId: "wall", random: () => 0,
    settings: { hunterId: "hunter", soloDeer: false },
  });
  s.actors.length = 2;
  const [hunter, deer] = s.actors;
  Object.assign(hunter, { x: 0, z: lodge.z });
  Object.assign(deer, { x, z });
  deer.input.yaw = yaw;
  hunter.input = { ...hunter.input, yaw: yaw + Math.PI, pitch: 0, use: true };
  return { s, hunter, deer };
}

describe("cabin protects protruding deer models", () => {
  it.each([
    [4.1, lodge.z, -Math.PI / 2],
    [-4.1, lodge.z, Math.PI / 2],
    [0, lodge.z + 3.5, 0],
    [0, doorway.z - 0.55, Math.PI],
  ])("blocks a shot at a head clipping into the cabin at (%s, %s)", (x, z, yaw) => {
    const { s, hunter, deer } = setup(x, z, yaw);
    advanceSpell(s, 0.2, hunter);
    expect(deer.alive).toBe(true);
    expect(s.hit).toBe(0);
    expect(s.marks).toHaveLength(1);
    expect(["wood", "door"]).toContain(s.marks[0].surface);
  });

  it("still hits an exposed deer through the open doorway", () => {
    const { s, hunter, deer } = setup(0, doorway.z - 2, Math.PI);
    s.open = true;
    advanceSpell(s, 0.3, hunter);
    expect(deer.alive).toBe(false);
    expect(s.hit).toBe(1);
  });

  it.each([0, Math.PI / 2, Math.PI, -Math.PI / 2])("keeps the grazing head outside the side wall after turning to %s", yaw => {
    const p = { x: 4.1, z: lodge.z };
    keepDeerOutsideCabin(p, yaw);
    expect(p.x - 0.6).toBeGreaterThanOrEqual(3.73 - 1e-8);
    expect(p.x + 1.32 * Math.sin(yaw) - 0.5).toBeGreaterThanOrEqual(3.73 - 1e-8);
    expect(p.z).toBe(lodge.z);
  });

  it("does not move deer away from the cabin", () => {
    const p = { x: 10, z: 0 };
    keepDeerOutsideCabin(p, Math.PI);
    expect(p).toEqual({ x: 10, z: 0 });
  });
});
