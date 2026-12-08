import {act,createState} from "../engine";
import type {DuelPlayer,DuelState} from "./types";
import {isAlive,refreshTargets} from "./targeting";
import {emptyStats,totalStats} from "./statistics";

export const DISCONNECT_GRACE=5, COUNTDOWN=3, ROUND_BREAK=2;

function roundSeed(state: Pick<DuelState,"seed"|"series"|"round">) {
  return (state.seed+(state.series-1)*104729+(state.round-1)*7919)|0;
}

export function resetBoards(state:DuelState,preserveStats=true) {
  for(const actor of state.players) {
    actor.completedStats=preserveStats ? totalStats(actor) : emptyStats();
    actor.game=createState({mode:"versus",seed:roundSeed(state)});
    actor.targetingLoad=0;actor.targetedAt=-Infinity;actor.targetId=null;
    actor.pending=[];actor.sent=0;actor.received=0;actor.cancelled=0;
    actor.lastSeq=0;actor.rematch=false;actor.eliminated=actor.withdrawn;actor.placement=null;
    if(actor.withdrawn) actor.game.status="lost";
  }
  state.roundWinner=null;state.winner=null;state.reason=null;
  state.phase="countdown";state.nextIn=COUNTDOWN;
  refreshTargets(state);
}

export function decideRound(state:DuelState,reason:DuelState["reason"]) {
  if(state.phase==="finished" || state.phase==="round-end") return;
  const contenders=state.players.filter(actor=>!actor.withdrawn);
  const alive=state.players.filter(isAlive);
  if(alive.length>1) return;
  const winner=alive[0];
  // Do not award a round while players are merely loading/counting down,
  // except a match forfeit that leaves fewer than two contenders.
  if(state.phase!=="playing" && contenders.length>=2) return;
  state.reason=winner ? reason : "draw";
  state.roundWinner=winner?.player.id??null;
  if(winner) {winner.wins++;winner.placement=1;winner.game.status="won";}
  if(contenders.length<2 || (winner?.wins??0)>=state.target) {
    state.phase="finished";state.winner=winner?.player.id??null;
  } else {state.phase="round-end";state.nextIn=ROUND_BREAK;}
}

export function eliminate(state:DuelState,actors:DuelPlayer[],withdraw:boolean,reason:DuelState["reason"]) {
  const fresh=actors.filter(actor=>!actor.eliminated);
  for(const actor of actors) {
    if(withdraw) actor.withdrawn=true;
    actor.eliminated=true;actor.game.status="lost";actor.pending=[];
  }
  const placement=state.players.filter(isAlive).length+1;
  for(const actor of fresh) actor.placement=placement;
  refreshTargets(state);
  // Leaving between rounds must not award the preceding round twice.
  if(state.phase==="round-end") {
    const remaining=state.players.filter(actor=>!actor.withdrawn);
    if(remaining.length<2) {state.phase="finished";state.winner=remaining[0]?.player.id??null;state.reason=reason;}
  } else decideRound(state,reason);
}

export function settleLosses(state:DuelState) {
  const losers=state.players.filter(actor=>!actor.eliminated && actor.game.status==="lost");
  if(losers.length) eliminate(state,losers,false,"topout");
}

export function startRound(state:DuelState) {
  state.phase="playing";state.nextIn=0;
  for(const actor of state.players) if(!actor.withdrawn) act(actor.game,"start");
}

export function rematchPlayers(state:DuelState) {
  return state.players.filter(actor=>actor.disconnectedAt===null);
}

export function tryRematch(state:DuelState) {
  const connected=rematchPlayers(state);
  if(state.phase!=="finished" || connected.length<2 || !connected.every(actor=>actor.rematch)) return;
  state.series++;state.round=1;
  for(const actor of state.players) {actor.wins=0;actor.withdrawn=actor.disconnectedAt!==null;}
  resetBoards(state,false);
}
