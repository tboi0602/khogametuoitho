import { expect, it } from "vitest";
import { pointerMovement } from "./pointer-movement";

it("uses an analog dead zone and preserves aim when pointing near the body", () => {
  const point = (x: number) => pointerMovement({ x, y: 10 }, 0, 0, 1, false);
  expect(point(15).move).toBe(0);
  expect(point(70).move).toBeGreaterThan(0);
  expect(point(70).move).toBeLessThan(point(135).move);
  expect(point(-200).move).toBe(-1);
  expect(point(15).aimX).toBeGreaterThan(0);
  expect(pointerMovement(null, 0, 0, -1, true)).toEqual({ move: 0, aimX: -1, aimY: 0, jump: false, brace: false });
});

it("requires a distinct upward motion to jump again and stops propulsion when bracing", () => {
  expect(pointerMovement({ x: 30, y: -90 }, 0, 0, 1, false).jump).toBe(true);
  expect(pointerMovement({ x: 30, y: -49 }, 0, 0, 1, true).jump).toBe(true);
  expect(pointerMovement({ x: 30, y: -49 }, 0, 0, 1, false).jump).toBe(false);
  const brace = pointerMovement({ x: 60, y: 95 }, 0, 0, 1, false);
  expect(brace.brace).toBe(true);
  expect(brace.move).toBe(0);
});
