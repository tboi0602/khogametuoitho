import { expect, it } from "vitest";
import { FightClock } from "./server-clock";

it("gates the first frame on both seats and caps either stalled peer equally", () => {
  for (const side of [0,1]) {
    const room = new FightClock();
    room.input(side,0,12,0);
    expect(room.tick(0)).toBeNull();
    room.input(1-side,0,28,0);
    for (let i=0;i<4;i++) {
      expect(room.tick(i)?.[side+1]).toBe(12);
      room.input(side,i+1,12,i);
    }
    expect(room.tick(5)).toBeNull();
    expect(room.input(1-side,5,0,5)).toBe(false);
    expect(room.input(1-side,1,0,5)).toBe(true);
    expect(room.tick(6)?.[0]).toBe(4);
  }
});

it("preserves releases, combines chords and acknowledges repeated input samples", () => {
  const room = new FightClock();
  for (const value of [64,65,0,65,1089]) room.input(0,0,value,0);
  room.input(1,0,1024,0);
  expect([0,1,2].map(t => room.tick(t))).toEqual([[0,65,1024],[1,0,1024],[2,1089,1024]]);
});

it("balances estimated one-way delays regardless of who created the room", () => {
  for (const fast of [0,1]) {
    const room = new FightClock();
    room.seats[fast].sample(20);
    room.seats[1-fast].sample(100);
    room.input(1-fast,0,1,0);
    room.input(fast,0,2,5);
    expect(room.tick(5)?.[1+fast]).toBe(2);
    room.input(fast,1,12,10);
    expect(room.tick(40)?.[1+fast]).toBe(2);
    room.input(1-fast,1,12,50);
    expect(room.compensation(fast)).toBe(40);
    expect(room.compensation(1-fast)).toBe(0);
    expect(room.tick(50)).toEqual([2,12,12]);
  }
});

it("handles wraparound, divergent checkpoints and a fresh round", () => {
  const room = new FightClock();
  for (const seat of room.seats) seat.ack = 65535;
  room.next = 65535;
  expect(room.tick(0)?.[0]).toBe(65535);
  expect(room.input(0,0,1,1)).toBe(true);
  expect(room.input(0,65535,1,1)).toBe(false);
  expect(room.compare(1,0,5)).toBeUndefined();
  expect(room.compare(1,0,6)).toBeUndefined();
  expect(room.compare(0,0,6)).toBe(false);
  room.reset();
  expect(room.tick(1)).toBeNull();
  expect(room.input(0,65535,1,1)).toBe(false);
});
