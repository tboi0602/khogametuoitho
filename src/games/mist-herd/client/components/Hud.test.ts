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
  Skull: () => null,
  CaretUp: () => null,
  CaretDown: () => null,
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

  // Binoculars UI must also display during hiding/waiting phase and after winning
  s.hide = 8;
  const vHide = rules.getPlayerView(s, "0");
  expect(
    renderToStaticMarkup(createElement(Hud, { v: vHide, zoom: 5, keys: new Set<string>() })),
  ).toContain("5×");

  s.hide = 0;
  s.winner = "hunter";
  const vWin = rules.getPlayerView(s, "0");
  expect(
    renderToStaticMarkup(createElement(Hud, { v: vWin, zoom: 8, keys: new Set<string>() })),
  ).toContain("8×");
});

it("renders multiplayer left roster with live connected and dead status", () => {
  const s = rules.create({
    matchId: "roster",
    players: [
      { id: "p1", seat: 0, name: "An" },
      { id: "p2", seat: 1, name: "Bình" },
      { id: "p3", seat: 2, name: "Chi" },
    ],
    random: () => 0,
    settings: { soloDeer: false },
  });
  const html = renderToStaticMarkup(
    createElement(Hud, {
      zoom: 2,
      v: rules.getPlayerView(s, "p1"),
      keys: new Set<string>(),
      connectedIds: ["p1", "p2"],
    }),
  );
  expect(html).toContain("An (Bạn)");
  expect(html).toContain("Bình");
  expect(html).toContain("2/3");
  expect(html).toContain("Đã rời");
  const deadDeer = s.actors.find((a) => a.owner === "p2")!;
  deadDeer.alive = false;
  const htmlDead = renderToStaticMarkup(
    createElement(Hud, {
      zoom: 2,
      v: rules.getPlayerView(s, "p1"),
      keys: new Set<string>(),
      connectedIds: ["p1", "p2", "p3"],
    }),
  );
  expect(htmlDead).toContain("Đã chết");

  // Roster must remain visible even after a winner is declared.
  s.winner = "hunter";
  const htmlWin = renderToStaticMarkup(
    createElement(Hud, {
      zoom: 2,
      v: rules.getPlayerView(s, "p1"),
      keys: new Set<string>(),
      connectedIds: ["p1", "p2", "p3"],
    }),
  );
  expect(htmlWin).toContain("An (Bạn)");
  expect(htmlWin).toContain("Đã chết");
});
