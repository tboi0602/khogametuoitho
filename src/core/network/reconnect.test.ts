import { expect,it } from "vitest";
import { DisconnectBudget,Replay } from "./reconnect";

it.each([0,1])("charges seat %i from its last signal across multiple pauses",side=>{
  const b=new DisconnectBudget();
  b.signal(side,400);
  b.signal(1-side,500);
  for(let i=1000;i<=8000;i+=500)b.signal(1-side,i);
  expect(b.paused).toBe(true);
  b.signal(side,8400);
  expect(b.paused).toBe(false);
  expect(b.remaining(side,8400)).toBe(12000);
  expect(b.remaining(1-side,8400)).toBe(20000);
  for(let i=8500;i<=20000;i+=500)b.signal(1-side,i);
  b.check(20399);
  expect(b.result).toBeUndefined();
  b.signal(side,20400);
  expect(b.result).toBe(side);
});
it("accepts the last millisecond and keeps individual budgets",()=>{
  const b=new DisconnectBudget();
  for(let i=500;i<20000;i+=500)b.signal(1,i);
  b.signal(0,19999);
  expect(b.remaining(0,19999)).toBe(1);
  expect(b.result).toBeUndefined();
  expect(b.paused).toBe(false);
});
it("cancels when the other player is also missing or unconfirmed",()=>{
  for(const other of [0,18500]){
    const b=new DisconnectBudget();
    b.seats[1].last=other;
    b.check(20000);
    expect(b.result).toBe("cancel");
  }
});
it("replays exactly the missing tail and refuses invalid offsets",()=>{
  const r=new Replay();
  for(let i=0;i<100;i++)r.add(["tick",i]);
  expect(r.after(3)).toBeNull();
  expect(r.after(4)).toHaveLength(96);
  expect(r.after(100)).toEqual([]);
  expect(r.after(101)).toBeNull();
  expect(r.after(98)?.map(p=>JSON.parse(p)[2])).toEqual([["tick",98],["tick",99]]);
});
