import { keepDeerOutsideCabin } from "../../logic/deer-cabin";
import { travel } from "../../logic/forest";
import { icy } from "../../logic/landforms";
import type { View } from "../../logic/rules";

type Move = { yaw: number; forward: number; side: number; run: boolean };
type Spot = { x: number; z: number };

/** How far apart the two positions may drift before the host's one simply wins. */
const SNAP = 2;

/**
 * A guest walks its own character at once instead of waiting a round trip, then
 * leans toward what the host computed. Dashes and ice still come from the host.
 */
export function selfPrediction() {
  let at: Spot | undefined;
  let before: Spot = { x: 0, z: 0 };
  let clock = 0;
  let history: Array<Spot & { time: number }> = [];
  let move: Move = { yaw: 0, forward: 0, side: 0, run: false };

  function reset() {
    at = undefined;
    history = [];
  }
  function usable(view: View) {
    const me = view.actors[view.me];
    // `boost` above 0.58 is the dash itself; see `moveCharacter`.
    return !!me?.alive && !view.change && !((me.boost ?? 0) > 0.58) && !icy(at ?? me, view.map);
  }
  function step(view: View, next: Move, dt: number) {
    if (!usable(view)) return reset();
    const me = view.actors[view.me];
    move = next;
    clock += dt;
    at ??= { x: me.x, z: me.z };
    before = { x: at.x, z: at.z };
    if (move.forward || move.side) {
      const speed = view.hunter ? (move.run ? 5 : 3) : view.night ? 7 : move.run ? 6 : 2.1;
      const heading = move.yaw + Math.atan2(move.side, move.forward);
      travel(at, heading, speed * Math.min(1, Math.hypot(move.side, move.forward)) * dt,
        !view.hide && view.open && (view.hunter || view.night), view.map, view.edge);
      if (!view.hunter && !view.night) keepDeerOutsideCabin(at, heading);
    }
    history.push({ x: at.x, z: at.z, time: clock });
    while (history.length && history[0].time < clock - 2) history.shift();
  }
  /** `lag` is the age, in seconds, of the input the host had seen for this view. */
  function correct(view: View, lag: number) {
    if (!at || !usable(view)) return;
    const me = view.actors[view.me];
    const then = history.findLast((entry) => entry.time <= clock - lag) ?? history[0];
    if (!then) return;
    const dx = me.x - then.x, dz = me.z - then.z;
    if (Math.hypot(dx, dz) > SNAP) return reset();
    const share = 0.2;
    at.x += dx * share;
    at.z += dz * share;
    before.x += dx * share;
    before.z += dz * share;
    for (const entry of history) {
      entry.x += dx * share;
      entry.z += dz * share;
    }
  }
  /** The view to draw, with our own character at its predicted place. */
  function apply(view: View, alpha: number): View {
    if (!at || !usable(view)) return view;
    const t = Math.max(0, Math.min(1, alpha));
    const moving = !!(move.forward || move.side);
    const mine = {
      ...view.actors[view.me],
      x: before.x + (at.x - before.x) * t,
      z: before.z + (at.z - before.z) * t,
      moving,
      running: moving && move.run,
      ...(moving && { yaw: move.yaw + Math.atan2(move.side, move.forward) }),
    };
    return { ...view, actors: view.actors.map((actor, i) => i === view.me ? mine : actor) };
  }
  return { step, correct, apply, reset };
}
