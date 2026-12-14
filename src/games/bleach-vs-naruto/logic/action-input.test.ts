import { expect, it } from "vitest";
import { ActionInput } from "./action-input";
import { FightClock } from "./server-clock";

it("sends an edge before the next poll, preserving direction and sequence", () => {
  const input = new ActionInput();
  expect(input.press("KeyJ",0)).toBeUndefined();
  input.sample(1, 0xfc40, 5);
  expect(input.press("KeyJ",6)).toEqual([1,0xfc60]);
  expect(input.press("KeyJ",7)).toBeUndefined();
  expect(input.press("KeyU",8)).toEqual([1,0xfc64]);
  expect(input.press("KeyP",9)).toBeUndefined();
  expect(input.press("KeyO",56)).toBeUndefined();
  input.reset();
  expect(input.press("KeyI",57)).toBeUndefined();
});

it.each([0,1])("accepts a short action once even when the next poll is a release for seat %i",side=>{
  const input = new ActionInput();
  const clock = new FightClock();
  for (const i of [0,1]) clock.input(i,0,0,0);
  clock.tick(0);
  input.sample(1,0,1);
  const [frame,keys]=input.press("KeyO",10)!;
  expect(clock.input(side,frame,keys,10)).toBe(true);
  clock.input(side,1,0,25);
  const field = side ? "two" : "one";
  expect(clock.tick(33)?.[field]).toBe(1);
  expect(clock.tick(66)?.[field]).toBe(0);
});

it("ignores a stale release between the immediate press and the normal sample",()=>{
  const input = new ActionInput();
  input.sample(1,0,0);
  input.press("KeyJ",10);
  expect(input.sample(2,1024,12)).toBe(1056);
  expect(input.sample(3,2080,45)).toBe(2080);
  expect(input.sample(4,0,50)).toBe(0);
  input.press("KeyJ",55);
  expect(input.sample(5,0,123)).toBe(0);
});

it("combines a direction and attack, leaving opposing directions to the movie",()=>{
  const input = new ActionInput();
  input.sample(8,0,100);
  expect(input.press("KeyD",104)).toEqual([8,64]);
  expect(input.press("KeyA",105)).toBeUndefined();
  expect(input.press("KeyJ",106)).toEqual([8,96]);
  expect(input.sample(9,96,120)).toBe(96);
  expect(input.sample(10,0,150)).toBe(0);
  expect(input.press("KeyK",151)).toEqual([10,16]);
  expect(input.press("KeyL",152)).toEqual([10,24]);
});
