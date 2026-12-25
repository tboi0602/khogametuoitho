import { applyDelta } from "../logic/op-log";
import type { Op } from "../logic/canvas-ops";
import type { Action, LogItem, View } from "../logic/types";

type Delivery = Extract<Action, { type: "ack" | "resync" }>;

/** Merge snapshots immediately; coalesce delivery feedback without delaying ink. */
export function createViewSync(dispatch: (action: Delivery) => void) {
  let ops: Op[] = [];
  let log: LogItem[] = [];
  let turn = -1;
  let matchId = "";
  let pending: Delivery | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastKey = "";
  let lastSent = -Infinity;
  let disposed = false;

  function queue(action: Delivery) {
    const key = JSON.stringify(action);
    // Retry unchanged feedback only if snapshots still need it after a second
    // (e.g. dispatch was skipped while the connection was paused).
    if (key === lastKey && performance.now() - lastSent < 1000) return;
    pending = action;
    if (timer !== undefined) return;
    timer = setTimeout(() => {
      timer = undefined;
      const next = pending;
      pending = undefined;
      if (!next || disposed) return;
      lastKey = JSON.stringify(next);
      lastSent = performance.now();
      dispatch(next);
    }, 100);
  }

  return {
    receive(view: View) {
      if(view.matchId!==matchId){
        matchId=view.matchId;
        ops=[]; log=[]; turn=-1;
        clearTimeout(timer);timer=undefined;pending=undefined;
        lastKey="";lastSent=-Infinity;
      }
      if (view.turn !== turn) {
        turn = view.turn;
        ops = [];
        log = [];
      }
      const ink = applyDelta(ops, view.ops);
      const chat = applyDelta(log, view.log);
      ops = ink.next;
      log = chat.next;
      if (!disposed) {
        if (ink.needsResync || chat.needsResync) {
          queue({ type: "resync", turn, ops: ops.length, log: log.length });
        } else if (view.ops.items.length || view.log.items.length || view.players) {
          queue({ type: "ack", turn, ops: ops.length, log: log.length, scoresRev: view.scoresRev });
        }
      }
      return { ops, log };
    },
    dispose() {
      disposed = true;
      clearTimeout(timer);
      pending = undefined;
    },
  };
}
