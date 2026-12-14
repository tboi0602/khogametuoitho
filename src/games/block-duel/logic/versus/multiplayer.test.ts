import {describe,it,expect} from "vitest";
import {createState} from "../engine";
import {duelRules,syncDuelConnections} from "./rules";
import type {DuelInput,DuelState} from "./types";

const roster=(count:number)=>Array.from({length:count},(_,seat)=>({id:`p${seat}`,name:`Player ${seat}`,seat}));
function create(count=10) {return duelRules.create({matchId:"multi",players:roster(count),settings:{seed:10},random:()=>0});}
function tick(state:DuelState,seconds:number) {for(let i=0;i<Math.round(seconds*60);i++) duelRules.step(state,1/60,i*1000/60);}
function start(count=10) {
  const state=create(count);
  for(const actor of state.players) duelRules.apply(state,actor.player.id,{type:"ready",series:1,round:1},0);
  tick(state,3);return state;
}
function input(state:DuelState,index:number,input:DuelInput) {
  const actor=state.players[index];
  return duelRules.apply(state,actor.player.id,{type:"input",series:state.series,round:state.round,seq:actor.lastSeq+1,input},0);
}
function tDouble(state:DuelState,index=0) {
  const drill=createState({mode:"practice",seed:1,drill:"t-double"});
  state.players[index].game.board=drill.board;state.players[index].game.active=drill.active;
  input(state,index,"sonic");input(state,index,"cw");input(state,index,"drop");
}

describe("2–10 player survival matches",()=>{
  it("allows every room size through ten, rejects eleven, and waits for the tenth loaded client",()=>{
    for(let count=2;count<=10;count++) expect(create(count).players).toHaveLength(count);
    expect(()=>create(11)).toThrow();
    const s=create();for(const actor of s.players.slice(0,9)) duelRules.apply(s,actor.player.id,{type:"ready",series:1,round:1},0);
    tick(s,4);expect(s.phase).toBe("loading");
    duelRules.apply(s,"p9",{type:"ready",series:1,round:1},0);tick(s,3);expect(s.phase).toBe("playing");
    for(const actor of s.players) expect(actor.game.queue).toEqual(s.players[0].game.queue);
  });
  it("one top-out leaves nine players competing and blocks eliminated inputs",()=>{
    const s=start();s.players[4].game.status="lost";tick(s,1/60);
    expect(s.phase).toBe("playing");expect(duelRules.getPlayerView(s,"p4")).toMatchObject({eliminated:true,placement:10,alive:9});
    expect(input(s,4,"drop")).toBe(false);
    const pieces=s.players[4].game.pieces;tick(s,1);expect(s.players[4].game.pieces).toBe(pieces);
    expect(s.players.every(actor=>actor.wins===0)).toBe(true);
  });
  it("awards only the last survivor, and respawns eliminated players next round",()=>{
    const s=start();for(const actor of s.players.slice(1)) actor.game.status="lost";tick(s,1/60);
    expect(s.phase).toBe("round-end");expect(s.roundWinner).toBe("p0");expect(s.players[0].wins).toBe(1);
    expect(s.players.slice(1).every(actor=>actor.placement===2)).toBe(true);
    tick(s,2);tick(s,3);expect(s.round).toBe(2);expect(duelRules.getPlayerView(s,"p7").alive).toBe(10);
    expect(s.players.every(actor=>!actor.eliminated&&actor.game.status==="playing")).toBe(true);
  });
  it("handles all-player simultaneous top-outs as a draw, not nine accidental wins",()=>{
    const s=start();for(const actor of s.players) actor.game.status="lost";tick(s,1/60);
    expect(s.reason).toBe("draw");expect(s.roundWinner).toBeNull();expect(s.players.every(actor=>actor.wins===0)).toBe(true);
    tick(s,2);tick(s,3);expect(duelRules.getPlayerView(s,"p0").alive).toBe(10);
  });
  it("surrender removes one contender for the series and keeps everyone else playing",()=>{
    const s=start();duelRules.apply(s,"p4",{type:"surrender",series:1,round:1},0);
    expect(s.phase).toBe("playing");expect(s.players[4]).toMatchObject({withdrawn:true,eliminated:true});
    for(const actor of s.players.slice(1)) actor.game.status="lost";tick(s,1/60);tick(s,2);tick(s,3);
    expect(s.players[4].game.status).toBe("lost");expect(s.players[4].eliminated).toBe(true);
    expect(duelRules.getPlayerView(s,"p0").alive).toBe(9);
  });
  it("a disconnect only withdraws that player after grace and does not end a ten-player round",()=>{
    const s=start();syncDuelConnections(s,roster(9).map(player=>player.id));tick(s,4);
    expect(s.players[9].withdrawn).toBe(false);tick(s,1.1);
    expect(s.phase).toBe("playing");expect(s.players[9].withdrawn).toBe(true);expect(duelRules.getPlayerView(s,"p0").alive).toBe(9);
  });
  it("does not award an extra win when a player leaves during a round break",()=>{
    const s=start(2);s.players[1].game.status="lost";tick(s,1/60);
    duelRules.apply(s,"p1",{type:"surrender",series:1,round:1},0);
    expect(s.phase).toBe("finished");expect(s.players[0].wins).toBe(1);
  });
  it("rematch requires all remaining connected players and restores surrendered players",()=>{
    const s=start(3);duelRules.apply(s,"p2",{type:"surrender",series:1,round:1},0);
    s.players[0].wins=2;s.players[1].game.status="lost";tick(s,1/60);expect(s.phase).toBe("finished");
    for(const id of ["p0","p1"]) duelRules.apply(s,id,{type:"rematch",series:1,round:1},0);
    expect(s.phase).toBe("finished");expect(duelRules.getPlayerView(s,"p0")).toMatchObject({rematchReady:2,rematchRequired:3});
    duelRules.apply(s,"p2",{type:"rematch",series:1,round:1},0);
    expect(s.series).toBe(2);expect(s.phase).toBe("countdown");expect(s.players.every(actor=>!actor.withdrawn)).toBe(true);
  });
  it("blocks a queued rematch if the remaining seat count is locked",()=>{
    const s=start(3);
    s.players[0].wins=2;
    for(const actor of s.players.slice(1)) actor.game.status="lost";
    tick(s,1/60);
    for(const id of ["p0","p1"]) duelRules.apply(s,id,{type:"rematch",series:1,round:1},0);
    syncDuelConnections(s,["p0","p1"],count=>count===3);
    expect(s.series).toBe(1);
    expect(s.phase).toBe("finished");
  });
  it("a non-voting player leaving does not strand players who already accepted rematch",()=>{
    const s=start(3);s.players[0].wins=2;for(const actor of s.players.slice(1)) actor.game.status="lost";tick(s,1/60);
    for(const id of ["p0","p1"]) duelRules.apply(s,id,{type:"rematch",series:1,round:1},0);
    syncDuelConnections(s,["p0","p1"]);
    expect(s.series).toBe(2);expect(s.phase).toBe("countdown");expect(s.players[2].withdrawn).toBe(true);
  });
});

describe("targeted attacks and public multi-player views",()=>{
  it("automatically sends a T-double without a targeting action",()=>{
    const s=start();tDouble(s);
    expect(s.players[0].sent).toBe(4);
    expect(s.players.filter(actor=>actor.pending.length)).toHaveLength(1);
    expect(s.players[0].pending).toEqual([]);
    expect(duelRules.parseAction({type:"target",series:1,round:1,playerId:"p7"})).toBeNull();
  });
  it("each of ten views contains nine public boards and no opponents' private state",()=>{
    const s=start();
    for(const actor of s.players) {
      const view=duelRules.getPlayerView(s,actor.player.id);expect(view.opponents).toHaveLength(9);
      expect(view.opponents.some(opponent=>opponent.player.id===actor.player.id)).toBe(false);
      for(const opponent of view.opponents) {
        expect(Object.keys(opponent.board).sort()).toEqual(["active","board","status"]);
        for(const privateKey of ["queue","rng","held","settings"]) expect(opponent).not.toHaveProperty(privateKey);
      }
    }
  });
});
