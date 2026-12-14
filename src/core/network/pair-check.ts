import type { CaroView } from "../../games/caro/logic/types";

export function pairCheck(view:CaroView){
  const data=JSON.stringify([view.round,view.currentPlayerId,view.marks,view.scores,view.winnerId]);
  let hash=2166136261;
  for(let i=0;i<data.length;i++) hash=Math.imul(hash^data.charCodeAt(i),16777619);
  return hash>>>0;
}
