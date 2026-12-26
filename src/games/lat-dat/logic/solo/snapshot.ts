import { heldPassenger } from "./train-combat";
import { onEngineCar } from "./maps/train";
import { kinds } from "./items";
import { packBodies } from "../snapshot";
import type { SoloState } from "./rules";
import { held, latest } from "./handling";

export function soloView(s: SoloState) {
  const r = s.game;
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
    ...(r.train ? { delivery: r.train.delivery } : {}),
    scores: s.people.map(({ id, name, wins, kills, deaths, ready, away, look }) => ({
      id,
      name,
      wins,
      ...(r.train ? { coal: r.train.points.get(id) ?? 0 } : {}),
      kills,
      deaths,
      ready,
      away,
      look,
    })),
    maxHp: r.maxHp,
    target: r.target,
    racks: r.racks.map((slot) => (slot.kind ? kinds.indexOf(slot.kind) : -1)),
    sealed: r.racks.flatMap((slot, i) => (slot.glass ? [i] : [])),
    hits: r.hits,
    bridges: packBodies(r.bridges.map((b) => b.body)),
    weapons: r.weapons.map((w) => ({ id: w.id, kind: w.kind, b: packBodies([w.body]), owner: w.owner })),
    fighters: r.fighters.map((f) => ({
      id: f.person.id,
      yaw: f.yaw,
      hp: f.health.hp,
      out: f.out,
      ack: f.ack,
      stunned: f.health.stunnedUntil > r.seconds,
      left: held(r, f, "L")?.id,
      right: held(r, f, "R")?.id,
      next: latest(r, f)?.id,
      ...(r.train && heldPassenger(r, f) ? { passenger: true } : {}),
      ...(r.train && !f.out && onEngineCar(f.doll.part("pelvis").translation(), f.pilot.grounded) ? { onEngine: true } : {}),
      b: f.out ? [] : packBodies(f.doll.bodies),
    })),
  };
}
export type SoloView = ReturnType<typeof soloView>;
