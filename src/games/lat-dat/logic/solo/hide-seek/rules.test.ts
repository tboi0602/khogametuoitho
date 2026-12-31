import { beforeAll, expect, it } from "vitest";
import { defaultLook } from "../../look";
import { schoolSettings, soloConfig } from "../../mode";
import { initPhysics, RAPIER } from "../../physics";
import { STAND_HEIGHT } from "../../ragdoll/anatomy";
import { v3 } from "../../math";
import { walkSpace } from "../maps/school/walk";
import { structures } from "../maps/school/structures";
import { fittings } from "../maps/school/fittings";
import { depth, entrance, flagBase, gardens, herbBeds, main, point, storey } from "../maps/school/plan";
import { schoolRules as rules, type Person } from "./rules";
import { inReach, idle, insideClosed, SCHOOL_DOLL_SCALE } from "./movement";
import { hidingPlaces } from "./places";

function teleportDoll(p: Person, x: number, y: number, z: number) {
  if (!p.doll) return;
  const cur = p.doll.part("pelvis").translation();
  const dx = x - cur.x;
  const dy = y + STAND_HEIGHT * SCHOOL_DOLL_SCALE + 0.02 - cur.y;
  const dz = z - cur.z;
  for (const body of p.doll.bodies) {
    const pos = body.translation();
    body.setTranslation(v3(pos.x + dx, pos.y + dy, pos.z + dz), true);
    body.setLinvel(v3(), true);
    body.setAngvel(v3(), true);
  }
  p.x = x;
  p.y = y;
  p.z = z;
}

function setup(n = 2) {
  const parts = structures();
  const props = fittings();
  const space = walkSpace(parts, props);
  const players = Array.from({ length: n }, (_, seat) => ({ id: String(seat), name: "Bạn " + seat, seat }));
  const state = rules.create({
    settings: { ...schoolSettings(), space, parts, props },
    matchId: "test",
    players,
    random: () => 0,
  });
  // Only host ready must already allow starting online without waiting for guests!
  rules.apply(state, "0", { type: "ready", look: defaultLook(0) }, 0);
  return { state, space, start: () => rules.apply(state, "0", { type: "start", round: state.round }, 0) };
}

beforeAll(async () => {
  await initPhysics();
});

it("retains the selected school and validates every room setting", () => {
  const config = soloConfig({ map: "old-school", school: { friends: -1, hide: 20, seek: Infinity } });
  expect(config.map).toBe("old-school");
  expect(config.school).toEqual({ hide: 20, seek: 300, friends: 4, speedBonus: 15 });
  expect(rules.parseAction({ type: "move", round: 1, input: { ...idle, mx: Infinity } })).toBeNull();
});

it("starts immediately with only host ready, blindfolds seeker counting 5->100, carries to flagpole, and allows touch-rescue", () => {
  const { state, start } = setup(3);
  try {
    // Guest cannot start, host CAN start immediately without waiting for guests
    expect(rules.apply(state, "1", { type: "start", round: 0 }, 0)).toBe(false);
    expect(start()).toBe(true);
    expect(state.phase).toBe("hide");
    expect(state.seeker).toBe("0");

    // Seeker is blindfolded at flagpole counting in steps of 5 -> 100
    const startView = rules.getPlayerView(state, "0");
    expect(startView).toMatchObject({ blind: true, count: 5, others: [], panels: [] });
    expect(state.people[0].pilot?.pose?.kind).toBe("blindfold");

    // Advance halfway through 30s count -> should be around 55
    state.seconds = 15;
    rules.step(state, 1 / 60, 15000);
    const midView = rules.getPlayerView(state, "0");
    expect(midView.count).toBeGreaterThanOrEqual(50);
    expect(midView.count % 5).toBe(0);

    // Finish hide count -> enters seek
    state.seconds = 0.01;
    rules.step(state, 1 / 60, 30000);
    expect(state.phase).toBe("seek");
    expect(state.people[0].pilot?.pose).toBeUndefined();

    // Place seeker right behind hider 1 in open courtyard and press F -> starts Museum-style overhead carry!
    const [seeker, hider1, hider2] = state.people;
    teleportDoll(seeker, 0, 0, 4);
    teleportDoll(hider1, 0, 0, 5.2);
    teleportDoll(hider2, 6, 0, 6);
    expect(rules.apply(state, "0", { type: "tag", round: 1, input: { ...idle, yaw: 0, pitch: 0 } }, 32000)).toBe(true);
    expect(state.carry?.thiefId).toBe("1");
    expect(hider1.jailed).toBe(false);

    // Step through scoop -> overhead carry pose!
    for (let i = 0; i < 30; i++) rules.step(state, 1 / 60, 32000 + i * 17);
    expect(seeker.pilot?.pose?.kind).toBe("arrest-carry");
    expect(hider1.pilot?.pose?.kind).toBe("caught-carry");

    // Mid-carry rescue: free hider 2 touches seeker -> breaks carry, drops hider 1, stuns seeker!
    teleportDoll(hider2, seeker.x + 0.8, seeker.y, seeker.z);
    rules.step(state, 1 / 60, 33000);
    expect(state.carry).toBeNull();
    expect(seeker.stunnedUntil).toBeGreaterThan(state.elapsed);

    // Wait out stun + rescue immunity, re-catch hider 1 and carry to Flagpole -> locks at Flagpole!
    for (let i = 0; i < 150; i++) rules.step(state, 1 / 60, 33100 + i * 17);
    teleportDoll(hider2, 14, 0, 14);
    teleportDoll(seeker, 0, 0, 4);
    teleportDoll(hider1, 0, 0, 5.2);
    expect(rules.apply(state, "0", { type: "tag", round: 1, input: { ...idle, yaw: 0, pitch: 0 } }, 36000)).toBe(true);
    expect(state.carry?.thiefId).toBe("1");

    // Bring seeker to the Flagpole base -> auto-deposits hider 1 into flag-captive!
    teleportDoll(seeker, flagBase.x, 0, flagBase.z + 2.4);
    rules.step(state, 1 / 60, 36100);
    expect(state.carry).toBeNull();
    expect(hider1.jailed).toBe(true);
    expect(hider1.pilot?.pose?.kind).toBe("flag-captive");

    // Free teammate hider 2 runs up and touches jailed hider 1 at the Flagpole -> instant rescue!
    teleportDoll(hider2, hider1.x + 0.9, hider1.y, hider1.z);
    rules.step(state, 1 / 60, 36200);
    expect(hider1.jailed).toBe(false);
    expect(hider1.pilot?.pose).toBeUndefined();
  } finally {
    state.physics.world.free();
  }
});

it("requires opening a cupboard door to see and catch a hidden doll", () => {
  const { state, space, start } = setup(1);
  try {
    expect(start()).toBe(true);
    // Finish solo quick blindfold count with realistic physics ticks
    state.seconds = 0.2;
    for (let i = 0; i < 15; i++) rules.step(state, 1 / 60, i * 17);
    expect(state.phase).toBe("seek");

    const me = state.people[0];
    const bot = state.people.find((p) => p.bot && insideClosed(space, p))!;
    expect(bot).toBeDefined();
    const door = space.panels.find((s) => s.cabinet === space.hidingPlace(bot))!;
    const front = point(door, 0, 1.35);
    const faceDoorYaw = Math.atan2(bot.x - front.x, bot.z - front.z);
    teleportDoll(me, front.x, door.cabinet!.y, front.z);
    me.yaw = faceDoorYaw;

    // Hidden inside closed cupboard: invisible & cannot tag
    expect(rules.getPlayerView(state, me.id).others.map((p) => p.id)).not.toContain(bot.id);
    const input = { ...idle, yaw: faceDoorYaw, pitch: -0.05 };
    expect(rules.apply(state, me.id, { type: "tag", round: 1, input }, 7000)).toBe(false);

    // Open cupboard with E, swing open, then catch starts carry!
    expect(rules.apply(state, me.id, { type: "use", round: 1, input }, 7010)).toBe(true);
    for (let i = 0; i < 40; i++) rules.step(state, 1 / 60, 7020 + i * 17);
    expect(door.fraction).toBe(1);
    teleportDoll(me, front.x, door.cabinet!.y, front.z);
    expect(rules.apply(state, me.id, { type: "tag", round: 1, input }, 8000)).toBe(true);
    expect(state.carry?.thiefId).toBe(bot.id);
  } finally {
    state.physics.world.free();
  }
});

it("keeps hiding spots valid and blocks catches through walls", () => {
  const { space, state } = setup(1);
  try {
    for (const roll of [0, 0.25, 0.51, 0.8, 0.999]) {
      const spots = hidingPlaces(space, 6, () => roll);
      expect(new Set(spots.map((p) => p.x + ":" + p.z)).size).toBe(6);
      for (const p of spots) expect(space.floorAt(p.x, p.z, p.y)).toBe(p.y);
    }
    const wall = { x: 0, z: 0, bottom: 0, top: 3, w: 4, d: 0.15, finish: "plaster" } as const;
    const wSpace = walkSpace([wall], [], []);
    const p = { x: 0, y: 0, z: -0.5, yaw: 0, pitch: 0 };
    expect(inReach(wSpace, p, { ...p, z: 0.5 })).toBe(false);
  } finally {
    state.physics.world.free();
  }
});

it("supports rolling grass hills, pass-through open windows, extra hiding cupboards, 24 herb beds, and Q-sitting on benches", () => {
  const { state, space, start } = setup(2);
  try {
    expect(start()).toBe(true);
    state.seconds = 0.01;
    rules.step(state, 1 / 60, 1000);
    expect(state.phase).toBe("seek");

    // 1. Extended back garden & non-classroom hiding cupboards across campus
    expect(herbBeds.length).toBe(24);
    expect(space.panels.filter((p) => p.cabinet).length).toBe(9);

    // 2. Rolling grass lawn trimesh lifts ray/ground above y = 0.6m on a mound peak (no walking through hills!)
    const moundLawn = gardens[0];
    const peakX = moundLawn.x + 0.21 * moundLawn.w;
    const peakZ = moundLawn.z + 0.17 * moundLawn.d;
    const hillHit = state.physics.world.castRay(new RAPIER.Ray(v3(peakX, 4, peakZ), v3(0, -1, 0)), 5, true);
    expect(hillHit).not.toBeNull();
    const groundY = 4 - hillHit!.timeOfImpact;
    expect(groundY).toBeGreaterThan(0.65);

    // 3. Corridor window blocks when closed, and opens a real pass-through opening when opened with E!
    const win = space.panels.find((p) => p.style === "window" && p.wing === "main")!;
    expect(win).toBeDefined();
    const outside = point(win, 0, 1.2);
    const inside = point(win, 0, -1.2);
    const dir = v3(inside.x - outside.x, 0, inside.z - outside.z);
    const rayClosed = state.physics.world.castRay(new RAPIER.Ray(v3(outside.x, win.y, outside.z), dir), 1, true);
    expect(rayClosed).not.toBeNull();

    win.open = true;
    for (let i = 0; i < 45; i++) rules.step(state, 1 / 60, 1100 + i * 17);
    expect(win.fraction).toBe(1);
    const rayOpen = state.physics.world.castRay(new RAPIER.Ray(v3(outside.x, win.y, outside.z), dir), 1, true);
    expect(rayOpen).toBeNull();

    // 4. Pressing Q from BEHIND the new front stone bench at (11.8, 16.2 + 1.32, facing -Z):
    //    must automatically walk AROUND the end of the bench to the front FIRST, then sit cleanly ON the cushion!
    const me = state.people[0];
    teleportDoll(me, 11.8, 0, 18.25);
    expect(rules.apply(state, me.id, { type: "sit", round: 1, input: idle }, 2000)).toBe(true);
    expect(me.seatPose?.phase).toBe("approach");
    expect(me.seatPose?.waypoints.length).toBeGreaterThanOrEqual(2);
    expect(rules.getPlayerView(state, me.id).sitting).toBe(true);

    // Step physics while the doll walks around the bench end to the front aisle and sits down
    for (let i = 0; i < 210; i++) rules.step(state, 1 / 60, 2100 + i * 17);
    expect(me.seatPose?.phase).toBe("hold");
    const seatedPelvis = me.doll!.part("pelvis").translation();
    // Pelvis must rest cleanly on the stone bench (z ~ 17.41), NOT stuck behind the backrest (z > 17.9)!
    expect(Math.abs(seatedPelvis.x - 11.8)).toBeLessThan(0.35);
    expect(seatedPelvis.z).toBeLessThan(17.7);
    expect(seatedPelvis.z).toBeGreaterThan(17.1);
    expect(seatedPelvis.y).toBeGreaterThan(0.58);

    // Stand back up cleanly into the open front aisle
    expect(rules.apply(state, me.id, { type: "sit", round: 1, input: idle }, 6000)).toBe(true);
    expect(me.seatPose?.phase).toBe("up");
    for (let i = 0; i < 40; i++) rules.step(state, 1 / 60, 6100 + i * 17);
    expect(me.seatPose).toBeUndefined();
    const stoodPelvis = me.doll!.part("pelvis").translation();
    expect(space.floorAt(stoodPelvis.x, stoodPelvis.z, 0)).not.toBeNull();
  } finally {
    state.physics.world.free();
  }
});

it("fits cleanly onto tight table-paired benches/chairs (Thư viện xanh & office chairs) and never sits through walls", () => {
  const { state, space, start } = setup(2);
  try {
    expect(start()).toBe(true);
    state.seconds = 0.01;
    rules.step(state, 1 / 60, 1000);
    const me = state.people[0];

    // 1. Tight Thư viện xanh `readingBench` (33.5cm gap next to `readingTable`) approached from behind!
    const rb = state.settings.props.find((p) => p.kind === "readingBench")!;
    expect(rb).toBeDefined();
    const behindRb = point(rb, 0.2, -0.85);
    teleportDoll(me, behindRb.x, rb.y, behindRb.z);
    expect(rules.apply(state, me.id, { type: "sit", round: 1, input: idle }, 2000)).toBe(true);
    expect(me.seatPose?.phase).toBe("approach");
    for (let i = 0; i < 220; i++) rules.step(state, 1 / 60, 2100 + i * 17);
    expect(me.seatPose?.phase).toBe("hold");
    const rbPelvis = me.doll!.part("pelvis").translation();
    expect(Math.hypot(rbPelvis.x - me.seatPose!.at[0], rbPelvis.z - me.seatPose!.at[2])).toBeLessThan(0.32);

    // Stand up smoothly back to the unobstructed open end of the readingBench
    expect(rules.apply(state, me.id, { type: "sit", round: 1, input: idle }, 7000)).toBe(true);
    for (let i = 0; i < 40; i++) rules.step(state, 1 / 60, 7100 + i * 17);
    expect(me.seatPose).toBeUndefined();
    const rbExit = me.doll!.part("pelvis").translation();
    expect(space.floorAt(rbExit.x, rbExit.z, rb.y)).not.toBeNull();

    // 2. Tight indoor `chair` tucked right up against a table (e.g. Principal's office / council room)
    const ch = state.settings.props.find((p) => p.kind === "chair" && Math.abs(p.y - 0.48) < 0.05)!;
    expect(ch).toBeDefined();
    const nearCh = point(ch, 0, -0.78);
    teleportDoll(me, nearCh.x, ch.y, nearCh.z);
    expect(rules.apply(state, me.id, { type: "sit", round: 1, input: idle }, 9000)).toBe(true);
    for (let i = 0; i < 160; i++) rules.step(state, 1 / 60, 9100 + i * 17);
    expect(me.seatPose?.phase).toBe("hold");
    const chPelvis = me.doll!.part("pelvis").translation();
    expect(Math.hypot(chPelvis.x - ch.x, chPelvis.z - ch.z)).toBeLessThan(0.32);

    // Stand back up cleanly without getting trapped in the table
    expect(rules.apply(state, me.id, { type: "sit", round: 1, input: idle }, 13000)).toBe(true);
    for (let i = 0; i < 40; i++) rules.step(state, 1 / 60, 13100 + i * 17);
    expect(me.seatPose).toBeUndefined();

    // 3. Cannot sit through a solid classroom wall onto an exterior corridor bench
    const corrBench = state.settings.props.find((p) => p.kind === "bench" && Math.abs(p.y - 0.48) < 0.05)!;
    expect(corrBench).toBeDefined();
    const insideWall = point(corrBench, 0, -0.85);
    teleportDoll(me, insideWall.x, corrBench.y, insideWall.z);
    expect(rules.apply(state, me.id, { type: "sit", round: 1, input: idle }, 15000)).toBe(false);
  } finally {
    state.physics.world.free();
  }
});

it("blocks a sprinting ragdoll at the 2nd-floor balcony parapet and keeps the portico roof & blue wall solid", () => {
  const { state, start } = setup(2);
  try {
    expect(start()).toBe(true);
    state.seconds = 0.01;
    rules.step(state, 1 / 60, 1000);
    const me = state.people[0];

    // 1. Sprinting straight into the 2nd-floor balcony parapet must not clip through it.
    const balconyStart = point(main, 1.5, 3.6);
    const parapetZ = point(main, 0, 4.57).z;
    teleportDoll(me, balconyStart.x, main.base + storey, balconyStart.z);
    const sprintOut = { ...idle, mz: 1, sprint: true, yaw: Math.PI, pitch: -0.1 };
    for (let i = 0; i < 120; i++) {
      rules.apply(state, me.id, { type: "move", round: 1, input: sprintOut }, 2000 + i * 17);
      rules.step(state, 1 / 60, 2000 + i * 17);
    }
    const atParapet = me.doll!.part("pelvis").translation();
    expect(atParapet.z).toBeGreaterThan(parapetZ);
    expect(atParapet.y).toBeGreaterThan(main.base + storey + 0.3);

    // 2. Standing & sprinting on the portico white roof slab must stay on top of the roof and stop at the blue wall.
    const canopyTop = main.base + 3.595;
    const roofStart = point(main, 0, depth / 2 + entrance.projection * 0.45);
    const blueWallZ = point(main, 0, depth / 2 + entrance.projection).z;
    teleportDoll(me, roofStart.x, canopyTop, roofStart.z);
    for (let i = 0; i < 120; i++) {
      rules.apply(state, me.id, { type: "move", round: 1, input: sprintOut }, 5000 + i * 17);
      rules.step(state, 1 / 60, 5000 + i * 17);
    }
    const atBlueWall = me.doll!.part("pelvis").translation();
    expect(atBlueWall.y).toBeGreaterThan(canopyTop + 0.3);
    expect(atBlueWall.z).toBeGreaterThan(blueWallZ);
  } finally {
    state.physics.world.free();
  }
});
