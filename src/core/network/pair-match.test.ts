import { pairCheck } from "./pair-check";
import { expect,it } from "vitest";
import { PairMatch,parseRoster } from "../../../cloudflare/pair-match";
import type { CaroView } from "../../games/caro/logic/types";

const players=["a","b"].map((id,seat)=>({id,name:id,seat}));
it("binds both seats to distinct canonical players",()=>{
  expect(parseRoster(players)).toEqual(players);
  for(const raw of [[],players.slice().reverse(),[players[0],players[0]],
      [players[0],{...players[1],id:"__proto__"}],null]) expect(parseRoster(raw)).toBeNull();
});
it("accepts legal moves only, changes starter and rejects delayed moves",()=>{
  const m=new PairMatch("caro",players,"test");
  const play=(i:number,x:number,y:number)=>m.apply(i,{type:"place",x,y},1,0);
  expect(play(1,0,0)).toBe(false);
  for(let i=0;i<5;i++){
    expect(play(0,i,0)).toBe(true);
    expect(play(1,i,0)).toBe(false);
    if(i<4) expect(play(1,i,1)).toBe(true);
  }
  expect(pairCheck(m.view(0))).toBe(pairCheck(m.view(1)));
  expect(m.view(0)).toEqual(m.view(1));
  expect(m.view(1)).toMatchObject({winnerId:"a",moveCount:9,scores:{a:1,b:0}});
  expect(m.apply(1,{type:"rematch"},1,0)).toBe(true);
  expect(play(1,0,0)).toBe(false);
  expect(pairCheck(m.view(0))).toBe(pairCheck(m.view(1)));
  expect(m.view(0)).toMatchObject({currentPlayerId:"b",marks:{},round:2});
  m.forfeit(0,0);
  m.forfeit(1,0);
  expect((m.view(0) as CaroView).scores).toEqual({a:1,b:1});
});
