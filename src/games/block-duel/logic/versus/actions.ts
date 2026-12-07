import type {DuelAction,DuelInput} from "./types";
const INPUTS: readonly DuelInput[]=["left","right","down","sonic","drop","cw","ccw","rotate180","hold"];

export function parseDuelAction(raw:unknown):DuelAction|null {
  if(!raw || typeof raw!=="object" || Array.isArray(raw)) return null;
  const action=raw as Record<string,unknown>;
  if(!Number.isSafeInteger(action.series) || !Number.isSafeInteger(action.round) || (action.series as number)<1 || (action.round as number)<1) return null;
  const epoch={series:action.series as number,round:action.round as number};
  if(["ready","rematch","surrender"].includes(action.type as string)) return {type:action.type as "ready"|"rematch"|"surrender",...epoch};
  if(action.type==="input" && Number.isSafeInteger(action.seq) && (action.seq as number)>0 && INPUTS.includes(action.input as DuelInput)) return {type:"input",...epoch,seq:action.seq as number,input:action.input as DuelInput};
  return null;
}
