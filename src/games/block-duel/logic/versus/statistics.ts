import type {DuelPlayer,DuelState,MatchStanding,MatchStats} from "./types";

export function emptyStats():MatchStats {return {sent:0,received:0,cancelled:0,pieces:0,lines:0,seconds:0};}
export function totalStats(actor:DuelPlayer):MatchStats {
  const done=actor.completedStats;
  return {sent:done.sent+actor.sent,received:done.received+actor.received,cancelled:done.cancelled+actor.cancelled,
    pieces:done.pieces+actor.game.pieces,lines:done.lines+actor.game.lines,seconds:done.seconds+actor.game.elapsed};
}
export function matchStandings(state:DuelState):MatchStanding[] {
  const sorted=[...state.players].sort((a,b)=>{
    if(a.player.id===state.winner) return -1;
    if(b.player.id===state.winner) return 1;
    return b.wins-a.wins||a.player.seat-b.player.seat;
  });
  const rows:MatchStanding[]=[];
  for(const [index,actor] of sorted.entries()) {
    const previous=rows[index-1],stats=totalStats(actor);
    const rank=state.phase==="finished"&&!state.winner ? null : previous&&previous.wins===actor.wins&&previous.player.id!==state.winner ? previous.rank : index+1;
    rows.push({player:{...actor.player},rank,wins:actor.wins,stats,
      apm:stats.seconds>0 ? stats.sent*60/stats.seconds : null,
      pps:stats.seconds>0 ? stats.pieces/stats.seconds : null,
      status:actor.player.id===state.winner ? "winner" : actor.disconnectedAt!==null ? "disconnected" : actor.withdrawn ? "withdrawn" : state.phase==="finished" ? "finished" : actor.eliminated ? "eliminated" : "playing"});
  }
  return rows;
}
