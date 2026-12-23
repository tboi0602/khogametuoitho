import { clearPath, distance } from "./forest";
import type { State } from "./rules";

export const warningEnd = 1.25,
  morphEnd = 2.55,
  duration = 3.8;
export function phaseAt(age: number) {
  if (age < warningEnd) return "warning";
  if (age < morphEnd) return "morph";
  if (age < duration) return "blend";
  return "active";
}
export type ChangeEvent = {
  tick: number;
  age: number;
  spots: { x: number; z: number }[];
};
// Keep the event on snapshots until combat starts, including for peers missing its first packet.
export function beginChange(s: State): ChangeEvent {
  const living = s.actors.filter((a) => a.alive && a.target);
  const spots = s.actors.slice(0, s.hunters).map((h) => {
    const seen = living.filter((p) => clearPath(h, p, s.open, s.map));
    const pool = seen.length ? seen : living;
    const { x, z } = pool.reduce((a, b) =>
      distance(a, h) < distance(b, h) ? a : b,
    );
    return { x, z };
  });
  for (const a of s.actors) {
    a.flight = null;
    if (!a.hunter && a.target && a.alive) a.stats.reachedNight = true;
    if (a.hunter || a.target) {
      a.moving = a.eating = false;
      a.think = a.prepared = a.cool = a.gas = a.call = 0;
    }
  }
  return { tick: s.tick, age: 0, spots };
}
export function advanceChange(s: State, dt: number) {
  if (!s.change) return;
  s.change.age += dt;
  if (s.change.age + 1e-8 >= duration) s.change = null;
}
