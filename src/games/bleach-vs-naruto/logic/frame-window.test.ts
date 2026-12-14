import { expect, it } from "vitest";
import { ENGINE_WINDOW, STREAM_WINDOW, FrameWindow } from "./frame-window";
import { FightClock } from "./server-clock";

it("delivers only what fits in the engine, in order, and drops pending callbacks on reset",()=>{
  const window = new FrameWindow();
  const seen:number[] = [];
  const push = (i:number)=>window.push(i,()=>seen.push(i));
  expect(push(1)).toBe(false);
  for(let i=0;i<STREAM_WINDOW;i++) expect(push(i)).toBe(true);
  expect(push(STREAM_WINDOW)).toBe(false);
  expect(seen).toHaveLength(ENGINE_WINDOW);
  window.consumed(ENGINE_WINDOW + 1);
  expect(seen).toHaveLength(ENGINE_WINDOW);
  window.consumed(3);
  window.consumed(2);
  window.consumed(200);
  expect(seen).toEqual(Array.from({length:15},(_,i)=>i));
  window.reset();
  expect(push(0)).toBe(true);
  expect(seen.slice(15)).toEqual([0]);
});

it("wraps both counters at 65536",()=>{
  const window = new FrameWindow();
  let n=0;
  for(let i=0;i<65538;i++){
    window.consumed(i&65535);
    if(!window.push(i&65535,()=>n++)) throw Error(String(i));
  }
  expect(n).toBe(65538);
});

it.each([0,1])("limits a live but delayed seat %i, and resumes without skipping",side=>{
  const clock=new FightClock();
  for(let i=0;i<STREAM_WINDOW;i++){
    expect(clock.input(side,0,0,i*33,true)).toBe(true);
    expect(clock.input(1-side,i,0,i*33,true)).toBe(true);
    expect(clock.tick(i*33)?.frame).toBe(i);
  }
  expect(clock.tick(730)).toBeNull();
  expect(clock.input(side,1,1,735,true)).toBe(true);
  expect(clock.tick(735)?.frame).toBe(STREAM_WINDOW);
});

it.each([true,false])("keeps the old limit for silent or legacy peers (buffered %s)",buffered=>{
  const clock=new FightClock();
  for(let i=0;i<ENGINE_WINDOW;i++){
    if(!i || !buffered) clock.input(0,0,0,i*33,buffered);
    clock.input(1,i,0,i*33,true);
    expect(clock.tick(i*33)?.frame).toBe(i);
  }
  expect(clock.tick(400)).toBeNull();
});

it("limits render backlog on steady links and allows extra room for jitter without delaying delivery",()=>{
  const clock = new FightClock();
  for(const side of [0,1]) {
    clock.seats[side].sample(90);
    clock.input(side,0,0,0,true);
  }
  expect(clock.seats[0].lead()).toBe(15);
  expect(clock.tick(0)?.frame).toBe(0);
  clock.seats[0].sample(320);
  expect(clock.seats[0].lead()).toBeGreaterThan(15);
  expect(clock.seats[0].lead()).toBeLessThanOrEqual(STREAM_WINDOW);
  expect(clock.seats[1].lead()).toBe(15);
  for(let i=0;i<32;i++) clock.seats[0].sample(90);
  expect(clock.seats[0].lead()).toBe(15);
});
