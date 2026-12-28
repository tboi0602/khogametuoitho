import { beforeAll, expect, it } from "vitest";
import { museumNotion } from "../../../client/components/museum-hud";
import { initPhysics, RAPIER, worldGroups } from "../../physics";
import { v3 } from "../../math";
import { soloRules } from "../rules";
import { act, moveFighterTo, startMuseumMatch } from "./test-match";
import { aimBeam, updateBattery } from "./uv";

beforeAll(() => initPhysics());

it("recharges immediately on switch-off, and stays off when the 12-second battery runs dry", () => {
  const lamp = { uvOn: true, charge: 1 };
  const advance = (seconds: number) => {
    for (let i = 0; i < seconds * 60; i++) updateBattery(lamp, 1 / 60);
  };
  advance(8);
  expect(lamp.charge).toBeCloseTo(1 / 3);
  lamp.uvOn = false;
  advance(2);
  expect(lamp.charge).toBeCloseTo(0.5);
  advance(6);
  expect(lamp.charge).toBeCloseTo(1);
  lamp.uvOn = true;
  advance(12);
  expect(lamp).toEqual({uvOn: false, charge: 0});
  advance(12);
  expect(lamp.uvOn).toBe(false);
  expect(lamp.charge).toBeCloseTo(1);
});

it("uses mouse yaw and pitch for the lamp and the actual scan, respecting walls", () => {
  const s = startMuseumMatch([{id:"a", name:"A", seat:0}, {id:"b", name:"B", seat:1}]);
  const r = s.game, m = r.museum!;
  try {
    const cop = r.fighters.find(f => m.roles.get(f.person.id)?.role === "police")!;
    const id = cop.person.id;
    moveFighterTo(s, id, 0, 0, 0);
    const view = () => soloRules.getPlayerView(s, id);
    expect(museumNotion(view(), id)?.items.map(i => i.key)).toEqual(["F", "Q"]);
    act(s, id, {type: "uvToggle", round:s.round});
    Object.assign(cop.pilot.input, {yaw: 0.4, pitch: -0.37});
    for (let i = 0; i < 60; i++) soloRules.step(s, 1/60, 0);
    expect(view().museum?.beams[0]).toMatchObject({id, yaw:0.4, pitch:-0.37});
    expect(view().museum?.self?.uvPct).toBe(92);
    expect(cop.pilot.facing).toBeCloseTo(0.4, 1);
    const origin = v3(0, 1, 0);
    expect(aimBeam(r.world, origin, 0, 0).sees(v3(0, 1, 4))).toBe(true);
    expect(aimBeam(r.world, origin, 0, 0.9).sees(v3(0, 1, 4))).toBe(false);
    r.world.createCollider(RAPIER.ColliderDesc.cuboid(1, 1, 0.1).setTranslation(0, 1, 2).setCollisionGroups(worldGroups));
    r.world.step();
    const beam = aimBeam(r.world, origin, 0, 0);
    expect(beam.range).toBeCloseTo(1.9);
    expect(beam.sees(v3(0, 1, 4))).toBe(false);
  } finally {r.world.free();}
});
