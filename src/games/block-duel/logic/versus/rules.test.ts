import { describe, expect, it } from "vitest";
import { createState, ghost, HEIGHT } from "../engine";
import { duelRules, syncDuelConnections } from "./rules";
import { attackLines, cancelGarbage, pendingRows, receiveGarbage } from "./garbage";
import type { DuelInput, DuelState } from "./types";

const players=[{id:"host",name:"Host",seat:0},{id:"guest",name:"Guest",seat:1}];
function match() { return duelRules.create({matchId:"m",players,settings:{seed:123},random:()=>0}); }
function tick(s:DuelState,seconds:number) {for(let i=0;i<Math.round(seconds*60);i++) duelRules.step(s,1/60,i*1000/60);}
function start() {
  const s=match();
  for(const p of players) duelRules.apply(s,p.id,{type:"ready",series:1,round:1},0);
  tick(s,3);expect(s.phase).toBe("playing");return s;
}
function input(s:DuelState,id:string,action:DuelInput) {
  return duelRules.apply(s,id,{type:"input",series:s.series,round:s.round,seq:s.players.find(p=>p.player.id===id)!.lastSeq+1,input:action},0);
}
function tDouble(s:DuelState,index=0) {
  const drill=createState({mode:"practice",seed:1,drill:"t-double"});
  const actor=s.players[index];actor.game.board=drill.board;actor.game.active=drill.active;
  actor.game.lowest=drill.active.y;
  input(s,actor.player.id,"sonic");input(s,actor.player.id,"cw");input(s,actor.player.id,"drop");
}

describe("duel match lifecycle",()=>{
  it("requires exactly two actors and both loaded before the synchronized countdown",()=>{
    expect(()=>duelRules.create({matchId:"x",players:[players[0]],settings:{seed:1},random:()=>0})).toThrow();
    const s=match();tick(s,4);expect(s.phase).toBe("loading");
    duelRules.apply(s,"host",{type:"ready",series:1,round:1},0);tick(s,4);expect(s.phase).toBe("loading");
    duelRules.apply(s,"guest",{type:"ready",series:1,round:1},0);tick(s,2);expect(s.phase).toBe("countdown");
    expect(input(s,"host","drop")).toBe(false);tick(s,1);expect(s.phase).toBe("playing");
    expect(s.players[0].game.active).toEqual(s.players[1].game.active);
    expect(s.players[0].game.queue).toEqual(s.players[1].game.queue);
  });
  it("awards rounds, ends first-to-three and requires mutual consent for rematch",()=>{
    const s=start();
    for(let round=1;round<=3;round++) {
      s.players[1].game.status="lost";tick(s,1/60);
      expect(s.players[0].wins).toBe(round);
      if(round<3) {expect(s.phase).toBe("round-end");tick(s,2);expect(s.phase).toBe("countdown");tick(s,3);expect(s.round).toBe(round+1);}
    }
    expect(s.phase).toBe("finished");expect(s.winner).toBe("host");
    expect(duelRules.getResult(s)?.standings.map(p=>p.rank)).toEqual([1,2]);
    const previous=structuredClone(s.players[0].game.queue);
    duelRules.apply(s,"host",{type:"rematch",series:s.series,round:s.round},0);expect(s.phase).toBe("finished");
    duelRules.apply(s,"guest",{type:"rematch",series:s.series,round:s.round},0);
    expect(s.phase).toBe("countdown");expect(s.series).toBe(2);expect(s.round).toBe(1);expect(s.players.map(p=>p.wins)).toEqual([0,0]);
    expect(s.players[0].game.queue).not.toEqual(previous);
  });
  it("same tick top-outs draw without awarding either player",()=>{
    const s=start();for(const p of s.players) p.game.status="lost";tick(s,1/60);
    expect(s.phase).toBe("round-end");expect(s.roundWinner).toBeNull();expect(s.players.map(p=>p.wins)).toEqual([0,0]);
  });
  it("forfeits only after authority-observed disconnect grace and blocks rematch",()=>{
    const s=start();syncDuelConnections(s,["host"]);tick(s,4);
    expect(s.phase).toBe("playing");expect(input(s,"guest","drop")).toBe(false);
    tick(s,1.1);expect(s.phase).toBe("finished");expect(s.winner).toBe("host");expect(s.reason).toBe("disconnect");
    expect(duelRules.getResult(s)?.standings[1].status).toBe("disconnected");
    expect(duelRules.apply(s,"host",{type:"rematch",series:s.series,round:s.round},0)).toBe(false);
  });
  it("clears a transient disconnected flag and never permits a unilateral restart/pause",()=>{
    const s=start();syncDuelConnections(s,["host"]);tick(s,3);syncDuelConnections(s,["host","guest"]);tick(s,3);
    expect(s.phase).toBe("playing");
    for(const input of ["pause","restart","start"]) expect(duelRules.parseAction({type:"input",series:1,round:1,seq:1,input})).toBeNull();
    expect(duelRules.parseAction({type:"disconnect",series:1,round:1})).toBeNull();
  });
  it("surrender ends the series; old-round, duplicate and foreign actions cannot change state",()=>{
    const s=start();input(s,"guest","left");const current=structuredClone(s.players[1].game);
    for(const id of ["guest","stranger"]) expect(duelRules.apply(s,id,{type:"input",series:1,round:1,seq:1,input:"drop"},0)).toBe(false);
    expect(duelRules.apply(s,"guest",{type:"input",series:0,round:1,seq:2,input:"drop"},0)).toBe(false);
    expect(s.players[1].game).toEqual(current);
    duelRules.apply(s,"guest",{type:"surrender",series:1,round:1},0);expect(s.winner).toBe("host");expect(s.phase).toBe("finished");
    for(const id of ["host","guest"]) duelRules.apply(s,id,{type:"rematch",series:1,round:1},0);
    expect(duelRules.apply(s,"guest",{type:"input",series:1,round:1,seq:999,input:"drop"},0)).toBe(false);
  });
  it("provides each player their own state and only the public opponent board",()=>{
    const s=start();input(s,"host","hold");
    const view=duelRules.getPlayerView(s,"guest");
    expect(view.own).toBe(s.players[1].game);expect(view.opponents[0].player.id).toBe("host");
    expect(Object.keys(view.opponents[0].board).sort()).toEqual(["active","board","status"]);
    expect(view.opponents[0]).not.toHaveProperty("queue");expect(view.opponents[0]).not.toHaveProperty("rng");
  });
  it("rejects malformed or oversized action shapes",()=>{
    for(const raw of [null,[],{}, {type:"input",series:1,round:1,seq:NaN,input:"drop"}, {type:"input",series:1,round:1,seq:Infinity,input:"drop"}, {type:"ready",series:1.2,round:1}]) expect(duelRules.parseAction(raw)).toBeNull();
  });
});

describe("attack and garbage resolution",()=>{
  it("T-double sends four with a one-second warning; time alone never raises garbage",()=>{
    const s=start();tDouble(s);const target=s.players[1];
    expect(s.players[0].sent).toBe(4);expect(pendingRows(target.pending)).toBe(4);
    const board=structuredClone(target.game.board);tick(s,1.1);expect(target.game.board).toEqual(board);
    input(s,"guest","drop");expect(target.received).toBe(4);expect(pendingRows(target.pending)).toBe(0);
    expect(target.game.board.slice(-4).every(row=>row.filter(cell=>cell==="G").length===9)).toBe(true);
  });
  it("cancels incoming rows FIFO before sending excess to the opponent",()=>{
    const s=start();s.players[0].pending=[{rows:3,hole:0,readyAt:0}];tDouble(s);
    expect(s.players[0].cancelled).toBe(3);expect(s.players[0].sent).toBe(1);expect(s.players[0].received).toBe(0);
    expect(pendingRows(s.players[1].pending)).toBe(1);
  });
  it("blocks matured garbage on a line clear after cancelling its attack",()=>{
    const s=start();s.players[0].pending=[{rows:7,hole:0,readyAt:0}];tDouble(s);
    expect(pendingRows(s.players[0].pending)).toBe(3);expect(s.players[0].received).toBe(0);expect(s.players[0].game.board.flat()).not.toContain("G");
  });
  it("caps entry at eight per lock and handles overflow as top-out",()=>{
    const s=start();const actor=s.players[0];actor.pending=[{rows:12,hole:2,readyAt:0}];
    input(s,"host","drop");expect(actor.received).toBe(8);expect(pendingRows(actor.pending)).toBe(4);expect(actor.game.board).toHaveLength(HEIGHT);
    const game=createState({mode:"versus",seed:1});game.board[0][0]="J";
    const pending=[{rows:1,hole:0,readyAt:0}];receiveGarbage(game,pending,0);expect(game.status).toBe("lost");expect(game.board).toHaveLength(HEIGHT);
  });
  it("does not apply immature rows; partial cancellation preserves hole and deadline",()=>{
    const game=createState({mode:"versus",seed:1});
    const pending=[{rows:3,hole:4,readyAt:10},{rows:2,hole:8,readyAt:12}];
    expect(cancelGarbage(pending,4)).toBe(0);expect(pending).toEqual([{rows:1,hole:8,readyAt:12}]);
    expect(receiveGarbage(game,pending,11)).toBe(0);expect(receiveGarbage(game,pending,12)).toBe(1);
    expect(game.board.at(-1)?.[8]).toBeNull();
  });
  it("incoming rows never change the seeded piece stream",()=>{
    const s=start();s.players[0].pending=[{rows:2,hole:0,readyAt:0}];
    input(s,"host","drop");input(s,"guest","drop");
    expect(s.players[0].game.queue).toEqual(s.players[1].game.queue);expect(s.players[0].game.active.kind).toBe(s.players[1].game.active.kind);
  });
  it("balances Mini/Full spins, combo, B2B and perfect clears independently from score",()=>{
    const clear={id:1,at:0,lines:2,spin:null,combo:0,backToBack:0,bonus:false,perfect:false};
    expect(attackLines(clear)).toBe(1);
    expect(attackLines({...clear,spin:{kind:"T",mini:false}})).toBe(4);
    expect(attackLines({...clear,spin:{kind:"L",mini:true}})).toBe(1);
    expect(attackLines({...clear,lines:4,combo:4,bonus:true})).toBe(7);
    expect(attackLines({...clear,perfect:true})).toBe(10);
    expect(attackLines({...clear,lines:0,spin:{kind:"T",mini:false}})).toBe(0);
  });
  it("a garbage top-out gives exactly one round win",()=>{
    const s=start();const actor=s.players[0];actor.game.board[0][0]="J";actor.pending=[{rows:1,hole:0,readyAt:0}];
    input(s,"host","drop");expect(s.phase).toBe("round-end");expect(s.roundWinner).toBe("guest");
    tick(s,.5);expect(s.players[1].wins).toBe(1);
  });
  it("gravity locks also run the same attack handler",()=>{
    const s=start();const actor=s.players[0];
    const drill=createState({mode:"practice",seed:1,drill:"t-double"});actor.game.board=drill.board;actor.game.active=drill.active;
    input(s,"host","sonic");input(s,"host","cw");actor.game.active=ghost(actor.game);
    tick(s,.5);expect(actor.sent).toBe(4);expect(pendingRows(s.players[1].pending)).toBe(4);
  });
});
