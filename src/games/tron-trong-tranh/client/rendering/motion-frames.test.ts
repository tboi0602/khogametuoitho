import { expect, it } from "vitest";
import { rules } from "../../logic/rules";
import { interpolateView, guestFrames } from "./motion-frames";
import { cameraBoom } from "./camera-boom";

function snapshot() {
  const state = rules.create({
    players: [{ id: "a", seat: 0, name: "a" }],
    settings: { hide: 90, seek: 120, round: 0 },
    matchId: "test",
    random: () => 0,
  });
  rules.step(state, 10, 0);
  rules.step(state, 3.4, 0);
  return rules.getPlayerView(state, "a");
}
it("never interpolates positions from the previous match",()=>{
  const before=snapshot(),after={...snapshot(),matchId:"new"};
  expect(interpolateView(before,after,0.1)).toBe(after);
});
it("interpolates a sprint in the shortest turn direction without moving the authority", () => {
  const a = snapshot(),
    b = snapshot();
  Object.assign(a.dolls[0], { x: 0, turn: 3.9 });
  Object.assign(b.dolls[0], { x: 0.2325, y: 0.15, turn: 0.1 });
  const frame = interpolateView(a, b, 0.5);
  expect(frame.dolls[0].x).toBeCloseTo(0.11625);
  expect(frame.dolls[0].y).toBeCloseTo(0.075);
  expect(frame.dolls[0].turn).toBeCloseTo(4);
  expect(b.dolls[0].x).toBe(0.2325);
  expect(b.dolls[0].y).toBe(0.15);
});
it("spreads each guest hunter update across frames and resets on phase changes", () => {
  const a = snapshot(),
    b = snapshot(),
    frames = guestFrames();
  a.phase = b.phase = "seek";
  b.eye.x = 0.2325;
  b.time -= 0.05;
  frames.push(a, 0);
  frames.push(b, 50);
  for (let i = 0; i <= 5; i++)
    expect(frames.read(50 + 10 * i)?.eye.x).toBeCloseTo(0.0465 * i);
  const c = snapshot();
  frames.push(c, 110);
  expect(frames.read(110)?.phase).toBe("hide");
  expect(frames.read(110)?.eye.x).toBe(0);
});
it("shortens the camera arm on impact, eases it out and resets on a perspective switch", () => {
  const reach = cameraBoom();
  expect(reach("third", 3, 0)).toBe(3);
  expect(reach("third", 0.4, 16)).toBe(0.4);
  const next = reach("third", 3, 32);
  expect(next).toBeGreaterThan(0.4);
  expect(next).toBeLessThan(1);
  expect(reach("first", 0, 48)).toBe(0);
  expect(reach("third", 3, 64)).toBe(3);
});
