import type { RealtimeGameRules } from "@/core/game/contracts";
import { act, createState, step } from "../engine";
import { attackLines, cancelGarbage, pendingRows, receiveGarbage } from "./garbage";
import type { DuelAction, DuelPlayer, DuelState, DuelView } from "./types";
import { parseDuelAction } from "./actions";
import { COUNTDOWN, DISCONNECT_GRACE, eliminate, rematchPlayers, resetBoards, settleLosses, startRound, tryRematch } from "./match-flow";
import { isAlive, refreshTargets, distributeAttack } from "./targeting";
import {emptyStats,matchStandings} from "./statistics";
export { DISCONNECT_GRACE } from "./match-flow";
const isFinished=(state:Pick<DuelState,"phase">)=>state.phase==="finished";

function resolveLock(state: DuelState, actor: DuelPlayer) {
  const clear = actor.game.lastClear!;
  const attack = attackLines(clear);
  const outgoing = cancelGarbage(actor.pending, attack);
  actor.cancelled += attack - outgoing;
  distributeAttack(state,actor,outgoing);
  if (clear.lines === 0) actor.received += receiveGarbage(actor.game, actor.pending, state.clock);
}

// Only the authority calls this with the lobby's connected roster.
export function syncDuelConnections(state: DuelState, connectedIds: readonly string[], allowRematch?: (count: number) => boolean) {
  for (const actor of state.players) {
    if (connectedIds.includes(actor.player.id)) actor.disconnectedAt = null;
    else if (actor.disconnectedAt === null) actor.disconnectedAt = state.clock;
  }
  refreshTargets(state);
  if (state.phase === "finished" && allowRematch?.(rematchPlayers(state).length) !== false) tryRematch(state);
}

export const duelRules: RealtimeGameRules<DuelState, DuelAction, DuelView, { seed: number }> = {
  mode: "realtime",
  create({ players, settings, matchId }) {
    if (players.length < 2 || players.length > 10 || new Set(players.map(player=>player.id)).size !== players.length) throw new Error("Block Duel requires 2–10 distinct players");
    const state: DuelState = {
      matchId, seed:settings.seed, garbageRng:settings.seed >>> 0, series:1, round:1,
      phase:"loading", clock:0, nextIn:COUNTDOWN, target:3, winner:null, roundWinner:null, reason:null,
      players:players.map(player => ({ completedStats:emptyStats(),player:{...player}, game:createState({mode:"versus",seed:settings.seed}), pending:[], sent:0, received:0, cancelled:0, wins:0, ready:false, rematch:false, disconnectedAt:null, lastSeq:0, targetId:null, targetingLoad:0, targetedAt:-Infinity, eliminated:false, withdrawn:false, placement:null })),
    };
    refreshTargets(state);
    return state;
  },
  parseAction:parseDuelAction,
  apply(state, id, action) {
    const actor = state.players.find(player => player.player.id === id);
    if (!actor || action.series !== state.series || action.round !== state.round || actor.disconnectedAt !== null) return false;
    if (action.type === "ready" && state.phase === "loading" && !actor.withdrawn) {
      actor.ready = true;
      if (state.players.filter(player=>!player.withdrawn).every(player=>player.ready)) { state.phase="countdown"; state.nextIn=COUNTDOWN; }
      return true;
    }
    if (action.type === "rematch" && state.phase === "finished" && rematchPlayers(state).length >= 2) {
      actor.rematch = true;
      tryRematch(state);
      return true;
    }
    if (action.type === "surrender" && state.phase !== "finished" && !actor.withdrawn) {
      eliminate(state,[actor],true,"surrender"); return true;
    }
    if (action.type !== "input" || state.phase !== "playing" || !isAlive(actor) || action.seq <= actor.lastSeq) return false;
    actor.lastSeq = action.seq;
    act(actor.game, action.input, () => resolveLock(state,actor));
    settleLosses(state);
    return true;
  },
  step(state, dt) {
    if (!Number.isFinite(dt) || dt <= 0 || isFinished(state)) return;
    state.clock += dt;
    const disconnected=state.players.filter(actor=>!actor.withdrawn && actor.disconnectedAt!==null && state.clock-actor.disconnectedAt+1e-9>=DISCONNECT_GRACE);
    if(disconnected.length) {
      eliminate(state,disconnected,true,"disconnect");
      if(state.phase==="finished") return;
      if(state.phase==="loading" && state.players.filter(actor=>!actor.withdrawn).every(actor=>actor.ready)) { state.phase="countdown";state.nextIn=COUNTDOWN; }
    }
    if (state.phase === "countdown" || state.phase === "round-end") {
      state.nextIn -= dt;
      if (state.nextIn <= 1e-9) {
        if (state.phase === "round-end") { state.round++; resetBoards(state); }
        else startRound(state);
      }
      return;
    }
    if (state.phase !== "playing") return;
    for (const actor of state.players) if(isAlive(actor)) step(actor.game,dt,()=>resolveLock(state,actor));
    settleLosses(state);
  },
  getPlayerView(state, id) {
    const own=state.players.find(actor=>actor.player.id===id);
    if(!own) throw new Error("Unknown Block Duel player");
    const connected=rematchPlayers(state);
    return {
      standings:matchStandings(state),
      series:state.series, round:state.round, phase:state.phase, clock:state.clock, nextIn:state.nextIn, target:state.target,
      winner:state.winner, roundWinner:state.roundWinner, reason:state.reason,
      own:own.game, player:own.player, wins:own.wins,
      opponents:state.players.filter(actor=>actor!==own).map(actor=>({player:actor.player,board:{board:actor.game.board,active:actor.game.active,status:actor.game.status},wins:actor.wins,pending:pendingRows(actor.pending),sent:actor.sent,eliminated:actor.eliminated,withdrawn:actor.withdrawn,disconnected:actor.disconnectedAt!==null,placement:actor.placement})),
      pending:own.pending, sent:own.sent, received:own.received, cancelled:own.cancelled, ack:own.lastSeq,
      ready:own.ready, rematch:own.rematch, rematchReady:connected.filter(actor=>actor.rematch).length,rematchRequired:connected.length,canRematch:connected.length>=2,
      targetId:own.targetId,alive:state.players.filter(isAlive).length,total:state.players.length,eliminated:own.eliminated,withdrawn:own.withdrawn,placement:own.placement,
    };
  },
  getResult(state) {
    if(state.phase!=="finished") return null;
    const standings=matchStandings(state);
    return {
      matchId:state.matchId,outcome:state.winner ? "completed" : "draw",reason:state.reason??undefined,
      standings:state.players.map(actor=>({playerId:actor.player.id,rank:standings.find(row=>row.player.id===actor.player.id)!.rank,score:actor.wins,status:actor.disconnectedAt!==null ? "disconnected" : actor.withdrawn ? "left" : "finished"})),
    };
  },
};
