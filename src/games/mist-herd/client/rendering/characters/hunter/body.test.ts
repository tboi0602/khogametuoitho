import { it, expect } from "vitest";
import { hunter } from "./body";
import { rules } from "../../../../logic/rules";

it("moves opposite arms and legs through a run and settles without snapping", () => {
  const players = ["a", "b"].map((id, seat) => ({ id, name: id, seat }));
  const state = rules.create({
    matchId: "run",
    players,
    random: () => 0,
    settings: { soloDeer: false },
  });
  state.hide = 0;
  const view = rules.getPlayerView(state, "b");
  const model = hunter();
  const angle = (name: string) => model.root.getObjectByName(name)!.rotation.x;
  const actor = view.actors[0];
  actor.moving = actor.running = true;
  const frames = Array.from({ length: 90 }, (_, i) => {
    model.animate(view, i / 60, 1 / 60);
    return ["hip", "shoulder", "knee", "elbow"].map(
      (name) => angle(name + "1") - angle(name + "-1"),
    );
  });
  for (const [hip, shoulder] of frames)
    expect(hip * shoulder).toBeLessThanOrEqual(0);
  for (let i = 0; i < 4; i++)
    expect(Math.max(...frames.map((f) => Math.abs(f[i])))).toBeGreaterThan(
      0.18,
    );
  actor.moving = actor.running = false;
  for (let i = 90; i < 150; i++) model.animate(view, i / 60, 1 / 60);
  expect(Math.abs(angle("hip1") - angle("hip-1"))).toBeLessThan(0.001);
});
