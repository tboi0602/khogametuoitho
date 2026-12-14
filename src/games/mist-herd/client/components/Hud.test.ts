import { duration } from "../../logic/transformation";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { rules } from "../../logic/rules";
import { Hud } from "./Hud";

vi.mock("@phosphor-icons/react", () => ({
  Compass: () => null,
  Leaf: () => null,
  MoonStars: () => null,
  SunHorizon: () => null,
  ArrowUp: () => null,
  Footprints: () => null,
  Eye: () => null,
}));
it("shows the claw reticle only in active play, including recovery", () => {
  const s = rules.create({
    matchId: "hud",
    players: ["0", "1"].map((id, seat) => ({ id, seat, name: id })),
    random: () => 0,
    settings: { soloDeer: false },
  });
  const render = () =>
    renderToStaticMarkup(
      createElement(Hud, {
        zoom: 2,
        v: rules.getPlayerView(s, "1"),
        keys: new Set<string>(),
      }),
    );
  expect(render()).not.toContain("data-cooling");
  s.hide = 0;
  s.time = 0.01;
  rules.step(s, 1 / 60, 0);
  expect(render()).toContain("Trăng máu");
  expect(render()).not.toContain("data-cooling");
  for (let i = 0; i < Math.round(duration * 60); i++) rules.step(s, 1 / 60, 0);
  expect(render()).toContain('data-cooling="false"');
  s.actors[1].cool = 0.7;
  expect(render()).toContain('data-strike="true"');
  expect(render()).toContain('data-cooling="true"');
  s.winner = "herd";
  expect(render()).not.toContain("data-cooling");
  s.winner = null;
  s.actors[1].alive = false;
  expect(render()).not.toContain("data-cooling");
});

it("shows the selected binocular magnification", () => {
  const s = rules.create({
    matchId: "zoom",
    players: ["0", "1"].map((id, seat) => ({ id, seat, name: id })),
    random: () => 0,
    settings: { soloDeer: false },
  });
  s.hide = 0;
  s.actors[0].input.aim = true;
  const v = rules.getPlayerView(s, "0");
  for (const zoom of [2, 5, 8]) {
    const html = renderToStaticMarkup(
      createElement(Hud, { v, zoom, keys: new Set<string>() }),
    );
    expect(html).toContain(zoom + "×");
  }
});
