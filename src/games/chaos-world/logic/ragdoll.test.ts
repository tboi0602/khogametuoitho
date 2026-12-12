import { expect, it } from "vitest";
import { fighterFootOffset } from "./arena";
import { getArena } from "./arenas";
import { makeBody, rig, stepBody } from "./ragdoll";
import { rules } from "./rules";
import { defaults } from "./settings";

const { platforms } = getArena("construction");

function fighterAt(x: number, y: number, grounded: boolean) {
  const world = rules.create({
    matchId: "platform-contact",
    players: [{ id: "player", name: "Player", seat: 0 }],
    settings: defaults,
    random: () => 0,
  });
  const fighter = world.fighters[0];
  return Object.assign(fighter, { x, y, grounded, points: makeBody(x, y) });
}

it("lets joints return to the body after passing under a platform", () => {
  const platform = platforms[2];
  const x = platform.x + 55;
  const fighter = fighterAt(x, platform.y + 75, false);
  const trappedHead = fighter.points[rig.head];
  const trappedHand = fighter.points[rig.hand];
  for (const point of [trappedHead, trappedHand]) {
    Object.assign(point, { y: platform.y - 15, py: platform.y - 17 });
  }
  for (let frame = 0; frame < 25; frame++) stepBody(fighter, platforms);
  expect(trappedHead.y).toBeGreaterThan(platform.y + platform.h);
  expect(trappedHand.y).toBeGreaterThan(platform.y + platform.h);
});

it("releases a foot overlapping the edge and keeps planted feet above their actual floor", () => {
  const ledge = platforms[2];
  const floor = platforms[0];
  const fighter = fighterAt(ledge.x - 15, floor.y - fighterFootOffset, true);
  const foot = fighter.points[rig.foot];
  Object.assign(foot, { x: ledge.x + 2, px: ledge.x + 2, y: ledge.y - 5, py: ledge.y - 5 });
  for (let frame = 0; frame < 25; frame++) stepBody(fighter, platforms);
  expect(foot.y).toBeGreaterThan(ledge.y + ledge.h);
  expect(foot.y).toBeLessThanOrEqual(floor.y - 5);
  expect(fighter.points[rig.rearFoot].y).toBeLessThanOrEqual(floor.y - 5);
});
