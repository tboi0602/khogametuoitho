import { expect, it } from "vitest";
import { FightClock } from "./server-clock";

it("gates the first frame on both seats and caps either stalled peer equally", () => {
  for (const side of [0,1]) {
    const room = new FightClock();
    room.input(side,0,12,0);
    expect(room.tick(0)).toBeNull();
    room.input(1-side,0,28,0);
    for (let i=0;i<12;i++) {
      expect(room.tick(i)?.[side ? "two" : "one"]).toBe(12);
      room.input(side,i+1,12,i);
    }
    expect(room.tick(5)).toBeNull();
    expect(room.input(1-side,13,0,5)).toBe(false);
    expect(room.input(1-side,1,0,5)).toBe(true);
    expect(room.tick(6)?.frame).toBe(12);
  }
});

it("preserves releases, combines chords and acknowledges repeated input samples", () => {
  const room = new FightClock();
  for (const value of [64,65,0,65,1089]) room.input(0,0,value,0);
  room.input(1,0,1024,0);
  expect([0,1,2].map(t => { const {frame,one,two} = room.tick(t)!; return [frame,one,two]; })).toEqual([[0,65,1024],[1,0,1024],[2,1089,1024]]);
});

it("balances estimated one-way delays regardless of who created the room", () => {
  for (const fast of [0,1]) {
    const room = new FightClock();
    room.seats[fast].sample(20);
    room.seats[1-fast].sample(100);
    room.input(1-fast,0,1,0);
    room.input(fast,0,2,5);
    expect(room.tick(5)?.[fast ? "two" : "one"]).toBe(2);
    room.input(fast,1,12,10);
    expect(room.tick(20)?.[fast ? "two" : "one"]).toBe(2);
    room.input(1-fast,1,12,50);
    expect(room.compensation(fast)).toBe(16);
    expect(room.compensation(1-fast)).toBe(0);
    expect(room.tick(50)).toMatchObject({frame:2,one:12,two:12});
  }
});

it("handles wraparound and a fresh round", () => {
  const room = new FightClock();
  for (const seat of room.seats) seat.ack = 65535;
  room.next = 65535;
  expect(room.tick(0)?.frame).toBe(65535);
  expect(room.input(0,0,1,1)).toBe(true);
  expect(room.input(0,65535,1,1)).toBe(false);
  room.reset();
  expect(room.tick(1)).toBeNull();
  expect(room.input(0,65535,1,1)).toBe(false);
});

it("keeps the original deadline when a second key joins a chord", () => {
  const room = new FightClock();
  room.seats[0].sample(40);
  room.seats[1].sample(100);
  room.input(0,0,0,0);
  room.input(1,0,0,0);
  room.tick(0);
  room.input(0,1,64,10);
  room.input(0,1,96,23);
  expect(room.tick(33)?.one).toBe(96);
});

it.each([0,1])("borrows at most 22 ms on a new press from seat %i and respects both deadlines",side=>{
  const clock=new FightClock();
  for(const i of [0,1]) clock.input(i,0,0,0);
  clock.tick(0);
  expect(clock.wakeAt(33,0)).toBe(33);
  clock.input(side,1,32,6);
  expect(clock.wakeAt(33,0)).toBe(11);
  expect(clock.wakeAt(33,10)).toBe(21);
  clock.seats[side].sample(100);
  clock.seats[1-side].sample(60);
  clock.input(1-side,1,4,12);
  expect(clock.wakeAt(33,0)).toBe(28);
  const pair=clock.tick(28)!;
  expect([pair.one,pair.two].sort()).toEqual([32,4]);
  clock.input(side,2,32,30);
  expect(clock.wakeAt(66,28)).toBe(66);
  clock.input(side,2,0,35);
  expect(clock.wakeAt(66,28)).toBe(66);
});

it("does not add a compensation timer for nearly equal seats",()=>{
  const clock=new FightClock();
  clock.seats[0].sample(91);
  clock.seats[1].sample(97);
  expect(clock.compensation(0)).toBe(0);
  expect(clock.compensation(1)).toBe(0);
});
