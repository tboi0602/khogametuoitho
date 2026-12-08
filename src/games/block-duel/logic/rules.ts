import type { RealtimeGameRules } from "@/core/game/contracts";
import { act, createState, step, type Action, type Settings, type State } from "./engine";
export type MatchState = { game: State; owner: string; matchId: string };
const actions: readonly Action[] = ["start","pause","restart","left","right","down","sonic","drop","cw","ccw","rotate180","hold"];
export const blockRules: RealtimeGameRules<MatchState, Action, State, Settings> = {
  mode: "realtime",
  create: ({ settings,players,matchId }) => ({game:createState(settings),owner:players[0].id,matchId}),
  parseAction: raw => typeof raw === "string" && actions.includes(raw as Action) ? raw as Action : null,
  apply(state,playerId,action) { if (playerId !== state.owner) return false; act(state.game,action); return true; },
  step: (state,dt) => step(state.game,dt),
  getPlayerView: state => state.game,
  getResult: state => ["won","lost"].includes(state.game.status) ? {
    matchId:state.matchId,outcome:"completed",standings:[{playerId:state.owner,rank:state.game.status === "won" ? 1 : null,score:state.game.score,status:"finished"}],
  } : null,
};
