import { beforeAll, describe, expect, it } from "vitest";
import { defaultLook } from "../../look";
import { add, qIdentity, v3 } from "../../math";
import { museumSizeOptions, type MuseumSize } from "../../mode";
import { BODY_STRIDE } from "../../snapshot";
import { initPhysics, RAPIER } from "../../physics";
import { buildArena } from "../build-arena";
import {
  FLOOR2_Y,
  HEIST_TIME,
  insideJail,
  museumArenaLayout,
  museumForwardPath,
  museumNavGraph,
  museumSpec,
  nextMuseumWaypoint,
  ROOF_Y,
} from "../maps/museum";
import { seatApproachPoint } from "../../ragdoll/sit-pose";
import { soloRules, type SoloState } from "../rules";
import type { SoloAction } from "../actions";
import { ART_PIXELS, computeSimilarity } from "./artworks";
import { museumAlert, museumInteractions, museumNotion } from "../../../client/components/museum-hud";

beforeAll(() => initPhysics());

function act(state: SoloState, id: string, action: SoloAction) {
  soloRules.apply(state, id, action, 0);
}

function startMuseumMatch(
  players: { id: string; name: string; seat: number }[],
  settings: { policeCount?: number; paintings?: number; heistDuration?: number; minSimilarity?: number; npcCount?: number; museumSize?: MuseumSize } = {},
) {
  let seed = 0.25;
  const random = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const state = soloRules.create({
    matchId: "m-test",
    players,
    settings: { mode: "solo", map: "museum-heist", maxHp: 100, target: 3, ...settings },
    random,
  });
  for (const p of players) {
    act(state, p.id, { type: "ready", round: state.round });
  }
  for (let i = 0; i < 200 && state.game.phase !== "fight"; i++) {
    soloRules.step(state, 1 / 60, 0);
  }
  return state;
}

function moveFighterTo(state: SoloState, id: string, x: number, y: number, z: number) {
  const f = state.game.fighters.find((item) => item.person.id === id)!;
  const cur = f.doll.part("pelvis").translation();
  const dx = x - cur.x;
  const dy = y + 0.65 - cur.y;
  const dz = z - cur.z;
  for (const body of f.doll.bodies) {
    const p = body.translation();
    body.setTranslation(v3(p.x + dx, p.y + dy, p.z + dz), true);
    body.setLinvel(v3(0, 0, 0), true);
  }
}

describe("museum-heist 3-size 2-floor museum with separate annex prison", () => {
  it.each(museumSizeOptions)(
    "validates %s museum geometry: spawns, 2-floor artworks, stairs + handrails, roof, and separate outside prison annex",
    (size) => {
      const spec = museumSpec(size);
      const arena = museumArenaLayout(size, 10);
      const world = buildArena(arena);
      try {
        world.step();
        // 1. All spawns (Police, Thief, scattered NPC), 2-floor artworks, and Separate Annex Prison points sit unobstructed on real floors
        const spots = [
          ...spec.policeStarts,
          ...spec.thiefStarts,
          ...spec.npcStarts,
          ...spec.artworks.map((a) => a.viewAt),
          spec.jail.inside,
          spec.jail.release,
        ];
        for (const [x, y, z] of spots) {
          const pos = v3(x, y, z);
          const hit = world.castRay(new RAPIER.Ray(add(pos, v3(0, 0.4, 0)), v3(0, -1, 0)), 0.65, true);
          expect(hit?.timeOfImpact, `${size} ${JSON.stringify(pos)}`).toBeCloseTo(0.4, 1);
          const obstacle = world.intersectionWithShape(
            add(pos, v3(0, 1.08, 0)),
            qIdentity(),
            new RAPIER.Cuboid(0.35, 0.9, 0.35),
          );
          expect(obstacle, `${size} ${JSON.stringify(pos)}`).toBeNull();
        }

        // Verify scattered NPC spawns NEVER overlap player spawns or each other on the same floor!
        for (let i = 0; i < spec.npcStarts.length; i++) {
          const a = spec.npcStarts[i];
          for (const b of [...spec.thiefStarts, ...spec.policeStarts]) {
            if (Math.abs(a[1] - b[1]) > 2) continue;
            expect(Math.hypot(a[0] - b[0], a[2] - b[2]), `${size} npc[${i}] vs player`).toBeGreaterThanOrEqual(2.0);
          }
          for (let j = i + 1; j < spec.npcStarts.length; j++) {
            const b = spec.npcStarts[j];
            if (Math.abs(a[1] - b[1]) > 2) continue;
            expect(Math.hypot(a[0] - b[0], a[2] - b[2]), `${size} npc[${i}] vs npc[${j}]`).toBeGreaterThanOrEqual(2.2);
          }
        }

        // 2. Smooth stairs AND solid sloped side handrails block side-clipping!
        const { stair } = spec;
        const midZ = (stair.zBottom + stair.zTop) / 2;
        for (const sx of [-stair.xOffset, stair.xOffset]) {
          const botHit = world.castRay(new RAPIER.Ray(v3(sx, 2, stair.zBottom - 0.5), v3(0, -1, 0)), 4, true);
          const midHit = world.castRay(new RAPIER.Ray(v3(sx, 5, midZ), v3(0, -1, 0)), 6, true);
          const topHit = world.castRay(new RAPIER.Ray(v3(sx, 7, stair.zTop + 0.5), v3(0, -1, 0)), 6, true);
          expect(2 - botHit!.timeOfImpact).toBeCloseTo((0.5 / stair.run) * FLOOR2_Y, 1);
          expect(5 - midHit!.timeOfImpact).toBeCloseTo(FLOOR2_Y / 2, 1);
          expect(7 - topHit!.timeOfImpact).toBeCloseTo(((stair.run - 0.5) / stair.run) * FLOOR2_Y, 1);

          // Side raycast into stair handrail must hit solid collider (no wall-clipping!)
          const railHit = world.castRay(
            new RAPIER.Ray(v3(sx - stair.width / 2 - 1.2, FLOOR2_Y / 2 + 0.5, midZ), v3(1, 0, 0)),
            2.0,
            true,
          );
          expect(railHit).not.toBeNull();
        }
        // Flush staircases against wing partition wall -> ZERO narrow trap crevice behind stairs!
        expect(spec.wingX - (stair.xOffset + stair.width / 2)).toBeLessThanOrEqual(0.3);

        // 3. Solid roof encloses the main gallery at ROOF_Y
        const roofHit = world.castRay(new RAPIER.Ray(v3(0, 5, 0), v3(0, 1, 0)), 8, true);
        expect(roofHit).not.toBeNull();
        expect(5 + roofHit!.timeOfImpact).toBeCloseTo(ROOF_Y, 1);

        // 4. Separate Prison Annex sits completely OUTSIDE the West Gallery Wall (x < -halfW)!
        expect(spec.jail.inside[0]).toBeLessThan(-spec.halfW - 5);
        // Security corridor doorway from gallery out to the Separate Prison Annex is open & unobstructed!
        const corrOpen = world.castRay(
          new RAPIER.Ray(v3(-spec.halfW + 1.2, 1.2, spec.jail.corridorZ), v3(-1, 0, 0)),
          6.0,
          true,
        );
        expect(corrOpen).toBeNull();
        // Heavy fixed iron bars flank the 2.3m swinging cell gate opening (test bar offset +2.2m from center)
        const barsHit = world.castRay(
          new RAPIER.Ray(v3(spec.jail.barsX + 1.5, 1.2, spec.jail.corridorZ + 2.2), v3(-1, 0, 0)),
          3.0,
          true,
        );
        expect(barsHit).not.toBeNull();
        // Extra-spacious WC (11.4m × 11.6m + 3 stalls), Royal Dining Hall (12.4m × 11.6m + 6 chairs), Kitchen (10.6m × 11.6m),
        // and large Tầng 2 Disco Dance Floor (6.2m × 6.2m)!
        expect(spec.wc.maxX - spec.wc.minX).toBeGreaterThanOrEqual(11);
        expect(spec.wc.maxZ - spec.wc.minZ).toBeGreaterThanOrEqual(11);
        expect(spec.wc.stalls).toHaveLength(3);
        expect(spec.dining.maxX - spec.dining.minX).toBeGreaterThanOrEqual(12);
        expect(spec.dining.maxZ - spec.dining.minZ).toBeGreaterThanOrEqual(11);
        expect(spec.kitchen.maxX - spec.kitchen.minX).toBeGreaterThanOrEqual(10);
        expect(spec.dance.y).toBe(FLOOR2_Y);
        expect(spec.dance.floorMaxX - spec.dance.floorMinX).toBeGreaterThanOrEqual(6);
        expect(spec.seats.filter((s) => s.kind === "chair")).toHaveLength(8);
        const wcFloorHit = world.castRay(new RAPIER.Ray(v3(spec.halfW + 3.0, 0.5, spec.wc.z), v3(0, -1, 0)), 1.0, true);
        expect(wcFloorHit?.timeOfImpact).toBeCloseTo(0.5, 1);
        const wcArchClear = world.castRay(new RAPIER.Ray(v3(spec.halfW - 1.0, 1.2, spec.wc.z), v3(1, 0, 0)), 3.2, true);
        expect(wcArchClear).toBeNull();
        const diningFloorHit = world.castRay(new RAPIER.Ray(v3(spec.dining.minX + 1.4, 0.5, spec.dining.z), v3(0, -1, 0)), 1.0, true);
        expect(diningFloorHit?.timeOfImpact).toBeCloseTo(0.5, 1);
        const kitchenFloorHit = world.castRay(new RAPIER.Ray(v3((spec.kitchen.minX + spec.kitchen.maxX) / 2, 0.5, spec.kitchen.z), v3(0, -1, 0)), 1.0, true);
        expect(kitchenFloorHit?.timeOfImpact).toBeCloseTo(0.5, 1);
        // Outdoor South Courtyard & Escape Street outside the open Exit Door (ZERO empty sky!)
        const exitOpenClear = world.castRay(new RAPIER.Ray(v3(0, 1.2, spec.halfD - 1.5), v3(0, 0, 1)), 4.0, true);
        expect(exitOpenClear).toBeNull();
        const plazaHit = world.castRay(new RAPIER.Ray(v3(0, 0.5, spec.halfD + 4.0), v3(0, -1, 0)), 1.0, true);
        expect(plazaHit?.timeOfImpact).toBeCloseTo(0.5, 1);
        const roadHit = world.castRay(new RAPIER.Ray(v3(0, 0.5, spec.truck.z), v3(0, -1, 0)), 1.0, true);
        expect(roadHit?.timeOfImpact).toBeCloseTo(0.5, 1);
        // Solid Library Mahogany Bookshelf collider blocks walking straight through bookshelves!
        const bookshelfHit = world.castRay(
          new RAPIER.Ray(v3(spec.wingCenterX, 1.2, -spec.halfD + 2.0), v3(0, 0, -1)),
          1.8,
          true,
        );
        expect(bookshelfHit).not.toBeNull();
        expect(bookshelfHit!.timeOfImpact).toBeLessThan(1.4);
      } finally {
        world.free();
      }
    },
  );

  it("clones every Thief player's exact outfit onto physics-driven visitor NPCs (4 Thieves => >= 4 twin NPCs)", () => {
    const state = startMuseumMatch(
      [
        { id: "p1", name: "T1", seat: 0 },
        { id: "p2", name: "T2", seat: 1 },
        { id: "p3", name: "T3", seat: 2 },
        { id: "p4", name: "T4", seat: 3 },
        { id: "p5", name: "Cop", seat: 4 },
      ],
      { policeCount: 1, paintings: 4, museumSize: "large" },
    );
    try {
      const m = state.game.museum!;
      const thieves = state.people.filter((p) => m.roles.get(p.id)?.role === "thief");
      expect(thieves).toHaveLength(4);
      // Large map (7–10 players) spawns 20 zero-lag player-matched visitor NPCs!
      const visitors = m.npcs.filter((n) => n.kind === "visitor");
      expect(visitors).toHaveLength(20);
      expect(visitors.every((n) => n.doll === null)).toBe(true);

      // Each Thief equips a distinct custom outfit -> 100% of ALL visitor NPCs wear ONLY Thief skins (NO random outfits)!
      thieves.forEach((thief, i) => {
        const customLook = { ...defaultLook(i), hat: i + 3, shirt: i + 2, hair: i + 1 };
        act(state, thief.id, { type: "look", look: customLook, round: state.round });
      });

      const allowedLooks = new Set(thieves.map((t) => JSON.stringify(t.look)));
      expect(visitors.every((n) => allowedLooks.has(JSON.stringify(n.look)))).toBe(true);
      for (const thief of thieves) {
        const matchingNpcs = visitors.filter((n) => JSON.stringify(n.look) === JSON.stringify(thief.look));
        expect(matchingNpcs.length).toBeGreaterThanOrEqual(4);
      }
    } finally {
      state.game.world.free();
    }
  });

  it("requires standing within extended 4.2m range for 2.0s before pickpocketing the Police key", () => {
    const state = startMuseumMatch(
      [
        { id: "p1", name: "A", seat: 0 },
        { id: "p2", name: "B", seat: 1 },
      ],
      { policeCount: 1, paintings: 3, museumSize: "small" },
    );
    try {
      const m = state.game.museum!;
      const copId = [...m.roles.entries()].find(([, r]) => r.role === "police")![0];
      const thiefId = [...m.roles.entries()].find(([, r]) => r.role === "thief")![0];

      // Stand 3.4m away from Police (wider than old 2.35m, inside new 4.2m PICKPOCKET_RANGE!)
      moveFighterTo(state, copId, 0, 0, 0);
      moveFighterTo(state, thiefId, 3.4, 0, 0);

      // After only 0.5s, pickpocket must NOT be ready yet
      for (let i = 0; i < 30; i++) soloRules.step(state, 1 / 60, 0);
      act(state, thiefId, { type: "escape", round: state.round });
      expect(m.roles.get(thiefId)?.hasKey).toBe(false);
      expect(soloRules.getPlayerView(state, thiefId).museum?.self?.pickpocketPct).toBeGreaterThan(15);

      // Stand near Police for the full 2.0s dwell time -> now E steals the key cleanly!
      for (let i = 0; i < 100; i++) soloRules.step(state, 1 / 60, 0);
      expect(soloRules.getPlayerView(state, thiefId).museum?.self?.pickpocketPct).toBe(100);
      act(state, thiefId, { type: "escape", round: state.round });
      expect(m.roles.get(thiefId)?.hasKey).toBe(true);
      expect(m.roles.get(copId)?.hasKey).toBe(false);
    } finally {
      state.game.world.free();
    }
  });

  it("hoists caught Thief overhead until teammate rams Police to drop them, and only wins once locked in Separate Prison Annex", () => {
    const state = startMuseumMatch(
      [
        { id: "p1", name: "A", seat: 0 },
        { id: "p2", name: "B", seat: 1 },
        { id: "p3", name: "C", seat: 2 },
      ],
      { policeCount: 1, paintings: 3, museumSize: "small" },
    );
    try {
      const m = state.game.museum!;
      const copId = [...m.roles.entries()].find(([, r]) => r.role === "police")![0];
      const [thiefA, thiefB] = [...m.roles.entries()].filter(([, r]) => r.role === "thief").map(([id]) => id);
      const copFighter = state.game.fighters.find((f) => f.person.id === copId)!;
      const thiefAFighter = state.game.fighters.find((f) => f.person.id === thiefA)!;

      // Police grabs ThiefA -> enters overhead carry (NOT jailed yet, game continues!)
      moveFighterTo(state, thiefB, 10, 0, 6);
      moveFighterTo(state, copId, 0, 0, 0);
      moveFighterTo(state, thiefA, 0, 0, 1.3);
      act(state, copId, {
        type: "input",
        mx: 0,
        mz: 0,
        j: false,
        s: false,
        c: false,
        yaw: 0,
        pitch: 0,
        l: false,
        r: false,
        seq: 1,
        round: state.round,
      });
      act(state, copId, { type: "throw", round: state.round, seq: 2 });
      expect(m.carries).toHaveLength(1);
      for (let i = 0; i < 30; i++) soloRules.step(state, 1 / 60, 0);
      expect(copFighter.pilot.pose?.kind).toBe("arrest-carry");
      expect(thiefAFighter.pilot.pose?.kind).toBe("caught-carry");
      expect(m.roles.get(thiefA)?.jailed).toBe(false);
      // Clean HUD: no static/carry/pickpocket-0% note clutter on screen!
      expect(museumNotion(soloRules.getPlayerView(state, thiefA), thiefA)).toBeNull();
      expect(museumNotion(soloRules.getPlayerView(state, copId), copId)).toBeNull();

      // Teammate ThiefB runs up & shoves Police (F) -> Police stunned & ThiefA drops free!
      const cp = copFighter.doll.part("pelvis").translation();
      moveFighterTo(state, thiefB, cp.x + 1.1, 0, cp.z);
      act(state, thiefB, { type: "throw", round: state.round, seq: 1 });
      expect(m.carries).toHaveLength(0);
      expect(copFighter.health.stunnedUntil).toBeGreaterThan(state.game.seconds + 2.0);
      expect(m.roles.get(thiefA)?.jailed).toBe(false);

      // Clear stun & immunity -> Police catches ThiefA again, opens cell gate, drops ThiefA inside, and closes gate!
      copFighter.health.stunnedUntil = 0;
      thiefAFighter.health.immuneUntil = 0;
      moveFighterTo(state, copId, 0, 0, 0);
      moveFighterTo(state, thiefA, 0, 0, 1.3);
      act(state, copId, { type: "throw", round: state.round, seq: 3 });
      expect(m.carries).toHaveLength(1);

      // Thief without key CANNOT open the Prison Cell Gate!
      moveFighterTo(state, thiefB, m.spec.jail.door.x, 0, m.spec.jail.door.z);
      act(state, thiefB, { type: "doorToggle", round: state.round });
      expect(m.jailDoorOpen).toBe(false);

      // Police walks to cell gate -> presses E (`doorToggle`) to OPEN gate -> steps inside -> presses F to DROP ThiefA!
      moveFighterTo(state, copId, m.spec.jail.door.x, 0, m.spec.jail.door.z);
      act(state, copId, { type: "doorToggle", round: state.round });
      expect(m.jailDoorOpen).toBe(true);
      moveFighterTo(state, copId, m.spec.jail.inside[0], 0, m.spec.jail.inside[2]);
      act(state, copId, { type: "throw", round: state.round, seq: 4 });
      expect(m.carries).toHaveLength(0);
      moveFighterTo(state, thiefA, m.spec.jail.inside[0], 0, m.spec.jail.inside[2]);
      soloRules.step(state, 1 / 60, 0);
      // Gate is still OPEN -> ThiefA is NOT locked yet (can run out to escape!)
      expect(m.roles.get(thiefA)?.jailed).toBe(false);

      // Police steps outside & presses E (`doorToggle`) to CLOSE & LOCK the gate -> ThiefA is now JAILED!
      moveFighterTo(state, copId, m.spec.jail.door.x, 0, m.spec.jail.door.z);
      act(state, copId, { type: "doorToggle", round: state.round });
      expect(m.jailDoorOpen).toBe(false);
      soloRules.step(state, 1 / 60, 0);
      expect(m.roles.get(thiefA)?.jailed).toBe(true);
      expect(insideJail(thiefAFighter.doll.part("pelvis").translation(), m.spec)).toBe(true);

      // Opening the cell gate again lets ThiefA run right out & escape!
      act(state, copId, { type: "doorToggle", round: state.round });
      expect(m.jailDoorOpen).toBe(true);
      moveFighterTo(state, thiefA, m.spec.jail.release[0], 0, m.spec.jail.release[2]);
      soloRules.step(state, 1 / 60, 0);
      expect(m.roles.get(thiefA)?.jailed).toBe(false);

      // Test 3 Independent WC Private Stall Doors, smooth Sit-Down -> Hold -> Stand-Up animations (ZERO teleport!), and Tầng 2 Disco!
      const stall1 = m.spec.wc.stalls[1];
      moveFighterTo(state, thiefB, stall1.doorAt.x - 0.6, 0, stall1.doorAt.z);
      expect(m.wcStallOpen).toEqual([false, false, false]);
      act(state, thiefB, { type: "doorToggle", round: state.round });
      expect(m.wcStallOpen).toEqual([false, true, false]);
      const toilet = m.spec.seats[1];
      moveFighterTo(state, thiefB, toilet.at[0] - 0.72, 0, toilet.at[2]);
      act(state, thiefB, { type: "roomAction", round: state.round });
      soloRules.step(state, 1 / 60, 0);
      const thiefBFighter = state.game.fighters.find((f) => f.person.id === thiefB)!;
      // Starts with smooth sit-down animation (`down`), NOT instant teleport to `hold`!
      expect(thiefBFighter.pilot.pose?.kind).toBe("sit");
      if (thiefBFighter.pilot.pose?.kind === "sit") {
        expect(thiefBFighter.pilot.pose.phase).toBe("down");
        expect(thiefBFighter.pilot.pose.progress).toBeLessThan(0.2);
      }
      // After 0.6s completes sit-down into `hold` cleanly ON TOP of seat (pelvis > 0.76m!)
      for (let i = 0; i < 40; i++) soloRules.step(state, 1 / 60, 0);
      if (thiefBFighter.pilot.pose?.kind === "sit") {
        expect(thiefBFighter.pilot.pose.phase).toBe("hold");
      }
      expect(thiefBFighter.doll.part("pelvis").translation().y).toBeGreaterThan(0.76);

      // Press Q to trigger smooth Stand-Up animation (`up`) -> stands smoothly in front of toilet!
      act(state, thiefB, { type: "roomAction", round: state.round });
      soloRules.step(state, 1 / 60, 0);
      if (thiefBFighter.pilot.pose?.kind === "sit") {
        expect(thiefBFighter.pilot.pose.phase).toBe("up");
      }
      for (let i = 0; i < 35; i++) soloRules.step(state, 1 / 60, 0);
      expect(m.roles.get(thiefB)?.seatId).toBe(-1);
      expect(thiefBFighter.pilot.pose).toBeUndefined();

      // Dance on the Upstairs Tầng 2 Disco Dance Floor!
      moveFighterTo(state, thiefB, m.spec.dance.x, FLOOR2_Y, m.spec.dance.z);
      act(state, thiefB, { type: "roomAction", round: state.round });
      soloRules.step(state, 1 / 60, 0);
      expect(thiefBFighter.pilot.pose?.kind).toBe("dance");
    } finally {
      state.game.world.free();
    }
  });

  it("enforces minSimilarity and runs full 4-stage heist animation (photo -> draw -> takeoff -> hang) + direct 360° artifact theft", () => {
    const state = startMuseumMatch(
      [
        { id: "p1", name: "A", seat: 0 },
        { id: "p2", name: "B", seat: 1 },
      ],
      { policeCount: 1, paintings: 3, minSimilarity: 35, museumSize: "medium" },
    );
    try {
      const m = state.game.museum!;
      const thiefId = [...m.roles.entries()].find(([, r]) => r.role === "thief")![0];
      const copId = [...m.roles.entries()].find(([, r]) => r.role === "police")![0];
      const thiefFighter = state.game.fighters.find((f) => f.person.id === thiefId)!;
      const art = m.spec.artworks[4]; // Tầng 2 Hoa Hướng Dương

      moveFighterTo(state, copId, m.spec.halfW - 3, 0, -m.spec.halfD + 3);
      moveFighterTo(state, thiefId, art.viewAt[0], art.viewAt[1], art.viewAt[2]);
      // Near painting -> strict 3D object interactions show [Q] Ngắm & [E] Trộm; bottom-center HUD stays completely clean!
      const nearArtView = soloRules.getPlayerView(state, thiefId);
      const artInteract = museumInteractions(nearArtView, thiefId);
      expect(artInteract.q?.key).toBe("Q");
      expect(artInteract.q?.kind).toBe("admire");
      expect(artInteract.e?.key).toBe("E");
      expect(artInteract.e?.kind).toBe("heistStart");
      expect(museumNotion(nearArtView, thiefId)).toBeNull();

      // Near a bench -> ONLY Q (`Ngồi`) is active; E is strictly `null` (pressing E never triggers Q actions!)
      const benchSeat = m.spec.seats[3];
      moveFighterTo(state, thiefId, benchSeat.at[0], benchSeat.at[1], benchSeat.at[2] + 0.8);
      const benchView = soloRules.getPlayerView(state, thiefId);
      const benchInteract = museumInteractions(benchView, thiefId);
      expect(benchInteract.q?.key).toBe("Q");
      expect(benchInteract.q?.kind).toBe("roomAction");
      expect(benchInteract.e).toBeNull();
      expect(museumNotion(benchView, thiefId)).toBeNull();

      // Move back in front of painting before continuing heist tests
      moveFighterTo(state, thiefId, art.viewAt[0], art.viewAt[1], art.viewAt[2]);

      // Police turning on UV flashlight raises right arm into `uv-hold` aim pose!
      const copFighter = state.game.fighters.find((f) => f.person.id === copId)!;
      act(state, copId, { type: "uvToggle", round: state.round });
      act(state, thiefId, { type: "admire", round: state.round });
      soloRules.step(state, 1 / 60, 0);
      expect(thiefFighter.pilot.pose?.kind).toBe("admire");
      expect(copFighter.pilot.pose?.kind).toBe("uv-hold");
      act(state, copId, { type: "uvToggle", round: state.round }); // turn UV off again before checking hidden stains

      // Step 1: Press E (`heistStart`) on painting -> opens interactive PhotoCaptureModal (`photoOpen`)!
      // Stays in `photo` until the player frames & snaps at the right angle (`heistPhotoDone`)!
      act(state, thiefId, { type: "heistStart", artwork: art.id, round: state.round });
      for (let i = 0; i < 90; i++) soloRules.step(state, 1 / 60, 0);
      expect(m.roles.get(thiefId)?.heistStage).toBe("photo");
      expect(m.roles.get(thiefId)?.photoOpen).toBe(art.id);
      expect(thiefFighter.pilot.pose?.kind).toBe("heist-photo");

      // Step 1 passed (`heistPhotoDone`) -> transitions cleanly to Step 2 (`draw`, opens 2D PaintingStudio)!
      act(state, thiefId, { type: "heistPhotoDone", artwork: art.id, round: state.round });
      soloRules.step(state, 1 / 60, 0);
      expect(m.roles.get(thiefId)?.heistStage).toBe("draw");
      expect(m.roles.get(thiefId)?.photoOpen).toBe(-1);
      expect(m.roles.get(thiefId)?.painting).toBe(art.id);
      expect(thiefFighter.pilot.pose?.kind).toBe("heist-draw");

      // Drawing a completely blank canvas (< minSimilarity 35%) MUST be rejected!
      const blank = "1".repeat(ART_PIXELS);
      expect(computeSimilarity(art.reference, blank)).toBeLessThan(35);
      act(state, thiefId, { type: "heistPaste", artwork: art.id, pixels: blank, round: state.round });
      expect(m.roles.get(thiefId)?.heistStage).toBe("draw");
      expect(m.artworks[art.id].stolen).toBe(false);

      // Submit valid painting (>= 35%) -> Step 3a (`takeoff`: pull down) -> Step 3b (`bag`: stash in bag) -> Step 4 (`hang`: mount forgery)!
      const goodFake = art.reference.slice(0, 180) + "2".repeat(ART_PIXELS - 180);
      expect(computeSimilarity(art.reference, goodFake)).toBeGreaterThanOrEqual(35);
      act(state, thiefId, { type: "heistPaste", artwork: art.id, pixels: goodFake, round: state.round });
      soloRules.step(state, 1 / 60, 0);
      expect(m.roles.get(thiefId)?.heistStage).toBe("takeoff");
      expect(thiefFighter.pilot.pose?.kind).toBe("heist-takeoff");

      // Advance 1.0s -> enters Step 3b (`bag`: tuck real painting into Thief Loot Bag)!
      for (let i = 0; i < 60; i++) soloRules.step(state, 1 / 60, 0);
      expect(m.roles.get(thiefId)?.heistStage).toBe("bag");
      expect(thiefFighter.pilot.pose?.kind).toBe("heist-bag");

      // Advance 0.95s -> enters Step 4 (`hang`: lift forgery back onto frame)!
      for (let i = 0; i < 58; i++) soloRules.step(state, 1 / 60, 0);
      expect(m.roles.get(thiefId)?.heistStage).toBe("hang");
      expect(thiefFighter.pilot.pose?.kind).toBe("heist-hang");

      // Advance 1.0s -> completes swap & broadcasts concise location-only alert!
      for (let i = 0; i < 62; i++) soloRules.step(state, 1 / 60, 0);
      expect(m.artworks[art.id].stolen).toBe(true);
      expect(m.artworks[art.id].similarity).toBe(computeSimilarity(art.reference, goodFake));
      const copView = soloRules.getPlayerView(state, copId);
      expect(copView.museum?.alert.location).toBe("Tầng 2 · Phòng Tây");
      expect(copView.museum?.stained).toHaveLength(0);
      const copBanner = museumAlert(copView);
      expect(copBanner?.badge).toBe("BÁO ĐỘNG");
      expect(copBanner?.text).toBe("Tầng 2 · Phòng Tây (1/3)");

      // Steal 2 3D Artifacts (#7 Crown from BEHIND pedestal, #8 Golden Cat) -> MUST pass 3-Ring Laser Security Lock + Grab animation (NOT instant 1-press!)
      const crown = m.spec.artworks[7];
      moveFighterTo(state, thiefId, crown.at[0], 0, crown.at[2] - 2.0);
      act(state, thiefId, { type: "heistStart", artwork: crown.id, round: state.round });
      expect(m.artworks[crown.id].stolen).toBe(false);
      expect(m.roles.get(thiefId)?.artifactOpen).toBe(crown.id);
      expect(m.roles.get(thiefId)?.heistStage).toBe("artifact-lock");
      // Missing a laser ring trips immediate Police sensor alarm!
      act(state, thiefId, { type: "artifactTrip", artwork: crown.id, round: state.round });
      expect(m.lastTheftLocation).toContain("Chạm cảm biến");
      // Disarming all 3 rings -> physical `artifact-grab` animation -> artifact disappears!
      act(state, thiefId, { type: "artifactDone", artwork: crown.id, round: state.round });
      soloRules.step(state, 1 / 60, 0);
      expect(m.roles.get(thiefId)?.heistStage).toBe("artifact-grab");
      for (let i = 0; i < 86; i++) soloRules.step(state, 1 / 60, 0);
      expect(m.artworks[crown.id].stolen).toBe(true);

      const cat = m.spec.artworks[8];
      moveFighterTo(state, thiefId, cat.at[0], 0, cat.at[2] + 2.0);
      act(state, thiefId, { type: "heistStart", artwork: cat.id, round: state.round });
      act(state, thiefId, { type: "artifactDone", artwork: cat.id, round: state.round });
      for (let i = 0; i < 86; i++) soloRules.step(state, 1 / 60, 0);
      expect(m.artworks[cat.id].stolen).toBe(true);
      expect(m.exitOpen).toBe(true);

      // Stepping at the doorway does NOT instantly win anymore — must run outside to Getaway Truck, load loot (`E`), and watch truck drive away!
      moveFighterTo(state, thiefId, m.spec.exitGate.x, 0, m.spec.exitGate.minZ + 0.5);
      soloRules.step(state, 1 / 60, 0);
      expect(state.game.phase).toBe("fight");

      // Run outside onto the courtyard right beside the parked Getaway Truck -> strict [E] `Chất đồ lên xe` appears!
      const loadAt = m.spec.truck.loadAt;
      moveFighterTo(state, thiefId, loadAt[0], loadAt[1], loadAt[2]);
      const truckView = soloRules.getPlayerView(state, thiefId);
      const truckInteract = museumInteractions(truckView, thiefId);
      expect(truckInteract.e?.key).toBe("E");
      expect(truckInteract.e?.kind).toBe("truckLoad");
      act(state, thiefId, { type: "truckLoad", round: state.round });
      expect(m.escapePhase).toBe("loading");

      // Advance 1.5s loading -> transitions to `driving` getaway animation!
      for (let i = 0; i < 92; i++) soloRules.step(state, 1 / 60, 0);
      expect(m.escapePhase).toBe("driving");
      expect(state.game.phase).toBe("fight");

      // Advance drive-away until truck accelerates far down the street (`truckX > 35m`) -> Thieves Win!
      for (let i = 0; i < 180 && state.game.phase !== "done"; i++) {
        soloRules.step(state, 1 / 60, 0);
      }
      expect(m.truckX).toBeGreaterThan(35);
      expect(state.game.phase).toBe("done");
      expect(m.winnerTeam).toBe("thieves");
      expect(state.game.remaining).toBe(5);

      // During the 5s post-round aftermath, physics and player movement stay live!
      const beforeSec = state.game.seconds;
      soloRules.step(state, 1 / 60, 0);
      expect(state.game.seconds).toBeGreaterThan(beforeSec);
    } finally {
      state.game.world.free();
    }

    // Custom heistDuration (e.g. 60s), custom policeCount (5), and custom paintings goal (7) work end-to-end!
    const s2 = startMuseumMatch(
      [
        { id: "local", name: "Bạn", seat: 0 },
        { id: "dummy-1", name: "Cảnh sát", seat: 1 },
      ],
      { policeCount: 5, paintings: 7, heistDuration: 60, museumSize: "small" },
    );
    try {
      const m2 = s2.game.museum!;
      expect(m2.duration).toBe(60);
      expect(m2.goal).toBe(7);
      expect(m2.policeCount).toBe(5);
      // Local mode: 1 main dummy-1 officer + 4 extra physics AI officers = 5 total Police!
      expect(m2.npcs.filter((n) => n.kind === "officer")).toHaveLength(4);
      expect(soloRules.getPlayerView(s2, "local").museum?.duration).toBe(60);

      // Timeout loss ends at the configured 60s (NOT hardcoded HEIST_TIME 210s)!
      expect(60).toBeLessThan(HEIST_TIME);
      s2.game.seconds = 60 - 0.005;
      soloRules.step(s2, 1 / 60, 0);
      expect(s2.game.phase).toBe("done");
      expect(m2.winnerTeam).toBe("police");
      expect(s2.game.remaining).toBe(5);
    } finally {
      s2.game.world.free();
    }
  });

  it("supports configurable NPC count, preserves human Police chosen skin A, and lets Police sprint strongly while carrying a Thief", () => {
    const state = startMuseumMatch(
      [
        { id: "p1", name: "Alpha", seat: 0 },
        { id: "p2", name: "Beta", seat: 1 },
      ],
      { policeCount: 1, paintings: 3, museumSize: "small", npcCount: 24 },
    );
    try {
      const m = state.game.museum!;
      // Custom npcCount=24 overrides small map's default 10!
      expect(m.npcs.filter((n) => n.kind === "visitor")).toHaveLength(24);

      const copId = [...m.roles.entries()].find(([, r]) => r.role === "police")![0];
      const thiefId = [...m.roles.entries()].find(([, r]) => r.role === "thief")![0];
      const copFighter = state.game.fighters.find((f) => f.person.id === copId)!;

      // Human Police equips custom Skin A -> snapshot MUST preserve exact Skin A (NOT overwrite with policeUniform)!
      const skinA = { ...defaultLook(0), hat: 5, outfit: 2, shirt: 7, pants: 1, hair: 4 };
      act(state, copId, { type: "look", look: skinA, round: state.round });
      const view = soloRules.getPlayerView(state, thiefId);
      expect(view.scores.find((s) => s.id === copId)?.look).toEqual(skinA);

      // Police grabs Thief overhead and holds Shift -> sprints strongly with speedScale > 1.0!
      moveFighterTo(state, copId, 0, 0, 0);
      moveFighterTo(state, thiefId, 0, 0, 1.5);
      copFighter.pilot.input.yaw = 0;
      act(state, copId, { type: "throw", seq: 1, round: state.round });
      expect(m.carries).toHaveLength(1);
      for (let i = 0; i < 30; i++) soloRules.step(state, 1 / 60, 0); // finish 0.36s scoop
      act(state, copId, {
        type: "input",
        mx: 0,
        mz: 1,
        yaw: 0,
        pitch: 0,
        j: false,
        l: false,
        r: false,
        s: true,
        c: false,
        seq: 2,
        round: state.round,
      });
      soloRules.step(state, 1 / 60, 0);
      expect(copFighter.pilot.speedScale).toBeGreaterThan(1.0);
    } finally {
      state.game.world.free();
    }
  });

  it("nav graph has zero wall/railing/pedestal obstructions across all 3 sizes and real ragdoll NPCs match player speed & never run in place", () => {
    // 1. Raycast-verify EVERY same-floor nav edge across small, medium, and large maps!
    for (const size of museumSizeOptions) {
      const arena = museumArenaLayout(size, 10);
      const spec = arena.museum!;
      const graph = museumNavGraph(spec);
      const world = buildArena(arena, []);
      try {
        for (let i = 0; i < graph.nodes.length; i++) {
          const a = graph.nodes[i];
          for (const j of a.neighbors) {
            if (j <= i) continue;
            const b = graph.nodes[j];
            // Skip floor-changing stair ramp edges and closed jail gate edge
            if (Math.abs(a.p.y - b.p.y) > 1.0) continue;
            if ((a.id === "jail_vest" && b.id === "jail_cell") || (a.id === "jail_cell" && b.id === "jail_vest")) continue;
            const dx = b.p.x - a.p.x;
            const dz = b.p.z - a.p.z;
            const dist = Math.hypot(dx, dz);
            const hit = world.castRay(
              new RAPIER.Ray(v3(a.p.x, a.p.y + 0.9, a.p.z), v3(dx / dist, 0, dz / dist)),
              dist - 0.1,
              true,
            );
            expect(hit, `${size} nav edge ${a.id} -> ${b.id} must be unobstructed`).toBeNull();
          }
        }

        // Specifically test Tầng 2 North Balcony -> Tầng 2 South Bridge (must route around atrium, NEVER through railing!)
        const northBalcony = { x: 3.0, y: FLOOR2_Y, z: spec.stair.zTop - 1.5 };
        const southBridge = { x: 0, y: FLOOR2_Y, z: spec.halfD - spec.southBridgeD / 2 };
        const wp = nextMuseumWaypoint(northBalcony, southBridge, spec);
        expect(wp.z, `${size}: T2 North -> South must stay on North Balcony lane before turning into wing`).toBeLessThan(spec.stair.zTop);
      } finally {
        world.free();
      }
    }

    // 2. Live physics test: 15 real 11-body ragdoll NPCs match Thief walk speed 1:1 & move smoothly without stalling!
    const state = startMuseumMatch(
      [
        { id: "p1", name: "Thief", seat: 0 },
        { id: "dummy-1", name: "Cảnh sát", seat: 1 },
      ],
      { policeCount: 1, paintings: 3, museumSize: "medium", npcCount: 15 },
    );
    try {
      const m = state.game.museum!;
      const thief = state.game.fighters.find((f) => f.person.id === "p1")!;
      const visitors = m.npcs.filter((n) => n.kind === "visitor");
      expect(visitors).toHaveLength(15);

      const startPos = visitors.map((n) => ({ x: n.x, y: n.y, z: n.z }));

      // Force one NPC right onto Tầng 2 North Balcony aiming forward across the mezzanine loop,
      // and another NPC approaching a velvet bench to verify smooth NPC Sit-Down -> Hold -> Stand-Up!
      const bench = m.spec.seats[3];
      const appr = seatApproachPoint(bench.at, bench.yaw);
      const sittingNpc = visitors[1];
      sittingNpc.x = appr[0];
      sittingNpc.y = appr[1];
      sittingNpc.z = appr[2];
      sittingNpc.activity = "bench";
      sittingNpc.targetSeat = bench.id;
      sittingNpc.route = [];
      sittingNpc.sitPhase = "idle";
      sittingNpc.state = "walk";

      // Verify `museumForwardPath` NEVER reverses onto `prevNode` (zero U-turns!)
      const g = museumNavGraph(m.spec);
      const midIdx = g.indexById.get("c_mid")!;
      const nMidIdx = g.indexById.get("c_n_mid")!;
      const fwdPath = museumForwardPath(midIdx, nMidIdx, nMidIdx, m.spec, true);
      expect(fwdPath.length).toBeGreaterThan(1);
      expect(fwdPath[0]).not.toBe(nMidIdx);

      // Step 210 physics ticks (3.5 seconds) and measure real-time zero-lag performance, spring physics, and continuous roaming!
      const t0 = performance.now();
      let sawNpcSitDown = false;
      let sawNpcHold = false;
      let sawNpcStandUp = false;
      for (let i = 0; i < 210; i++) {
        soloRules.step(state, 1 / 60, 0);
        const phase: string = sittingNpc.sitPhase;
        if (phase === "down") sawNpcSitDown = true;
        if (phase === "hold") {
          sawNpcHold = true;
          sittingNpc.timer = 0; // trigger smooth stand-up animation immediately after reaching seated hold!
        }
        if (phase === "up") sawNpcStandUp = true;
      }
      const elapsedMs = performance.now() - t0;

      // NPC smoothly sat down, held seated pose, and stood back up with ZERO teleport!
      expect(sawNpcSitDown).toBe(true);
      expect(sawNpcHold).toBe(true);
      expect(sawNpcStandUp).toBe(true);
      expect(sittingNpc.sitPhase).toBe("idle");
      expect(sittingNpc.activity).toBe("tour");

      // Exact player-matched walking speed (`WALK_SPEED * 0.84 = 2.352 m/s`) & active spring wobble physics!
      const walkingNpc = visitors.find((n) => n.state === "walk" && n.speed > 1.8);
      expect(walkingNpc).toBeDefined();
      expect(walkingNpc!.speed).toBeGreaterThan(1.8);
      expect(walkingNpc!.speed).toBeLessThan(2.6);
      expect(Math.abs(walkingNpc!.leanPitch) + Math.abs(walkingNpc!.leanRoll) + Math.abs(walkingNpc!.bobY)).toBeGreaterThan(0.01);
      expect(thief.pilot.speedScale).toBe(0.84);

      // Every touring NPC continuously covers wide distance across the museum (NEVER stuck in place!)
      let movedCount = 0;
      visitors.forEach((n, i) => {
        expect(n.y).toBeGreaterThanOrEqual(0);
        const moved = Math.hypot(n.x - startPos[i].x, n.z - startPos[i].z);
        if (moved > 3.0 || n.sitPhase !== "idle" || n.state === "admire") movedCount++;
      });
      expect(movedCount).toBeGreaterThanOrEqual(13);
      // Every visitor packs all 11 ragdoll bodies in snapshots (matching real player anatomy!)
      const view = soloRules.getPlayerView(state, "p1");
      expect(view.museum?.npcs.every((n) => n.b.length === 11 * BODY_STRIDE)).toBe(true);
      // Zero-lag check: 210 ticks with 15 NPCs must stay ultra-fast (< 1000ms total!)
      expect(elapsedMs).toBeLessThan(1000);
    } finally {
      state.game.world.free();
    }
  });

  it("gives Visitor NPCs solid physical colliders, WC stall door/toilet interaction, and triggers Museum Panic chaos on wrong NPC arrest", () => {
    const state = startMuseumMatch(
      [
        { id: "p1", name: "Thief", seat: 0 },
        { id: "p2", name: "Cop", seat: 1 },
      ],
      { policeCount: 1, paintings: 3, museumSize: "medium", npcCount: 12 },
    );
    try {
      const m = state.game.museum!;
      const copId = [...m.roles.entries()].find(([, r]) => r.role === "police")![0];
      const thiefId = [...m.roles.entries()].find(([, r]) => r.role === "thief")![0];
      const copFighter = state.game.fighters.find((f) => f.person.id === copId)!;
      const visitors = m.npcs.filter((n) => n.kind === "visitor");

      // 1. Every Visitor NPC has a real solid kinematic Rapier capsule collider synced to its live position!
      expect(visitors.every((n) => n.body !== null && n.body.numColliders() === 1)).toBe(true);
      const wcNpc = visitors[0];
      const stall0 = m.spec.wc.stalls[0];
      const toilet0 = m.spec.seats[0];

      // 2. NPC interacts with WC Stall Door (opens -> enters -> closes -> sits on toilet -> stands -> opens -> exits -> closes!)
      wcNpc.x = stall0.doorAt.x - 1.15;
      wcNpc.y = 0;
      wcNpc.z = stall0.doorAt.z;
      wcNpc.activity = "bench";
      wcNpc.targetSeat = toilet0.id;
      wcNpc.wcStage = "to-door";
      wcNpc.route = [];
      wcNpc.sitPhase = "idle";
      wcNpc.state = "walk";

      let sawDoorOpen = false;
      let sawDoorClosedWhileSitting = false;
      let sawToiletSitHold = false;
      for (let i = 0; i < 240; i++) {
        soloRules.step(state, 1 / 60, 0);
        const phase: string = wcNpc.sitPhase;
        const stage: string = wcNpc.wcStage;
        if (m.wcStallOpen[0]) sawDoorOpen = true;
        if (phase === "hold") {
          sawToiletSitHold = true;
          if (!m.wcStallOpen[0]) sawDoorClosedWhileSitting = true;
          wcNpc.timer = 0; // finish sitting immediately so NPC opens door & exits!
        }
        if (sawToiletSitHold && stage === "none" && !m.wcStallOpen[0]) break;
      }
      expect(sawDoorOpen).toBe(true);
      expect(sawToiletSitHold).toBe(true);
      expect(sawDoorClosedWhileSitting).toBe(true);
      expect(wcNpc.wcStage).toBe("none");

      // 3. Police wrongly arrests an innocent Visitor NPC -> stuns Police & triggers 14s Museum Panic Alarm!
      const targetNpc = visitors[2];
      targetNpc.x = 0;
      targetNpc.y = 0;
      targetNpc.z = 1.4;
      targetNpc.sitPhase = "idle";
      moveFighterTo(state, thiefId, -10, 0, -8);
      moveFighterTo(state, copId, 0, 0, 0);
      copFighter.pilot.input.yaw = 0;
      act(state, copId, { type: "throw", round: state.round, seq: 1 });

      expect(copFighter.health.stunnedUntil).toBeGreaterThan(state.game.seconds + 2.0);
      expect(m.panicUntil).toBeGreaterThan(state.game.seconds + 10);

      // Step 75 ticks (1.25s) -> panicked visitors sprint faster than calm gallery walk (`> 2.8 m/s`) & HUD shows Panic Alarm!
      for (let i = 0; i < 75; i++) soloRules.step(state, 1 / 60, 0);
      const view = soloRules.getPlayerView(state, thiefId);
      expect(view.museum?.panicLeft).toBeGreaterThan(0);
      expect(museumAlert(view)?.badge).toBe("BÁO ĐỘNG HỖN LOẠN");
      const sprintingCount = visitors.filter((n) => n.speed > 2.75).length;
      expect(sprintingCount).toBeGreaterThanOrEqual(8);
      // Solid body stays synced with live panicked NPC position!
      const bp = visitors[2].body!.translation();
      expect(Math.hypot(bp.x - visitors[2].x, bp.z - visitors[2].z)).toBeLessThan(0.25);
    } finally {
      state.game.world.free();
    }
  });
});
