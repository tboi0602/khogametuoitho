import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { soloConfig, type ArenaId } from "../../logic/mode";
import { ArenaPicker } from "./ArenaPicker";

vi.mock("@phosphor-icons/react", () => ({
  ArrowClockwise: () => null,
  BoxingGlove: () => null,
  CaretDown: () => null,
  Check: () => null,
  Heart: () => null,
  Timer: () => null,
  Train: () => null,
  Trophy: () => null,
}));

function render(map: ArenaId, readOnly = false) {
  return renderToStaticMarkup(createElement(ArenaPicker, {
    online: true,
    schema: { fields: [], normalize: soloConfig },
    value: { map, target: 7, maxHp: 500 },
    readOnly,
    onChange: vi.fn(),
  }));
}

it("selects the survival arena from room settings and keeps train rules out of the map list", () => {
  const html = render("sky-archipelago");
  expect(html.match(/role="tab"/g)).toHaveLength(2);
  expect(html).toMatch(/aria-selected="true"[^>]*>\s*Đấu sinh tồn/);
  expect(html.match(/\.webp/g)).toHaveLength(3);
  expect(html).toMatch(/aria-pressed="true"[^>]*><span[^>]+sky-archipelago\.webp/);
  expect(html).toContain("7 ván");
  expect(html).toContain("500 HP");
  expect(html).not.toContain("coal-express.webp");
});

it("shows only the train without survival settings to a guest joining a coal race", () => {
  const html = render("coal-express", true);
  expect(html).toMatch(/aria-selected="true"[^>]*>\s*Đua nạp than/);
  expect(html.match(/\.webp/g)).toHaveLength(1);
  expect(html).toContain("coal-express.webp");
  expect(html).not.toContain(" HP");
  expect(html).not.toContain("Số ván cần thắng");
  expect(html).not.toMatch(/<button(?![^>]*disabled)/);
});
