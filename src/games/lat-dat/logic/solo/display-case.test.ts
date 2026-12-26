import { beforeAll, expect, it } from "vitest";
import { initPhysics } from "../physics";
import { v3 } from "../math";
import { acquire, spawnWeapon } from "./handling";
import { glassCover } from "./display-case";
import { soloRules } from "./rules";
import { placeRagdoll } from "../ragdoll/body";

beforeAll(() => initPhysics());

function fixture() {
  const s = soloRules.create({
    settings: { mode: "solo", target: 3, map: "sky-ruins", maxHp: 100 },
    matchId: "cabinet",
    players: ["a", "b"].map((id, seat) => ({ id, name: id, seat })),
    random: () => 0.5,
  });
  s.game.phase = "fight";
  const slot = s.game.racks[0];
  slot.at = v3(0, 1, -20);
  slot.glass = glassCover(s.game.world, v3(0, 0, -20));
  return s;
}

it.each([true, false])("checks impact and throw ownership on a glass case, thrown=%s", (thrown) => {
  const s = fixture(),
    r = s.game;
  try {
    const glass = r.racks[0].glass!;
    const projectile = spawnWeapon(r.world, ++r.nextId, "pebble", v3(0, 1.35, -23));
    projectile.source = "a";
    projectile.thrownUntil = thrown ? 2 : 0;
    projectile.body.setLinvel(v3(0, 0, 14), true);
    r.weapons.push(projectile);
    expect(soloRules.getPlayerView(s, "b").sealed).toContain(0);
    for (let i = 0; i < 32; i++) soloRules.step(s, 1 / 60, i);
    expect(glass.isValid()).toBe(!thrown);
    expect(soloRules.getPlayerView(s, "b").sealed.includes(0)).toBe(!thrown);
    expect(r.racks[0].kind).not.toBeNull();
  } finally {
    r.world.free();
  }
});

it("opens a lowland case with a real throw from the nearby rack, then restocks it next round", () => {
  const s = soloRules.create({
    settings: { mode: "solo", target: 3, map: "sky-ruins", maxHp: 100 },
    matchId: "throw",
    players: ["a", "b"].map((id, seat) => ({ id, name: id, seat })),
    random: () => 0.1,
  });
  const r = s.game,
    f = r.fighters[0];
  try {
    for (const p of s.people) soloRules.apply(s, p.id, { type: "ready", round: 1 }, 0);
    const step = (n: number) => {
      for (let i = 0; i < n; i++) soloRules.step(s, 1 / 60, i);
    };
    step(180);
    const stand = r.racks[0];
    const index = r.racks.findIndex((slot) => slot.glass);
    const prize = r.racks[index].kind;
    stand.kind = "pebble";
    placeRagdoll(f.doll, v3(stand.at.x - 0.3, 0.05, stand.at.z - 0.8), 0);
    f.pilot.input.yaw = f.pilot.facing = 0;
    f.pilot.input.pitch = -0.1;
    f.pilot.input.left = true;
    step(40);
    expect(stand.kind).toBeNull();
    expect(r.weapons[0].owner).toBe("a");
    soloRules.apply(s, "a", { type: "throw", seq: 1, round: 1 }, 0);
    step(40);
    const view = soloRules.getPlayerView(s, "b");
    expect(view.sealed).not.toContain(index);
    expect(view.sealed).toHaveLength(1);
    expect(r.racks[index].kind).toBe(prize);
    r.fighters[1].health.hp = 0;
    step(482);
    expect(soloRules.getPlayerView(s, "b").sealed).toHaveLength(2);
  } finally {
    s.game.world.free();
  }
});

it("prevents reaching through intact glass and allows one pickup after the case opens", () => {
  const s = fixture(),
    r = s.game,
    slot = r.racks[0],
    f = r.fighters[0];
  try {
    placeRagdoll(f.doll, v3(0, 0.05, -21.04), 0);
    f.pilot.input.left = true;
    acquire(r, f, "L");
    expect(r.weapons).toHaveLength(0);
    r.world.removeRigidBody(slot.glass!);
    slot.glass = null;
    acquire(r, f, "L");
    expect(r.weapons).toHaveLength(1);
    expect(slot.kind).toBeNull();
  } finally {
    r.world.free();
  }
});
