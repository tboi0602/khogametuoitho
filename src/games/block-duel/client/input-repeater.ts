import type { Action } from "../logic/engine";
import type { InputAction, Options } from "./options";

type Held = { next: number; order: number };
export function createInputRepeater(
  options: Options,
  dispatch: (action: Action) => void,
  playing: () => boolean,
  softInterval: () => number,
) {
  const held = new Map<InputAction, Held>();
  let order = 0;
  const sonic = () => {
    if (playing() && held.has("down") && options.sdf === "infinity") dispatch("sonic");
  };
  const send = (action: InputAction) => {
    dispatch(action === "down" && options.sdf === "infinity" ? "sonic" : action);
    // Holding down must continue to settle the rotated/shifted piece, without
    // locking it or discarding the other held keys.
    if (action !== "down") sonic();
  };
  return {
    clear() { held.clear(); },
    press(action: InputAction, now: number) {
      if (!playing()) return;
      if (action === "left" || action === "right" || action === "down") {
        held.set(action, { next: now + (action === "down" ? softInterval() : options.das), order: ++order });
      }
      send(action);
    },
    release(action: InputAction) { held.delete(action); },
    update(now: number) {
      if (!playing()) { held.clear(); return; }
      const horizontal = [...held.entries()].filter(([action]) => action !== "down").sort((a, b) => b[1].order - a[1].order)[0]?.[0];
      for (const [action, state] of held) {
        if (action === "down" && options.sdf === "infinity") continue;
        if (action !== "down" && action !== horizontal) { state.next = now + options.arr; continue; }
        if (now < state.next) continue;
        if (action !== "down" && options.arr === 0) {
          // At most the board's width; no division by zero / infinite loop.
          for (let i = 0; i < 10; i++) send(action);
          continue;
        }
        let repeats = 0;
        while (now >= state.next && repeats++ < 24) {
          send(action);
          state.next += action === "down" ? softInterval() : options.arr;
        }
      }
      sonic();
    },
  };
}
