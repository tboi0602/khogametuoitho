import { duration } from "./transformation";
import { maps, selectedMap } from "./maps";
import { obstacles, lodge, doorway, hunterSeat, inside } from "./forest";
import { describe, expect, it } from "vitest";
import { rules } from "./rules";
import { clearPath, free, fruit, trees } from "./forest";

function setup(count = 2, soloDeer = false) {
  const players = Array.from({ length: count }, (_, seat) => ({
    id: String(seat),
    name: String(seat),
    seat,
  }));
  const s = rules.create({
    matchId: "forest",
    players,
    random: () => 0,
    settings: { soloDeer },
  });
  // Existing field scenarios start outside the lodge.
  Object.assign(s.actors[0], { x: 0, z: doorway.z - 2 });
  s.hide = 0;
  return s;
}
const use = { yaw: 0, forward: 0, side: 0, run: false, use: true, call: false };
describe("Giả nai", () => {
  it.each(maps)(
    "respects shared $value layout and selected hunter",
    ({ value }) => {
      const players = ["a", "b"].map((id, seat) => ({ id, seat, name: id }));
      const s = rules.create({
        players,
        settings: { map: value, soloDeer: false, hunterId: "b" },
        matchId: "map",
        random: () => 0.25,
      });
      expect(rules.getPlayerView(s, "b").me).toBe(0);
      expect(rules.getPlayerView(s, "a").map).toBe(value);
      expect(selectedMap({ map: value })).toBe(value);
      for (let x = -5; x <= 5; x++)
        for (let z = 4; z <= 11; z++)
          expect(free({ x, z: lodge.z + z }, false, value)).toBe(true);
      expect(free({ x: 0, z: doorway.z - 2 }, false, value)).toBe(true);
      expect(s.actors.every((a) => free(a, false, value))).toBe(true);
      for (const t of obstacles[value])
        expect(free(t, false, value)).toBe(false);
    },
  );
  it("allows walking but keeps the door locked for ten seconds", () => {
    const s = rules.create({
      matchId: "hide",
      players: ["0", "1"].map((id, seat) => ({ id, name: id, seat })),
      settings: { soloDeer: false },
      random: () => 0,
    });
    expect(rules.getPlayerView(s, "0").actors).toHaveLength(1);
    expect(rules.apply(s, "0", { ...use, forward: 1, door: true }, 0)).toBe(
      true,
    );
    Object.assign(s.actors[1], { x: 0, z: 0 });
    rules.apply(
      s,
      "1",
      { ...use, use: false, run: true, jump: true, forward: 1 },
      0,
    );
    rules.step(s, 1 / 60, 0);
    const deer = rules.getPlayerView(s, "1").actors[1];
    expect(deer.running).toBe(true);
    expect(deer.jump).toBeGreaterThan(0);
    expect(deer.z).toBeLessThan(0);
    for (let i = 1; i < 600; i++) {
      rules.apply(s, "0", { ...use, forward: 1, door: true }, 0);
      rules.step(s, 1 / 60, 0);
    }
    expect(s.seated).toBe(false);
    expect(s.shot).toBe(0);
    expect(s.hide).toBe(0);
    expect(s.time).toBe(90);
    expect(s.actors[1].food).toBe(100);
    const h = s.actors[0];
    expect(h.z).toBeLessThan(hunterSeat.z);
    expect(inside(h)).toBe(true);
    expect(s.open).toBe(false);
    for (let i = 0; i < 60; i++) rules.step(s, 1 / 60, 0);
    expect(h.z).toBeLessThan(hunterSeat.z);
    expect(s.open).toBe(false);
    const walk = { ...use, use: false, forward: 1 };
    for (let i = 0; i < 60; i++) {
      expect(rules.apply(s, "0", walk, 0)).toBe(true);
      rules.step(s, 1 / 60, 0);
    }
    expect(h.z).toBeGreaterThan(doorway.z);
    expect(h.z).toBeLessThan(hunterSeat.z);
    expect(s.open).toBe(false);
    rules.apply(s, "0", { ...walk, door: true }, 0);
    for (let i = 0; i < 30; i++) rules.step(s, 1 / 60, 0);
    expect(s.open).toBe(true);
    expect(h.z).toBeLessThan(doorway.z);
  });
  it("lets the practice hunter walk to the door and leave the cabin", () => {
    const s = rules.create({
      matchId: "exit",
      players: [{ id: "0", seat: 0, name: "0" }],
      settings: { soloDeer: true },
      random: () => 0,
    });
    const h = s.actors[0];
    for (let i = 0; i < 600; i++) rules.step(s, 1 / 60, 0);
    expect(h).toMatchObject(hunterSeat);
    expect(s.open).toBe(false);
    for (let i = 0; i < 80; i++) rules.step(s, 1 / 60, 0);
    expect(s.open).toBe(true);
    expect(h.z).toBeLessThan(doorway.z);
  });
  it("assigns one hunter and hides identities across ten private views", () => {
    const s = setup(10);
    expect(s.actors.filter((a) => a.target)).toHaveLength(9);
    const views = Array.from({ length: 10 }, (_, i) =>
      rules.getPlayerView(s, String(i)),
    );
    expect(new Set(views.map((v) => v.me)).size).toBe(10);
    expect(views[0].actors).toEqual(views[1].actors);
    for (const a of views[0].actors) {
      expect(a).not.toHaveProperty("owner");
      expect(a).not.toHaveProperty("target");
      expect(a.spirit).toBe(false);
    }
  });
  it("only accepts valid controls from participants", () => {
    expect(rules.parseAction({ ...use, pitch: Infinity })).toBeNull();
    expect(rules.parseAction({ ...use, jump: "true" })).toBeNull();
    expect(rules.parseAction({ ...use, yaw: Infinity })).toBeNull();
    expect(rules.parseAction({ ...use, forward: 2 })).toBeNull();
    expect(rules.apply(setup(), "outsider", use, 0)).toBe(false);
  });
  it("resolves a 32 metre flight past the old lifetime", () => {
    const s = setup();
    s.actors.length = 2;
    Object.assign(s.actors[0], { x: 11, z: 16 });
    Object.assign(s.actors[1], { x: 11, z: -16 });
    rules.apply(s, "0", { ...use, pitch: 0 }, 0);
    for (let i = 0; i < 60; i++) rules.step(s, 1 / 60, 0);
    expect(s.flight).not.toBeNull();
    expect(s.actors[1].alive).toBe(true);
    for (let i = 0; i < 25; i++) rules.step(s, 1 / 60, 0);
    expect(s.winner).toBe("hunter");
    expect(s.marks).toHaveLength(0);
  });
  it.each(["rock", "wood", "door"] as const)(
    "retains the first %s mark in both views and protects the deer",
    (surface) => {
      const s = setup();
      s.actors.length = 2;
      const { x, z } =
        surface === "door"
          ? { x: 0, z: doorway.z - 0 }
          : trees.find(
            (t) =>
              t.rock === (surface === "rock") &&
              Math.abs(t.x) < 17 &&
              Math.abs(t.z) < 13,
          )!;
      Object.assign(s.actors[0], { x, z: z + 2.5 });
      Object.assign(s.actors[1], { x, z: z - 2.5 });
      rules.apply(s, "0", { ...use, pitch: 0 }, 0);
      for (let i = 0; i < 20; i++) rules.step(s, 1 / 60, 0);
      expect(s.actors[1].alive).toBe(true);
      expect(s.marks).toHaveLength(1);
      expect(s.marks[0].surface).toBe(surface);
      expect(rules.getPlayerView(s, "1").marks).toEqual(
        rules.getPlayerView(s, "0").marks,
      );
    },
  );
  it("finishes after a correct cast", () => {
    const s = setup();
    Object.assign(s.actors[1], { x: 0, z: doorway.z - 4 });
    rules.apply(s, "0", { ...use }, 0);
    rules.step(s, 0.016, 0);
    expect(s.flight).toBeTruthy();
    for (let i = 0; i < 6; i++) rules.step(s, 1 / 60, 0);
    expect(s.winner).toBe("hunter");
    expect(rules.getResult(s)?.standings[0].rank).toBe(1);
  });
  it("reverses roles after three mistakes and requires a demon attack", () => {
    const s = setup();
    for (let i = 2; i < 5; i++) {
      Object.assign(s.actors[i], { x: 0, z: doorway.z - 4 });
      s.actors[0].cool = 0;
      rules.apply(s, "0", { ...use }, 0);
      for (let k = 0; k < 7; k++) rules.step(s, 1 / 60, 0);
    }
    expect(s.sanity).toBe(0);
    expect(s.night).toBe(true);
    Object.assign(s.actors[1], { x: 0, z: doorway.z - 3 });
    rules.step(s, 0.016, 0);
    expect(s.winner).toBeNull();
    expect(rules.getPlayerView(s, "1").actors[1].spirit).toBe(true);
    expect(rules.apply(s, "1", { ...use }, 0)).toBe(false);
    for (let i = 0; i < Math.round(duration * 60); i++)
      rules.step(s, 1 / 60, 0);
    rules.apply(s, "1", { ...use, yaw: Math.PI }, 0);
    rules.step(s, 0.016, 0);
    expect(s.winner).toBe("herd");
    expect(s.actors[0].alive).toBe(false);
    const z = s.actors[1].z;
    rules.apply(s, "1", { ...use, forward: 1 }, 0);
    rules.step(s, 1 / 60, 0);
    expect(s.actors[1].z).not.toBe(z);
    expect(s.winner).toBe("herd");
  });
  it("gives the hunter a timed escape after sunset", () => {
    const s = setup();
    s.time = 0.01;
    rules.step(s, 0.02, 0);
    expect(s.time).toBe(25);
    for (let i = 0; i < Math.round(duration * 60); i++)
      rules.step(s, 1 / 60, 0);
    expect(s.time).toBe(25);
    s.time = 0.01;
    rules.step(s, 0.02, 0);
    expect(s.winner).toBe("hunter");
  });
  it("replenishes hunger at bushes and removes starving deer", () => {
    const s = setup();
    Object.assign(s.actors[1], { ...fruit[4], food: 1 });
    rules.apply(s, "1", { ...use }, 0);
    rules.step(s, 0.016, 0);
    expect(s.berries[4]).toBeGreaterThan(0);
    s.actors[1].food = 0.001;
    rules.step(s, 0.016, 0);
    expect(s.winner).toBe("hunter");
  });
  it("lets the hunter enter, shut the door and reopen it, blocking attacks through wood", () => {
    const s = setup(),
      [h, d] = s.actors;
    s.night = true;
    const walk = { ...use, use: false, forward: -1 };
    const move = (dir: number) => {
      for (let i = 0; i < 40; i++) {
        rules.apply(s, "0", { ...walk, forward: dir }, 0);
        rules.step(s, 1 / 60, 0);
      }
    };
    move(-1);
    expect(h.z).toBeLessThan(doorway.z);
    rules.apply(s, "0", { ...walk, door: true }, 0);
    rules.step(s, 1 / 60, 0);
    move(-1);
    expect(h.z).toBeGreaterThan(doorway.z + 0.5);
    rules.apply(s, "0", { ...walk, forward: 0 }, 0);
    for (let i = 0; i < 42; i++) rules.step(s, 1 / 60, 0);
    rules.apply(s, "0", { ...use, use: false, door: true }, 0);
    rules.step(s, 1 / 60, 0);
    expect(s.open).toBe(false);
    Object.assign(d, { x: 0, z: doorway.z - 0.55 });
    rules.apply(s, "1", { ...use }, 0);
    rules.step(s, 1 / 60, 0);
    expect(s.winner).toBeNull();
    move(1);
    expect(h.z).toBeGreaterThan(doorway.z);
    move(1);
    rules.apply(s, "0", { ...walk, door: true }, 0);
    rules.step(s, 1 / 60, 0);
    move(1);
    expect(h.z).toBeLessThan(doorway.z);
  });
  it("allows a late dodge before the spell reaches its target", () => {
    const s = setup();
    Object.assign(s.actors[1], { x: 0, z: doorway.z - 8 });
    rules.apply(s, "0", { ...use }, 0);
    rules.step(s, 1 / 60, 0);
    rules.apply(s, "1", { ...use, use: false, dash: true, side: 1 }, 0);
    for (let i = 0; i < 190; i++) rules.step(s, 1 / 60, 0);
    expect(s.actors[1].alive).toBe(true);
    expect(s.hit).toBe(0);
    expect(s.flight).toBeNull();
  });
  it("does not hit when the arrow passes beside the deer's body", () => {
    const s = setup();
    Object.assign(s.actors[1], { x: 0.65, z: doorway.z - 8 });
    const still = { ...use, use: false };
    rules.apply(s, "1", still, 0);
    rules.apply(s, "0", { ...use, yaw: 0 }, 0);
    for (let i = 0; i < 190; i++) rules.step(s, 1 / 60, 0);
    expect(s.actors[1].alive).toBe(true);
    expect(s.hit).toBe(0);
  });
  it("boosts a deer once and respects cooldown", () => {
    const s = setup(),
      d = s.actors[1];
    Object.assign(d, { x: 0, z: 0 });
    const dash = { ...use, use: false, dash: true };
    rules.apply(s, "1", dash, 0);
    for (let i = 0; i < 22; i++) rules.step(s, 1 / 60, 0);
    expect(d.z).toBeLessThan(-3);
    const z = d.z;
    rules.apply(s, "1", { ...dash, dash: true }, 0);
    rules.step(s, 1 / 60, 0);
    expect(d.z).toBe(z);
    expect(rules.getPlayerView(s, "1").cooldown).toBe(7);
  });
  it("blocks movement and casts through trunks", () => {
    const p = trees[1];
    expect(free(p)).toBe(false);
    expect(clearPath({ ...p, x: p.x - 2 }, { ...p, x: p.x + 2 })).toBe(false);
  });
  it.each([true, false])("supports practice with soloDeer=%s", (solo) => {
    const s = setup(1, solo);
    expect(rules.getPlayerView(s, "0").me === 0).toBe(!solo);
    for (let i = 0; i < 7600 && !s.winner; i++)
      rules.step(s, 1 / 60, (i * 1000) / 60);
    expect(s.winner).toBeTruthy();
  });
});
