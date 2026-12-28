import { placeRagdoll } from "../../ragdoll/body";
import { afterEach, beforeAll, expect, it } from "vitest";
import { museumInteractions } from "../../../client/components/museum-hud";
import { museumSizeOptions, soloConfig } from "../../mode";
import { initPhysics } from "../../physics";
import { parseSoloAction } from "../actions";
import { museumSpec } from "../maps/museum";
import { soloRules, type SoloState } from "../rules";
import { ARTWORKS, ART_PIXELS, computeSimilarity } from "./artworks";
import { drawOrder } from "./mission";
import { heldBag, recoveryGoal, releaseBag } from "./loot";
import { cameraSees, stepSecurity } from "./security";
import { act, moveFighterTo, startMuseumMatch } from "./test-match";

beforeAll(() => initPhysics());

let state: SoloState | undefined;
afterEach(() => {
  state?.game.world.free();
  state = undefined;
});

function match() {
  const s = startMuseumMatch(["a","b","c"].map((id, seat) => ({ id, seat, name: id })),
    { policeSpeedBonus: 23, paintings: 3, npcCount: 4 });
  state = s;
  const r = s.game;
  const m = r.museum!;
  const cop = r.fighters.find(f => m.roles.get(f.person.id)?.role === "police")!.person.id;
  const [a, b] = s.people.filter(person => person.id !== cop).map(person => person.id);
  const fighter = (id: string) => r.fighters.find(f => f.person.id === id)!;
  const view = (id: string) => soloRules.getPlayerView(s, id);
  const useBag = (id: string, artwork: number) => act(s, id, { type: "bagAction", artwork, round: s.round });
  const interact = (id: string) => museumInteractions(view(id), id).e;
  const tick = (n = 1) => {
    for (let i = 0; i < n; i++) soloRules.step(s, 1 / 60, 0);
  };
  tick();
  return { s, r, m, a, b, cop, fighter, view, interact, useBag, tick };
}

it("scores exact and partial landmarks, rejects solid and token-dot fills for all paintings", () => {
  for (const art of ARTWORKS.filter(item => item.kind === "painting")) {
    const ref = art.reference;
    expect(computeSimilarity(ref, ref)).toBe(100);
    expect(computeSimilarity(ref, ref.slice(0, 180) + "2".repeat(76))).toBeGreaterThan(35);
    for (const c of "0123456789abcdef") {
      expect(computeSimilarity(ref, c.repeat(ART_PIXELS))).toBe(0);
      expect(computeSimilarity(ref, "3" + c.repeat(255))).toBeLessThan(10);
    }
  }
});

it.each(museumSizeOptions)("samples both kinds and floors without duplicates in %s", size => {
  const spec = museumSpec(size);
  for (const seed of [0, 0.25, 0.5, 0.99]) {
    for (let n = 1; n <= 12; n++) {
      const order = drawOrder(spec, n, () => seed);
      expect(new Set(order).size).toBe(n);
      if (n < 2) continue;
      expect(new Set(order.map(i => spec.artworks[i].kind)).size).toBe(2);
      expect(new Set(order.map(i => spec.artworks[i].viewAt[1])).size).toBe(2);
    }
  }
});

it("keeps the order private and enforces the target, camera and drawing stages on the host", () => {
  const { s, r, m, a, b, cop, view, interact } = match();
  expect(view(a).museum?.order).toEqual(view(b).museum?.order);
  expect(view(a).museum?.order).toHaveLength(3);
  expect(view(cop).museum?.order).toEqual([]);
  expect(view("spectator").museum?.order).toEqual([]);
  const invalid = m.spec.artworks.find(t => !m.order.includes(t.id))!;
  moveFighterTo(s, a, ...invalid.viewAt);
  expect(interact(a)?.kind).not.toBe("heistStart");
  act(s, a, { type: "heistStart", round: s.round, artwork: invalid.id });
  const art = m.spec.artworks[m.order.find(i => m.spec.artworks[i].kind === "painting")!];
  moveFighterTo(s, a, ...art.viewAt);
  act(s, a, { type: "heistPaste", round: s.round, artwork: art.id, pixels: art.reference });
  expect(m.roles.get(a)?.heistStage).toBe("idle");
  m.artworks[m.order.find(i => i !== art.id)!].loot = { kind: "held", by: a };
  act(s, a, { type: "heistStart", round: s.round, artwork: art.id });
  expect(m.roles.get(a)?.heistStage).toBe("idle");
  expect(interact(a)?.kind).not.toBe("heistStart");
  expect(r.phase).toBe("fight");
});

it("throws a physical bag to a teammate, credits only a single delivery and keeps the exit locked", () => {
  const { s, m, a, b, cop, useBag, view, tick, fighter } = match();
  const art = m.artworks[m.order[0]];
  art.loot = { kind: "held", by: a };
  moveFighterTo(s, a, 0, 0, -4);
  moveFighterTo(s, b, 0, 0, 2.2);
  moveFighterTo(s, cop, 10, 0, -5);
  fighter(a).pilot.input.yaw = 0;
  act(s, a, { type: "throw", round: s.round, seq: 1 });
  expect(art.loot.kind).toBe("loose");
  expect(view(b).museum?.bags[0].at).not.toBeNull();
  tick(56);
  expect(heldBag(m, b)?.id).toBe(art.id);
  expect(view(a).museum?.swapped).toBe(0);
  const d = m.stations.drops[0];
  moveFighterTo(s, b, d.x, d.y, d.z);
  useBag(b, art.id);
  useBag(b, art.id);
  expect(view(b).museum?.swapped).toBe(1);
  expect(m.roles.get(b)?.swappedCount).toBe(1);
  expect(m.exitOpen).toBe(false);
});

it("drops on arrest, allows a rescue, and requires police to physically return the loot to its own exhibit", () => {
  const { s, m, a, b, cop, useBag, interact, fighter, view } = match();
  const art = m.artworks[m.order[0]];
  art.loot = { kind: "held", by: a };
  art.fakePixels = "3".repeat(256);
  art.detected = true;
  moveFighterTo(s, cop, 3, 0, -4);
  moveFighterTo(s, a, 3, 0, -2.6);
  moveFighterTo(s, b, 3, 0, -5.4);
  fighter(cop).pilot.input.yaw = 0;
  act(s, cop, { type: "throw", seq: 1, round: s.round });
  expect(m.carries).toHaveLength(1);
  expect(art.loot.kind).toBe("loose");
  useBag(cop, art.id);
  expect(art.loot.kind).toBe("loose");
  act(s, cop, { type: "throw", seq: 2, round: s.round });
  expect(interact(cop)?.label).toBe("Nhặt túi");
  useBag(cop, art.id);
  useBag(cop, art.id);
  expect(heldBag(m, cop)?.id).toBe(art.id);
  expect(interact(b)?.label).toBe("Giành túi");
  act(s, b, { type: "snatchBag", artwork: art.id, round: s.round });
  expect(heldBag(m, b)?.id).toBe(art.id);
  releaseBag(s.game, m, b, fighter(b).doll.part("pelvis").translation());
  useBag(cop, art.id);
  useBag(b, art.id);
  expect(heldBag(m, b)).toBeUndefined();
  moveFighterTo(s, cop, ...m.spec.artworks[m.order[1]].viewAt);
  useBag(cop, art.id);
  expect(heldBag(m, cop)?.id).toBe(art.id);
  moveFighterTo(s, cop, ...m.spec.artworks[art.id].viewAt);
  expect(interact(cop)?.label).toBe("Trả hiện vật");
  useBag(cop, art.id);
  expect(art.loot).toBeNull();
  expect(view(a).museum?.artworks[art.id]).toMatchObject({ stolen: false, detected: false, fakePixels: "" });
});

it("releases a disconnected carrier's bag and makes the bot walk it back", () => {
  const { s, m, a, cop, tick, fighter } = match();
  const art = m.artworks[m.order[0]];
  art.loot = { kind: "held", by: a };
  moveFighterTo(s, a, 0, 0, -2);
  fighter(a).person.away = true;
  tick();
  const at = { x: 0, y: 0.65, z: -2 };
  recoveryGoal(s.game, m, cop, at);
  expect(heldBag(m, cop)).toBe(art);
  const dest = recoveryGoal(s.game, m, cop, at)!;
  expect(art.loot.kind).toBe("held");
  recoveryGoal(s.game, m, cop, { ...dest, y: dest.y + 0.65 });
  expect(art.loot).toBeNull();
});

it("uses the selected sprint and the bag penalty, validates numeric rules and wire actions", () => {
  const { s, m, a, b, cop, tick, fighter } = match();
  for (const id of [a, b, cop]) fighter(id).pilot.input.sprint = true;
  m.artworks[m.order[0]].loot = { kind: "held", by: b };
  tick();
  expect(fighter(cop).pilot.speedScale).toBeCloseTo(1.23);
  expect(fighter(a).pilot.speedScale).toBe(1);
  expect(fighter(b).pilot.speedScale).toBeCloseTo(0.85);
  expect(soloConfig({ policeSpeedBonus: -10 }).policeSpeedBonus).toBe(15);
  expect(soloConfig({ policeSpeedBonus: 0 }).policeSpeedBonus).toBe(0);
  expect(parseSoloAction({ type: "bagAction", artwork: 12, round: 1 })).toBeNull();
  expect(parseSoloAction({ type: "powerCut", round: 1 })).toEqual({ type: "powerCut", round: 1 });
  s.game.phase = "done";
  s.game.remaining = 0;
  tick();
  expect(s.game.museum?.policeSprint).toBe(1.23);
});

it("uses the custom sprint for local patrols and applies it to every AI officer chasing the bag", () => {
  const s = startMuseumMatch([{ id: "local", name: "A", seat: 0 }, { id: "dummy-1", name: "B", seat: 1 }],
    { policeCount: 2, policeSpeedBonus: 32, npcCount: 4 });
  state = s;
  const r = s.game;
  const m = r.museum!;
  const npc = m.npcs.find(n => n.kind === "officer")!;
  const at = { x: 0, y: 0, z: 0 };
  placeRagdoll(npc.doll!, at, Math.PI);
  npc.aiLockingCell = false;
  m.roles.get("dummy-1")!.aiLockingCell = false;
  moveFighterTo(s, "local", at.x, 0, at.z - 5);
  moveFighterTo(s, "dummy-1", at.x + 1.6, 0, at.z);
  m.artworks[m.order[0]].loot = { kind: "held", by: "local" };
  soloRules.step(s, 1 / 60, 0);
  expect(npc.pilot?.speedScale).toBeCloseTo(1.32);
  expect(r.fighters.find(f => f.person.id === "dummy-1")?.pilot.speedScale).toBeCloseTo(1.32);
});

it("lets a display case block sight only while the exhibit is in place", () => {
  const { r, m } = match();
  const mount = m.security.cameras[6].mount;
  const [x, , z] = m.spec.artworks[6].at;
  r.seconds = (2 * Math.PI * 3 - mount.id * 2.4) / 0.56;
  const behind = { x: x + 2, y: 0.7, z };
  expect(cameraSees(r, mount, behind)).toBe(false);
  m.artworks[6].loot = { kind: "delivered" };
  expect(cameraSees(r, mount, behind)).toBe(true);
});

it("scans only active thieves, respects cover and resets after a 15 second outage", () => {
  const { s, r, m, a, b, cop, view, interact } = match();
  const cam = m.security.cameras[0].mount;
  const target = { x: cam.x + 3, y: 0.7, z: cam.z };
  moveFighterTo(s, a, target.x, 0, target.z);
  r.seconds = 0;
  m.security.nextScan = 0;
  expect(cameraSees(r, cam, target)).toBe(true);
  expect(cameraSees(r, cam, { ...target, y: 5.25 })).toBe(false);
  expect(cameraSees(r, { ...cam, x: m.spec.wingX - 1, z: 0 }, { x: m.spec.wingX + 2, y: 0.7, z: 0 })).toBe(false);
  stepSecurity(r, m);
  expect(view(a).museum?.security.danger).toBe(0);
  m.roles.get(a)!.heistStage = "draw";
  for (let i = 0; i < 12; i++) {
    r.seconds = (i - 6) / 10 + 2 * Math.PI / 0.56;
    stepSecurity(r, m);
    if (i === 4) {
      expect(view(a).museum?.security.danger).toBeGreaterThan(0);
      expect(view(b).museum?.security.danger).toBe(0);
      expect(view(cop).museum?.security.lights[0]).toBe(1);
    }
  }
  expect(view(cop).museum?.security.lights[0]).toBe(2);
  expect(view(cop).museum?.security.report).toBe(cam.room);
  const power = m.stations.power;
  act(s, b, { type: "powerCut", round: s.round });
  expect(m.security.offUntil).toBe(0);
  moveFighterTo(s, b, power.x, power.y, power.z - 0.8);
  expect(interact(b)?.kind).toBe("powerCut");
  act(s, b, { type: "powerCut", round: s.round });
  expect(view(a).museum?.security.offline).toBe(15);
  r.seconds += 14;
  act(s, b, { type: "powerCut", round: s.round });
  expect(view(a).museum?.security.offline).toBe(1);
  r.seconds++;
  expect(view(a).museum?.security.offline).toBe(0);
  expect(view(a).museum?.security.cooldown).toBe(25);
});
