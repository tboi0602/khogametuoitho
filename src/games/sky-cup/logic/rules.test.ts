import { strike, launch } from "./shots";
import { floor, ledge, line, width } from "./pitch";
import { expect, it } from "vitest";
import { rules, type Match } from "./rules";
import { defaults, normalize } from "./settings";

function match() {
  const s = rules.create({
    players: ["a", "b"].map((id, seat) => ({ id, name: id, seat })),
    matchId: "cup",
    settings: defaults,
    random: Math.random,
  });
  s.delay = 0;
  return s;
}
function run(s: Match, n = 1) {
  for (let i = 0; i < n; i++) rules.step(s, 1 / 60, (i * 1000) / 60);
}

it.each([199, 480, 761])("pops a pinched ball clear of both players at x=%i", (x) => {
  const s = match();
  Object.assign(s.ball, { x, y: 452 });
  Object.assign(s.players[0], { x: x - 52, keys: 2, vx: 350 });
  Object.assign(s.players[1], { x: x + 52, keys: 1, vx: -350 });
  run(s);
  expect(s.ball.vy).toBeLessThan(-800);
  expect(s.sounds.at(-1)).toBe("bounce");
  run(s, 18);
  expect(s.ball.y).toBeLessThan(330);
  expect(Math.abs(s.ball.vx)).toBeGreaterThan(100);
  run(s, 35);
  expect(Math.abs(s.ball.x - x)).toBeGreaterThan(90);
  expect(s.goal).toBe(-1);
});

it("keeps a loose ball bouncing and frees it when pinched", () => {
  const s = match();
  s.ball.y = 452;
  run(s, 10);
  expect(s.ball.vy).toBeLessThan(0);
  s.players[0].x = 428;
  s.players[1].x = 532;
  run(s, 24);
  expect(s.ball.y).toBeLessThan(330);
  expect(s.ball.vx).toBeLessThan(0);
});

it("validates room limits and rejects foreign controls", () => {
  expect(normalize({ target: -1, recharge: 300, duration: 46 })).toEqual({
    target: 1,
    recharge: 30,
    duration: 45,
  });
  expect(rules.apply(match(), "third", 3, 0)).toBe(false);
  for (const k of [-1, 32, 1.5, "5", {}]) expect(rules.parseAction(k)).toBeNull();
});
it("preserves quick guest taps and consumes power only on a hit", () => {
  const s = match();
  rules.apply(s, "b", 16, 0);
  rules.apply(s, "b", 0, 1);
  run(s, 22);
  expect(s.players[1].cooldown).toBe(0);
  Object.assign(s.ball, { x: 665, y: 445 });
  rules.apply(s, "b", 16, 300);
  rules.apply(s, "b", 0, 301);
  run(s);
  expect(s.focus).toBeGreaterThan(0);
  const time = s.time;
  run(s, 29);
  expect(s.time).toBe(time);
  expect(s.ball.vx).toBeLessThan(-900);
  expect(s.players[1].cooldown).toBe(10);
  run(s, 20);
  Object.assign(s.ball, { x: 665, y: 445 });
  rules.apply(s, "b", 16, 700);
  run(s);
  expect(s.focus).toBe(0);
  expect(s.players[1].cooldown).toBeGreaterThan(0);
});
it("scores once and resets for kickoff with the clock held", () => {
  const s = match();
  Object.assign(s.ball, { x: 901, y: 280, vx: 900 });
  run(s, 90);
  expect(s.players[0].score).toBe(1);
  expect(s.time).toBeCloseTo(90 - 1 / 60);
  run(s, 20);
  expect(s.ball.x).toBe(480);
  expect(s.goal).toBe(-1);
});
it("resolves a tie by golden goal and locks the result", () => {
  const s = match();
  s.time = 0.01;
  run(s);
  expect(rules.getResult(s)).toBeNull();
  Object.assign(s.ball, { x: 50, y: 270 });
  run(s, 140);
  expect(rules.getResult(s)?.standings[1]).toMatchObject({ rank: 1, score: 1 });
});
it("finishes on lead at time or target before time", () => {
  const s = match();
  s.players[0].score = 1;
  s.time = 0.01;
  run(s);
  expect(s.winner).toBe(0);
  expect(s.sounds).toEqual(["victory"]);
  const t = match();
  t.players[1].score = 4;
  Object.assign(t.ball, { x: 50, y: 270 });
  run(t);
  expect(t.winner).toBe(1);
  expect(t.sounds.slice(-2)).toEqual(["goal", "victory"]);
});
it("returns a slow ball from the net roof and deflects a header", () => {
  const s = match();
  Object.assign(s.ball, { x: 25, y: 178 });
  run(s, 90);
  expect(s.ball.x).toBeGreaterThan(75);
  expect(s.goal).toBe(-1);
  Object.assign(s.ball, { x: 235, y: 338, vy: 300 });
  rules.apply(s, "a", 4, 0);
  run(s);
  expect(s.ball.vy).toBeLessThan(0);
});

it("rebounds below the elevated goal without scoring", () => {
  const s = match();
  Object.assign(s.ball, { x: 810, y: 447, vx: 840 });
  run(s, 4);
  expect(s.goal).toBe(-1);
  expect(s.ball.vx).toBeLessThan(0);
});
it.each([0, 1, 2])("aims element %i at both elevated nets from open play", (skill) => {
  for (const i of [0, 1]) {
    const s = match(),
      p = s.players[i];
    p.skill = skill;
    p.x = 480;
    s.players[1 - i].x = i ? 780 : 180;
    Object.assign(s.ball, { x: 480 + p.side * 60, y: 420 });
    rules.apply(s, p.id, 16, 0);
    run(s, 90);
    expect(s.goal).toBe(i);
    expect(p.skill).toBe((skill + 1) % 3);
  }
});
it("varies lift with hold time, and inherits run-up momentum", () => {
  function shot(frames: number, runUp = false) {
    const s = match();
    rules.apply(s, "a", 8, 0);
    run(s, frames);
    Object.assign(s.ball, { x: 310, y: 451, vx: 0, vy: 0 });
    if (runUp) s.players[0].vx = 300;
    rules.apply(s, "a", runUp ? 2 : 0, 1);
    run(s, 6);
    expect(s.players[0].hit).toBe(true);
    return s.ball;
  }
  const drive = shot(2),
    curve = shot(18),
    lob = shot(29);
  expect(shot(2, true).vx).toBeGreaterThan(drive.vx);
  expect(lob.vy).toBeLessThan(curve.vy);
  expect(curve.vy).toBeLessThan(drive.vy);
  expect(curve.spin).toBeGreaterThan(0);
});

it("keeps bouncing after a minute without any input", () => {
  const s = match();
  run(s, 3600);
  let hits = 0,
    peak = floor;
  for (let i = 0; i < 180; i++) {
    const falling = s.ball.vy > 0;
    run(s);
    peak = Math.min(peak, s.ball.y);
    if (falling && s.ball.vy < 0) hits++;
  }
  expect(hits).toBeGreaterThan(3);
  expect(peak).toBeLessThan(floor - 60);
});
it.each([0, 1])("lets player %i jump onto the plinth, defend inside the net and walk out", (i) => {
  const s = match(),
    p = s.players[i],
    toward = i ? 2 : 1;
  rules.apply(s, p.id, toward, 0);
  run(s, 35);
  expect(p.y).toBe(floor);
  rules.apply(s, p.id, toward | 4, 0);
  run(s, 50);
  expect(p.y).toBe(ledge);
  expect(Math.min(p.x, width - p.x)).toBeLessThan(line);
  rules.apply(s, p.id, 0, 0);
  Object.assign(s.ball, { x: p.x + p.side * 65, y: ledge - 81, vx: -p.side * 800, vy: 0 });
  run(s, 3);
  expect(s.goal).toBe(-1);
  expect(s.ball.vx * p.side).toBeGreaterThan(0);
  rules.apply(s, p.id, i ? 1 : 2, 0);
  run(s, 52);
  expect(p.y).toBe(floor);
});
it.each([true, false])("leaves low and high contact errors in the trajectory (special %s)", (special) => {
  function shoot(y: number, height: number) {
    const s = match(),
      p = s.players[0];
    s.players[1].x = 170;
    Object.assign(p, { x: 420, y, force: 0.48 });
    Object.assign(s.ball, { x: 480, y: y - height });
    if (special) launch(p, s.ball, width - line, 10);
    else strike(p, s.ball);
    let peak = floor;
    for (let i = 0; i < 70; i++) {
      run(s);
      peak = Math.min(peak, s.ball.y);
      if (s.goal >= 0 || s.ball.vx < 0) break;
    }
    return { goal: s.goal, peak };
  }
  expect(shoot(floor, 50).goal).toBe(0);
  expect(shoot(floor, 18).goal).toBe(-1);
  const high = shoot(330, 50);
  expect(high.goal).toBe(-1);
  expect(high.peak).toBeLessThan(202);
});

it.each([0, 1])("reaches a high bounce in front of player %i with one audible strike", (i) => {
  const s = match();
  const p = s.players[i];
  Object.assign(s.ball, { x: p.x + p.side * 134, y: floor - 100, vy: -90 });
  rules.apply(s, p.id, 8, 0);
  rules.apply(s, p.id, 0, 1);
  run(s, 8);
  expect(s.ball.vx * p.side).toBeGreaterThan(600);
  expect(s.sounds.filter((sound) => sound === "kick")).toHaveLength(1);
});

it("keeps an early shot live until the ball bounces into reach", () => {
  const s = match();
  Object.assign(s.ball, { x: 425, y: floor - 24, vy: 240, vx: -200 });
  rules.apply(s, "a", 8, 0);
  rules.apply(s, "a", 0, 1);
  run(s, 10);
  expect(s.sounds).toEqual(["bounce"]);
  run(s, 7);
  expect(s.sounds).toEqual(["bounce", "kick"]);
});

it.each([-90, 160])("misses a ball outside the swing at offset %i", (offset) => {
  const s = match();
  Object.assign(s.ball, { x: s.players[0].x + offset, y: floor - 66 });
  rules.apply(s, "a", 8, 0);
  rules.apply(s, "a", 0, 1);
  run(s, 22);
  expect(s.sounds).not.toContain("kick");
});
