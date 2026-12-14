import { it, expect } from "vitest";
import { rules } from "../../logic/rules";
import { movePlayer } from "../../logic/movement";
import { footsteps } from "./footsteps";
import { interpolateView } from "../rendering/motion-frames";

function track() {
  const s = rules.create({
    matchId: "test",
    players: [{ id: "p", name: "p", seat: 0 }],
    random: () => 0,
    settings: { round: 0, hide: 60, seek: 60 },
  });
  rules.step(s, 10, 0);
  rules.step(s, 3.4, 0);
  const p = s.dolls[0],
    list: string[] = [];
  const sound = footsteps("p", (key) => list.push(key));
  let before = rules.getPlayerView(s, "p");
  sound(before);
  function travel(
    n: number,
    dx: number,
    dz: number,
    run = false,
    jump = false,
  ) {
    for (let i = 0; i < n; i++) {
      movePlayer(
        p,
        { dx, dz, run, jump, crouch: false, ttl: 1 },
        s.dolls,
        s.eye,
        1 / 60,
      );
      const after = rules.getPlayerView(s, "p");
      sound(interpolateView(before, after, 0.5));
      sound(after);
      before = after;
    }
  }
  return { p, list, travel };
}
it("uses the rendered leg extensions for both walking and sprinting", () => {
  const walk = track(),
    sprint = track();
  walk.travel(60, 1, 0);
  sprint.travel(60, 1, 0, true);
  expect(walk.list).toEqual(["step-1", "step-2", "step-1", "step-2"]);
  expect(sprint.list.length).toBeGreaterThan(walk.list.length);
  expect(sprint.list.length).toBe(Math.floor(sprint.p.steps + 0.5));
});
it("stays silent against a wall, in mid-air and when climbing", () => {
  const { p, list, travel } = track();
  travel(40, 0, -1);
  list.length = 0;
  travel(30, 0, -1, true);
  expect(list).toEqual([]);
  travel(25, 0, -1, false, true);
  expect(p.climbing).toBe(true);
  travel(10, 1, 0, false, true);
  expect(list).toEqual([]);
  const air = track();
  air.travel(24, 1, 0, true, true);
  expect(air.p.y).toBeGreaterThan(0);
  expect(air.list).toEqual([]);
});
