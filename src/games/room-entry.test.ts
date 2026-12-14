import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { RoomEntry } from "../components/ReleaseControls";
import { testPolicy } from "../core/release/policy";
import { usePolicy } from "../core/release/client";
import { games } from "./catalog";
import { gameDetails } from "./details";

vi.mock("../core/release/client", () => ({ usePolicy: vi.fn(), policyStatus: () => null }));

for (const game of games.filter(g => g.status === "available" && g.online !== false)) {
  it(game.id + " exposes the shared room entry before room creation", () => {
    const Detail = gameDetails[game.id];
    if (!Detail) throw new Error("Missing game detail");
    vi.mocked(usePolicy).mockReturnValue(testPolicy);
    const html = renderToStaticMarkup(createElement(Detail, { roomEntry: createElement(RoomEntry, { id: game.id }) }));
    expect(html.match(/id="room-id"/g)).toHaveLength(1);
    expect(html.indexOf('id="room-id"')).toBeLessThan(html.indexOf("mode=create"));
    vi.mocked(usePolicy).mockReturnValue({});
    const locked = renderToStaticMarkup(createElement(Detail, { roomEntry: createElement(RoomEntry, { id: game.id }) }));
    expect(locked).toMatch(/id="room-id"[^>]*disabled/);
    expect(locked).not.toContain("mode=create");
    expect(locked).toContain("Đang hoàn thiện");
  });
}
