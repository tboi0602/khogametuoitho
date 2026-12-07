import { act } from "../../logic/engine";
import type { State } from "../../logic/types";
import type { DuelAction, DuelInput, DuelView } from "../../logic/versus/types";

// Predict only the player's own inputs. Garbage, gravity and round results
// remain authoritative; each 20Hz snapshot reconciles unacknowledged inputs.
export function createDuelPredictor() {
  let epoch = "", sequence = 0;
  let view: DuelView | null = null;
  let predicted: State | null = null;
  let pending: Array<{seq:number;input:DuelInput}> = [];
  return {
    observe(next: DuelView) {
      const key = `${next.series}:${next.round}`;
      if (key !== epoch) { epoch=key; sequence=0; pending=[]; }
      sequence = Math.max(sequence,next.ack);
      view=next;
      pending=pending.filter(action => action.seq>next.ack);
      predicted=structuredClone(next.own);
      if (next.phase === "playing") for (const action of pending) act(predicted,action.input);
      else pending=[];
    },
    input(input: DuelInput): DuelAction | null {
      if (!view || view.phase !== "playing" || !predicted || predicted.status !== "playing" || pending.length>=256) return null;
      const action={seq:++sequence,input};
      pending.push(action);
      act(predicted,input);
      return {type:"input",series:view.series,round:view.round,...action};
    },
    get state() { return predicted; },
  };
}
