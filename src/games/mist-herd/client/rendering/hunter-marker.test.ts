import { it, expect } from "vitest";
import { PerspectiveCamera } from "three";
import { rules } from "../../logic/rules";
import { showHunter, hunterMarker } from "./hunter-marker";
import { demonView } from "./characters/demon/claws";

it("only shows the hunter to living normal deer, including when outside the camera", () => {
  const s = rules.create({
    players: ["a", "b"].map((id, seat) => ({ id, seat, name: id })),
    matchId: "roles",
    settings: { soloDeer: false },
    random: () => 0,
  });
  const deer = () => rules.getPlayerView(s, "b");
  expect(showHunter(rules.getPlayerView(s, "a"))).toBe(false);
  const camera = new PerspectiveCamera(65, 16 / 9, 0.04, 95);
  camera.position.set(0, 2.24, 0);
  camera.updateMatrixWorld();
  const label = { hidden: true, style: { transform: "", setProperty() {} } };
  const paint = hunterMarker(label as unknown as HTMLElement);
  paint(camera, deer(), 1280, 720);
  expect(label.hidden).toBe(false);
  expect(label.style.transform).not.toContain("NaN");
  s.hide = 0;
  s.actors[0].z = -12;
  paint(camera, deer(), 1280, 720);
  // The marker rises with the hunter on the central deck.
  expect(parseFloat(label.style.transform.split(",")[1])).toBeLessThan(360);
  s.actors[0].z = -16;
  paint(camera, deer(), 1280, 720);
  expect(label.style.transform).toContain("640px,360px");
  s.actors[1].alive = false;
  expect(showHunter(deer())).toBe(false);
  s.actors[1].alive = true;
  s.time = 0.01;
  rules.step(s, 1 / 60, 0);
  const v = deer(),
    me = v.actors[v.me];
  expect(me.spirit).toBe(true);
  paint(camera, v, 1280, 720);
  expect(label.hidden).toBe(true);
  demonView(camera, me, 0.72, -0.12, 0, 0);
  expect(camera.position.toArray()).toEqual([me.x, 2.35, me.z]);
  expect(camera.rotation.y).toBe(-0.72);
  expect(camera.rotation.x).toBe(-0.12);
});
