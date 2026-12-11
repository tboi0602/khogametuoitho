import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PlayerView } from "../../logic/protocol";
import { normalizeSettings } from "../../logic/settings";
import styles from "../table.module.css";
import { TableSeats } from "./TableSeats";

const players: PlayerView["match"]["players"] = ["An", "Bình", "Chi", "Dũng"].map((name, index) => ({
  id: name, name, count: 13 - index, passed: false, place: null, chop: 0, connected: true,
}));

function render(seats: typeof players, you: string) {
  const view: PlayerView = {
    you, settings: normalizeSettings(null), error: "",
    match: { number: 1, revision: 0, turn: "An", remainingMs: 20000, required: null, players: seats, hand: [], table: null, result: null },
  };
  return renderToStaticMarkup(createElement(TableSeats, { view }));
}

describe("ghế quanh bàn Tiến Lên", () => {
  it.each([
    [2, ["bottom", "top"]],
    [3, ["bottom", "left", "right"]],
    [4, ["bottom", "left", "top", "right"]],
  ] as const)("đặt người xem ở dưới với %i người chơi", (count, expected) => {
    const html = render(players.slice(0, count), "Bình");
    expect([...html.matchAll(/data-position="(.*?)"/g)].map((match) => match[1])).toEqual(expected);
    const names = [...html.matchAll(/title="(.*?)"/g)].map((match) => match[1]);
    expect(names).toEqual(["Bình", ...players.slice(2, count).map(({ name }) => name), "An"]);
  });

  it("vẽ đúng số lá úp cho đối thủ, bỏ xấp bài khi người đó đã hết lá", () => {
    const html = render([
      players[0],
      { ...players[1], count: 3, passed: true },
      { ...players[2], count: 0, place: 1 },
    ], "An");
    expect(html.split(`class="${styles.cardBack}"`)).toHaveLength(4);
    expect(html).toContain("3 lá");
    expect(html).toContain("Bỏ lượt");
    expect(html).not.toContain("0 lá");
    expect(html).toContain('data-winner="true"');
    expect(html).toContain("Về nhất");
    expect(html).not.toContain("13 lá");
  });
});
