import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { games } from "./catalog";
import { gameDetails } from "./details";

for (const game of games.filter(g => g.status === "available" && g.online !== false)) {
  it(game.id + " exposes the shared room entry before room creation", () => {
    const Detail = gameDetails[game.id];
    if (!Detail) throw new Error("Missing game detail");
    const html = renderToStaticMarkup(createElement(Detail, { roomEntry: createElement("input", { id: "room-id" }) }));
    expect(html.match(/id="room-id"/g)).toHaveLength(1);
    expect(html.indexOf('id="room-id"')).toBeLessThan(html.indexOf("mode=create"));
  });
}
