import { beforeAll, expect, it } from "vitest";
import { createGameRuntime } from "@/core/game/runtime";
import { createLocalTransportPair } from "@/core/network/local-adapter";
import { initPhysics } from "../physics";
import { v3 } from "../math";
import { placeRagdoll } from "../ragdoll/body";
import { soloRules } from "./rules";
import type { SoloView } from "./snapshot";
import { spawnWeapon } from "./handling";
import { kinds } from "./items";

beforeAll(() => initPhysics());
const players = Array.from({ length: 10 }, (_, seat) => ({ id: "player-" + seat, name: "Người chơi " + seat, seat }));
const config = {
  players,
  sessionId: "room",
  matchId: "match",
  random: () => 0.5,
  settings: { mode: "solo", target: 3, maxHp: 1000, map: "sky-ruins" } as const,
  publicView: true,
  replaceable: true,
  rules: soloRules,
};
it("broadcasts a complete match, including a lost update and sudden simultaneous falls", async () => {
  const [a, b] = createLocalTransportPair();
  const id = players[9].id;
  let skip = false,
    bytes = 0;
  a.sendTo = (dest, pkt) => {
    bytes = Math.max(bytes, new TextEncoder().encode(JSON.stringify(pkt)).length);
    if (dest === id && !skip) a.send(pkt);
  };
  const send = b.send.bind(b);
  b.send = (pkt) => send({ ...(pkt as object), senderId: id });
  const host = createGameRuntime({ ...config, mode: "host", playerId: players[0].id, transport: a, onView: () => {} });
  const received: SoloView[] = [];
  const guest = createGameRuntime({
    ...config,
    mode: "guest",
    playerId: id,
    transport: b,
    onView: (v) => received.push(v),
  });
  const s = host.state!;
  const step = (count: number) => {
    for (let i = 0; i < count; i++) host.step(1 / 60, i);
  };
  try {
    for (const p of s.people) if (p.id !== id) p.ready = true;
    guest.dispatch({ type: "ready", round: 1 });
    await Promise.resolve();
    for (let round = 1; round <= 3; round++) {
      step(180);
      const r = s.game;
      expect(r.phase).toBe("fight");
      expect(r.fighters).toHaveLength(10);
      expect(r.fighters[9].health.hp).toBe(1000);
      while (r.weapons.length < r.racks.length)
        r.weapons.push(spawnWeapon(r.world, ++r.nextId, kinds[r.nextId % kinds.length], v3(r.nextId - 8, 1, 3)));
      step(18);
      host.publish();
      await Promise.resolve();
      expect(received.at(-1)?.weapons).toHaveLength(r.racks.length);
      expect(received.at(-1)?.maxHp).toBe(1000);
      expect(received.at(-1)?.fighters).toHaveLength(10);
      for (const f of r.fighters.slice(1)) {
        f.health.lastPush = players[0].id;
        f.health.pushedAt = r.seconds;
        for (const body of f.doll.bodies) body.setTranslation(v3(0, -15, 0), true);
      }
      step(1);
      skip = true;
      host.publish();
      skip = false;
      step(1);
      host.publish();
      await Promise.resolve();
      expect(received.at(-1)?.scores[0].wins).toBe(round);
      expect(received.at(-1)?.fighters[1].out).toMatchObject({ cause: "fall", by: players[0].id });
      if (round < 3) step(300);
    }
    expect(received.at(-1)?.phase).toBe("done");
    expect(bytes).toBeLessThan(16000);
  } finally {
    host.dispose();
    guest.dispose();
    s.game.world.free();
    a.close();
    b.close();
  }
});

it("syncs a guest's item throw and a stunned host without changing the bomb holder", async () => {
  const [a, b] = createLocalTransportPair();
  const id = players[1].id;
  a.sendTo = (dest, pkt) => { if (dest === id) a.send(pkt); };
  const send = b.send.bind(b);
  b.send = (pkt) => send({ ...(pkt as object), senderId: id });
  const match = {
    ...config,
    players: players.slice(0, 2),
    settings: {
      ...config.settings,
      map: "bomb-tag",
      bomb: { duration: 15, count: 1, size: "medium", stunSeconds: 2.4 },
    } as const,
  };
  const host = createGameRuntime({ ...match, mode: "host", playerId: players[0].id, transport: a, onView: () => {} });
  const received: SoloView[] = [];
  const guest = createGameRuntime({ ...match, mode: "guest", playerId: id, transport: b, onView: v => received.push(v) });
  const r = host.state!.game;
  const advance = async (frames: number) => {
    await Promise.resolve();
    for (let i = 0; i < frames; i++) host.step(1 / 60, i);
    host.publish();
    await Promise.resolve();
    return received.at(-1)!;
  };
  try {
    r.phase = "fight";
    const [target, thrower] = r.fighters;
    placeRagdoll(thrower.doll, v3(0, 2.85, -2.3), 0);
    placeRagdoll(target.doll, v3(0, 2.85, 2.6), Math.PI);
    thrower.pilot.input.yaw = thrower.pilot.facing = 0;
    target.pilot.input.yaw = target.pilot.facing = Math.PI;
    const box = r.weapons.find(w => w.kind === "quarryCrate")!;
    box.body.setTranslation(v3(0.28, 3.16, -1.47), true);
    const first = await advance(45);
    expect(first.bombTag!.bombs[0].holder).toBe(id);
    guest.dispatch({ type: "input", seq: 1, round: 1, yaw: 0, pitch: -0.1, mx: 0, mz: 0, l: true, r: false, j: false });
    expect((await advance(24)).fighters[1].left).toBe(box.id);
    guest.dispatch({ type: "throw", seq: 2, round: 1 });
    const result = await advance(40);
    expect(result.weapons.find(w => w.id === box.id)?.owner).toBe("");
    expect(result.fighters[0].stunned).toBe(true);
    expect(result.bombTag!.bombs[0].holder).toBe(id);
    expect((await advance(90)).fighters[0].stunned).toBe(true);
    expect((await advance(45)).fighters[0].stunned).toBe(false);
  } finally {
    host.dispose();
    guest.dispose();
    r.world.free();
    a.close();
    b.close();
  }
});
