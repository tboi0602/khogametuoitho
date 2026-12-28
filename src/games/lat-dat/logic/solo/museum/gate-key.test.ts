import { beforeAll, expect, it } from "vitest";
import { museumInteractions } from "../../../client/components/museum-hud";
import { museumSizeOptions } from "../../mode";
import { initPhysics, RAPIER, solidQueryGroups } from "../../physics";
import { qIdentity, v3 } from "../../math";
import { parseSoloAction } from "../actions";
import { insideJail } from "../maps/museum";
import { DRAWERS, searchPlaces, storeX } from "../maps/museum-storage";
import { soloRules } from "../rules";
import { act, moveFighterTo, startMuseumMatch } from "./test-match";

beforeAll(() => initPhysics());
const people = ["a", "b", "c"].map((id, seat) => ({id, name: id, seat}));

it.each(museumSizeOptions)("keeps every key hiding place reachable on the %s map", museumSize => {
  const s = startMuseumMatch(people, { museumSize, npcCount: 4 });
  const m = s.game.museum!, {world} = s.game;
  try {
    const thief = [...m.roles.keys()].find(id => m.roles.get(id)?.role === "thief")!;
    for (const f of s.game.fighters) {
      expect(insideJail(f.doll.part("pelvis").translation(), m.spec)).toBe(m.roles.get(f.person.id)?.role === "police");
    }
    for (const side of [-1, 1]) {
      const x = storeX(m.spec) * side;
      const ray = new RAPIER.Ray(v3(x, 2, -m.spec.halfD + 1), v3(0, 0, -1));
      expect(world.castRay(ray, 6, true, undefined, solidQueryGroups)).toBeNull();
    }
    searchPlaces(m.spec).forEach((place, index) => {
      const { x, y, z, kind } = place;
      const front = kind === "cabinet" || kind === "counter";
      const feet = v3(x - (front ? 0 : 1.05), y, z + (front ? 1.1 : 0));
      expect(world.intersectionWithShape(v3(feet.x, y + 0.95, feet.z), qIdentity(),
        new RAPIER.Cuboid(0.32, 0.85, 0.32), undefined, solidQueryGroups), place.room).toBeNull();
      moveFighterTo(s, thief, feet.x, y, feet.z);
      const prompts = () => museumInteractions(soloRules.getPlayerView(s, thief), thief);
      for (let drawer = 0; drawer < (kind === "cabinet" ? DRAWERS : 1); drawer++) {
        Object.assign(m.gateKey, { index, drawer, found: false });
        expect(prompts().e?.kind, place.room).toBe("search");
        act(s, thief, {type: "search", round: s.round});
        expect(m.gateKey.found, place.room).toBe(true);
        if (kind !== "cabinet") continue;
        expect(m.gateKey.open[index]).toBe(1 << drawer);
        act(s, thief, {type: "search", round: s.round});
        expect(m.gateKey.open[index]).toBe(0);
        expect(prompts().q?.kind).toBe("nextDrawer");
        act(s, thief, {type: "nextDrawer", round: s.round});
      }
    });
  } finally { world.free(); }
});

it("keeps the hiding place private and shares the key only with thieves, with E and delivery checks at the gate", () => {
  const s = startMuseumMatch(people);
  const m = s.game.museum!;
  try {
    const [a, b] = [...m.roles.keys()].filter(id => m.roles.get(id)?.role === "thief");
    const cop = [...m.roles.keys()].find(id => id !== a && id !== b)!;
    const view = (id: string) => soloRules.getPlayerView(s, id).museum!;
    for (const type of ["search", "nextDrawer", "unlockGate"]) {
      expect(parseSoloAction({type, round: s.round})).toEqual({type, round: s.round});
    }
    expect(view(a).gate).not.toHaveProperty("index");
    expect(view(a).gate.reveal).toBeNull();
    expect(view(a).gate.clue).toBe("");
    Object.assign(m.gateKey, {index: 0, drawer: 0});
    const p = searchPlaces(m.spec)[0];
    moveFighterTo(s, a, 0, 0, 0);
    act(s, a, {type: "search", round: s.round});
    moveFighterTo(s, cop, p.x, p.y, p.z + 1);
    act(s, cop, {type: "search", round: s.round});
    expect(m.gateKey.found).toBe(false);
    moveFighterTo(s, a, p.x, p.y, p.z + 1);
    act(s, a, {type: "search", round: s.round});
    expect(view(b).gate.found).toBe(true);
    expect(view(b).self?.hasKey).toBe(false);
    expect(view(cop).gate.reveal).toBeNull();
    moveFighterTo(s, b, 0, 0, m.spec.halfD - 2);
    act(s, b, {type: "unlockGate", round: s.round});
    expect(m.exitOpen).toBe(false);
    for (const id of m.order) m.artworks[id].loot = {kind: "delivered"};
    act(s, a, {type: "unlockGate", round: s.round});
    expect(m.exitOpen).toBe(false);
    act(s, b, {type: "unlockGate", round: s.round});
    expect(m.exitOpen).toBe(true);
    expect(m.jailDoorOpen).toBe(false);
  } finally { s.game.world.free(); }
});
