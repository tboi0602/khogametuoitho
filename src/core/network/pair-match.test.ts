import { pairCheck } from "./pair-check";
import { expect,it } from "vitest";
import { PairMatch,parseRoster } from "../../../cloudflare/pair-match";
import type { DuelView } from "../../games/block-duel/logic/versus/types";
import type { CaroView } from "../../games/caro/logic/types";

const players=["a","b"].map((id,seat)=>({id,name:id,seat}));
it("binds both seats to distinct canonical players",()=>{
  expect(parseRoster(players)).toEqual(players);
  for(const raw of [[],players.slice().reverse(),[players[0],players[0]],
      [players[0],{...players[1],id:"__proto__"}],null]) expect(parseRoster(raw)).toBeNull();
});
it("accepts legal moves only, changes starter and rejects delayed moves",()=>{
  const m=new PairMatch("caro",players,"test",1);
  const play=(i:number,x:number,y:number)=>m.apply(i,{type:"place",x,y},1,0);
  expect(play(1,0,0)).toBe(false);
  for(let i=0;i<5;i++){
    expect(play(0,i,0)).toBe(true);
    expect(play(1,i,0)).toBe(false);
    if(i<4) expect(play(1,i,1)).toBe(true);
  }
  expect(m.view(0)).toEqual(m.view(1));
  expect(m.view(1)).toMatchObject({winnerId:"a",moveCount:9,scores:{a:1,b:0}});
  expect(m.apply(1,{type:"rematch"},1,0)).toBe(true);
  expect(play(1,0,0)).toBe(false);
  expect(m.view(0)).toMatchObject({currentPlayerId:"b",marks:{},round:2});
  m.forfeit(0,0);
  m.forfeit(1,0);
  expect((m.view(0) as CaroView).scores).toEqual({a:1,b:1});
});
it("simulates both boards, acknowledges inputs once, and restarts by consent",()=>{
  const m=new PairMatch("block-duel",players,"test",1);
  const view=(i:number)=>m.view(i) as DuelView;
  const send=(i:number,type:string,seq=1)=>m.apply(i,{series:1,round:1,type,seq,input:"drop"},1,0);
  send(1,"ready");
  expect(view(1).phase).toBe("loading");
  send(0,"ready");
  for(let i=0;i<62;i++) m.step(50,i*50);
  for(const side of [0,1]){
    expect(send(side,"input")).toBe(true);
    expect(send(side,"input")).toBe(false);
    expect(view(side).own.pieces).toBe(1);
    expect(pairCheck(view(0))).toBe(pairCheck(view(1)));
    expect(view(side).own.board).toEqual(view(1-side).opponents[0].board.board);
  }
  expect(send(0,"surrender")).toBe(true);
  expect(view(1).winner).toBe("b");
  send(1,"rematch");
  expect(m.finished).toBe(true);
  send(0,"rematch");
  expect(m.series).toBe(2);
  expect(send(1,"input",2)).toBe(false);
  m.forfeit(1,0);
  expect(view(0)).toMatchObject({phase:"finished",reason:"disconnect",winner:"a"});
});
