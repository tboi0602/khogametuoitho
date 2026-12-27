import { handValues } from "./orchard/harvest";
import { heldPassenger } from "./train-combat";
import { escapeProgress } from "./escape";
import { onEngineCar } from "./maps/train";
import { kinds } from "./items";
import { packBodies } from "../snapshot";
import type { SoloState } from "./rules";
import { held, latest } from "./handling";
import { museumNpcViews, museumSnapshot } from "./museum/simulation";
import { policeUniform } from "./museum/state";
import { bombTagSnapshot } from "./bomb/simulation";

// Only valid for one synchronous host broadcast. The per-viewer visibility
// checks below must run even when a pose has already been packed.
export function sharedPoses(s: SoloState) {
  const r = s.game;
  return {
    fighters: r.fighters.map((f) => f.out ? [] : packBodies(f.doll.bodies)),
    npcs: r.museum ? museumNpcViews(r.museum, r.seconds) : undefined,
  };
}

export function soloView(s: SoloState, viewer?: string, poses?: ReturnType<typeof sharedPoses>) {
  const r = s.game;
  const g = r.orchard;
  const m = r.museum;
  return {
    map: s.arena.id,
    revision: s.arena.revision,
    tick: s.tick,
    round: s.round,
    number: r.number,
    phase: r.phase,
    winner: r.winner,
    remaining: Math.ceil(r.remaining),
    seconds: r.seconds,
    ...(r.train ? { delivery: r.train.delivery, trainSettings: r.train.settings } : {}),
    ...(g ? { orchard: {
      settings:g.garden.settings, score:g.score,winnerTeam:g.winnerTeam,swept:g.swept,
      door: g.coop.open,
      guards:g.guards.map(k=>({...k,sandal:k.sandal && {...k.sandal}})),
      dogs: g.dogs.map(({ x, z, yaw, speed }) => ({ x, z, yaw, speed })),
      traps:g.traps.map(({x,z})=>({x,z})),
      stock:[...g.stock],
      rustles: [...g.rustles],
      loose:g.loose.map(a=>[Math.round(a.x*100),Math.round(a.y*100),Math.round(a.z*100),g.fruit[a.fruit-1].value,Math.round(a.at*100)]),
      delivery:g.delivery,
    }} : {}),
    ...(m ? { museum: museumSnapshot(m, r.seconds, viewer, poses?.npcs) } : {}),
    ...(r.bombTag ? { bombTag: bombTagSnapshot(r.bombTag, r.seconds) } : {}),
    scores: s.people.map(({ id, name, wins, points, kills, deaths, ready, away, look }) => {
      const mRole = m?.roles.get(id);
      return {
        id,
        name,
        wins,
        ...(r.bombTag ? { points } : {}),
        ...(r.train ? { coal: r.train.points.get(id) ?? 0 } : {}),
        ...(mRole ? { heist: mRole.role === "police" ? mRole.caughtCount : mRole.swappedCount } : {}),
        kills,
        deaths,
        ready,
        away,
        look: mRole?.role === "police" && id === "dummy-1" ? policeUniform(look) : look,
      };
    }),
    maxHp: r.maxHp,
    target: r.target,
    racks: r.racks.map((slot) => (slot.kind ? kinds.indexOf(slot.kind) : -1)),
    sealed: r.racks.flatMap((slot, i) => (slot.glass ? [i] : [])),
    hits: r.hits,
    bridges: packBodies(r.bridges.map((b) => b.body)),
    weapons: r.weapons.map((w) => ({ id: w.id, kind: w.kind, b: packBodies([w.body]), owner: w.owner })),
    fighters: r.fighters.map((f, index) => ({
      id: f.person.id,
      yaw: f.yaw,
      hp: f.health.hp,
      out: f.out,
      ack: f.ack,
      stunned: f.health.stunnedUntil > r.seconds,
      ...((!g && !m) || f.person.id === viewer ? { escapePresses: escapeProgress(r, f) } : {}),
      left: held(r, f, "L")?.id,
      right: held(r, f, "R")?.id,
      next: latest(r, f)?.id,
      ...(r.train && heldPassenger(r, f) ? { passenger: true } : {}),
      ...(r.train && !f.out && onEngineCar(f.doll.part("pelvis").translation(), f.pilot.grounded) ? { onEngine: true } : {}),
      ...(g && !f.out && (f.person.id === viewer || !g.bags.get(f.person.id)?.hidden) ? { fruit:handValues(g,f.person.id) } : {}),
      ...(g && f.person.id === viewer ? { hidden:g.bags.get(viewer)?.hidden } : {}),
      b: f.out || (g?.bags.get(f.person.id)?.hidden && f.person.id !== viewer)
        ? []
        : poses?.fighters[index] ?? packBodies(f.doll.bodies),
    })),
  };
}
export type SoloView = ReturnType<typeof soloView>;
