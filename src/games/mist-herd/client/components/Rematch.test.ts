import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { rules } from "../../logic/rules";
import { Rematch } from "./Rematch";

vi.mock("@phosphor-icons/react", () => ({
  Trophy: () => null,
  ShieldSlash: () => null,
  Crown: () => null,
  CaretDown: () => null,
  CaretUp: () => null,
}));

it("reports the team result even from free camera and explains all endings", () => {
  const s = rules.create({
    matchId: "result",
    players: ["0", "1", "2"].map((id, seat) => ({ id, seat, name: id })),
    random: () => 0,
    settings: { soloDeer: false },
  });
  const render = (id: string) =>
    renderToStaticMarkup(
      createElement(Rematch, {
        view: rules.getPlayerView(s, id),
        local: false,
      }),
    );
  expect(render("0")).toBe("");
  s.actors[1].alive = false;
  s.winner = "herd";
  expect(render("1")).toContain("Bạn thắng!");
  expect(render("0")).toContain("Bạn thua!");
  expect(render("0")).toContain("hạ hết thợ săn");
  s.winner = "hunter";
  s.night = true;
  expect(render("0")).toContain("Bạn thắng!");
  expect(render("1")).toContain("Bạn thua!");
  expect(render("1")).toContain("sống sót qua đêm");
  s.night = false;
  s.actors[2].alive = false;
  expect(render("0")).toContain("tìm ra hết hươu giả");
  expect(render("0")).toContain("0/3");
  s.actors[1].food = 0;
  expect(render("1")).toContain("Bạn đã bị đói chết");
  expect(render("0")).toContain("tìm ra hết hươu giả");
  s.actors[2].food = 0;
  expect(render("0")).toContain("Hươu giả đã bị đói chết");
  expect(render("0")).toContain("Bảng điểm phòng · Ván 1");
  expect(render("0")).toContain("MVP");
});
