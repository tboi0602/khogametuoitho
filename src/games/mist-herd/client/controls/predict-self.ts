import { createPredictor } from "../../../../core/netcode/predictor";
import { keepDeerOutsideCabin } from "../../logic/deer-cabin";
import { travel } from "../../logic/forest";
import { icy } from "../../logic/landforms";
import type { View } from "../../logic/rules";

type Move = { yaw: number; forward: number; side: number; run: boolean };

/**
 * A guest walks its own character at once instead of waiting a round trip. The
 * shared predictor leans it back to the host; dashes and ice still come from there.
 */
export function selfPrediction() {
  const predictor = createPredictor<{ x: number; z: number }>({ axes: ["x", "z"], snap: 2 });
  let move: Move = { yaw: 0, forward: 0, side: 0, run: false };

  function usable(view: View) {
    const me = view.actors[view.me];
    // `boost` above 0.58 is the dash itself; see `moveCharacter`.
    return !!me?.alive && !view.change && !((me.boost ?? 0) > 0.58) && !icy(predictor.body() ?? me, view.map);
  }
  function step(view: View, next: Move, dt: number) {
    if (!usable(view)) return predictor.reset();
    move = next;
    const me = view.actors[view.me];
    predictor.step({ x: me.x, z: me.z }, dt, (at) => {
      if (!move.forward && !move.side) return;
      const speed = view.hunter ? (move.run ? 5 : 3) : view.night ? 7 : move.run ? 6 : 2.1;
      const heading = move.yaw + Math.atan2(move.side, move.forward);
      travel(at, heading, speed * Math.min(1, Math.hypot(move.side, move.forward)) * dt,
        !view.hide && view.open && (view.hunter || view.night), view.map, view.edge);
      if (!view.hunter && !view.night) keepDeerOutsideCabin(at, heading);
    });
  }
  /** `lag` is the age, in seconds, of the input the host had seen for this view. */
  function correct(view: View, lag: number) {
    if (usable(view)) predictor.correct(view.actors[view.me], lag);
  }
  /** The view to draw, with our own character at its predicted place. */
  function apply(view: View, alpha: number): View {
    if (!predictor.body() || !usable(view)) return view;
    const moving = !!(move.forward || move.side);
    const mine = {
      ...predictor.view(view.actors[view.me], alpha),
      moving,
      running: moving && move.run,
      ...(moving && { yaw: move.yaw + Math.atan2(move.side, move.forward) }),
    };
    return { ...view, actors: view.actors.map((actor, i) => i === view.me ? mine : actor) };
  }
  return { step, correct, apply, reset: predictor.reset };
}
