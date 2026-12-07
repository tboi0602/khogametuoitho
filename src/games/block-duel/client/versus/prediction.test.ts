import {describe,it,expect} from "vitest";
import {createDuelPredictor} from "./prediction";
import {duelRules} from "../../logic/versus/rules";

describe("duel local input prediction",()=>{
  function fixture() {
    const state=duelRules.create({matchId:"m",players:[{id:"a",name:"A",seat:0},{id:"b",name:"B",seat:1}],settings:{seed:1},random:()=>0});
    state.phase="playing";for(const p of state.players) p.game.status="playing";
    const predictor=createDuelPredictor();predictor.observe(duelRules.getPlayerView(state,"b"));return {state,predictor};
  }
  it("moves immediately without touching authority; ack reconciles without double-applying",()=>{
    const {state,predictor}=fixture();const x=state.players[1].game.active.x;
    const action=predictor.input("left")!;expect(predictor.state?.active.x).toBe(x-1);expect(state.players[1].game.active.x).toBe(x);
    duelRules.apply(state,"b",action,0);predictor.observe(duelRules.getPlayerView(state,"b"));expect(predictor.state?.active.x).toBe(x-1);
  });
  it("replays pending inputs over a fresh snapshot and drops old-round input",()=>{
    const {state,predictor}=fixture();predictor.input("left");predictor.observe(duelRules.getPlayerView(state,"b"));
    expect(predictor.state?.active.x).toBe(2);
    state.round++;state.players[1].lastSeq=0;predictor.observe(duelRules.getPlayerView(state,"b"));
    expect(predictor.state?.active.x).toBe(3);expect(predictor.input("right")).toMatchObject({round:2,seq:1});
  });
});
