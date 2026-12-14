import type { CaroView } from "../../games/caro/logic/types";
import type { DuelView } from "../../games/block-duel/logic/versus/types";

// Compare the same confirmed fields from either seat. Exclude local prediction.
export function pairCheck(view:CaroView|DuelView){
  let data:string;
  if("marks" in view){
    data=JSON.stringify([view.round,view.currentPlayerId,view.marks,view.scores,view.winnerId]);
  } else {
    const opponent=view.opponents[0];
    const own=[view.wins,view.own.board,view.own.active];
    const other=[opponent.wins,opponent.board.board,opponent.board.active];
    data=JSON.stringify([view.series,view.round,view.phase,view.winner,
      ...(view.player.seat===0?[own,other]:[other,own])]);
  }
  let hash=2166136261;
  for(let i=0;i<data.length;i++) hash=Math.imul(hash^data.charCodeAt(i),16777619);
  return hash>>>0;
}
