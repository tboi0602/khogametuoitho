import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { GameMenu } from "./GameMenu";
import { rules } from "../../logic/rules";

// Avoid loading the entire icon catalog in the Node test runner.
vi.mock("@phosphor-icons/react", () => ({
  List: () => null,
  X: () => null,
  SpeakerHigh: () => null,
  SpeakerSlash: () => null,
  SignOut: () => null,
  ArrowClockwise: () => null,
}));

it("keeps one menu button and reveals only the actions available this round", () => {
  const state = rules.create({
    matchId: "menu",
    players: ["0", "1"].map((id, seat) => ({ id, name: id, seat })),
    random: () => 0,
    settings: { soloDeer: false },
  });
  const view = rules.getPlayerView(state, "1");
  const render = (open: boolean) =>
    renderToStaticMarkup(
      createElement(GameMenu, {
        levels: { music: 42, effects: 87, others: true },
        changeLevels: vi.fn(),
        view,
        open,
        muted: false,
        toggle: vi.fn(),
        mute: vi.fn(),
        exit: vi.fn(),
        vote: vi.fn(),
      }),
    );
  expect(render(false).match(/<button/g)).toHaveLength(1);
  expect(render(true)).toContain("Rời trận");
  expect(render(true)).toContain("Nhạc · 42%");
  expect(render(true)).toContain("Hiệu ứng · 87%");
  expect(render(true)).toContain("Bước chân xung quanh");
  expect(render(true)).toContain("Chất lượng đồ họa");
  expect(render(true).match(/<option/g)).toHaveLength(4);
  expect(render(true)).toContain("Xì hơi");
  expect(render(true)).not.toContain("Chơi lại");
  view.winner = "herd";
  expect(render(true)).toContain("Chơi lại");
  expect(render(false)).not.toContain("Chơi lại");
});
