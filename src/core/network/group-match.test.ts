import { expect, it } from "vitest";
import { GroupBudget } from "../../../cloudflare/group-budget";
import { GroupMatch } from "../../../cloudflare/group-match";
import { parseRoster } from "../../../cloudflare/pair-match";

const players=["a","b","c","d"].map((id,seat)=>({id,name:id,seat}));
it("limits large rosters to the preview and retains validated selections",()=>{
  const seats=players.map(p=>({...p,character:"red"}));
  expect(parseRoster(seats)).toBeNull();
  expect(parseRoster(seats,4)).toEqual(seats);
  expect(parseRoster([...seats,seats[0]],4)).toBeNull();
});

it("uses the last valid signal, renews grace on recovery and refuses expired seats",()=>{
  const b=new GroupBudget(4);
  b.signal(0,100);
  b.check(20000);
  expect(b.paused).toBe(false);
  expect(b.removed.has(0)).toBe(false);
  b.signal(0,20001);
  b.check(40000);
  expect(b.removed.has(0)).toBe(false);
  b.signal(0,40001);
  expect(b.removed.has(0)).toBe(true);
  expect(b.result).toBe("cancel");
});

it("freezes only the missing card player's turn and hides other hands",()=>{
  const m=new GroupMatch("tien-len",players,"test",{white:"off"});
  const views=players.map((_,i)=>m.view(i));
  const dealer=views.findIndex(v=>"match" in v && v.you===v.match.turn);
  const view=views[dealer];
  if(!("match" in view))throw Error("missing hand");
  expect(view.match.hand).toHaveLength(13);
  expect(view.match.players.every(p=>!("hand" in p))).toBe(true);
  m.connection(dealer,true);
  m.step(22000);
  expect(m.view(dealer)).toMatchObject({match:{remainingMs:view.match.remainingMs}});
  m.forfeit(dealer);
  expect(m.view(dealer)).toMatchObject({match:{turn:expect.not.stringMatching("^"+view.you+"$")}});
  m.step(22000);
  expect(m.view(dealer)).toMatchObject({match:{revision:2}});
});
