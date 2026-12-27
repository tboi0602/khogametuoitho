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
  Palette: () => null,
  ShieldCheck: () => null,
  Timer: () => null,
  Train: () => null,
  Tree: () => null,
  Trophy: () => null,
  Users: () => null,
}));

function render(map: ArenaId, readOnly = false, extra: Record<string, unknown> = {}) {
  return renderToStaticMarkup(createElement(ArenaPicker, {
    online: true,
    schema: { fields: [], normalize: soloConfig },
    value: { map, target: 7, maxHp: 500, policeCount: 2, paintings: 5, heistDuration: 300, museumSize: "large", ...extra },
    readOnly,
    onChange: vi.fn(),
  }));
}

it("selects the survival arena from room settings and keeps train rules out of the map list", () => {
  const html = render("sky-archipelago");
  expect(html.match(/role="tab"/g)).toHaveLength(4);
  expect(html).toMatch(/aria-selected="true"[^>]*>\s*Đấu sinh tồn/);
  expect(html.match(/\.webp/g)).toHaveLength(3);
  expect(html).toMatch(/aria-pressed="true"[^>]*><span[^>]+sky-archipelago\.webp/);
  expect(html).toContain("7 ván");
  expect(html).toContain("500 HP");
  expect(html).not.toContain("coal-express.webp");
  expect(html).not.toContain("mango-orchard.webp");
});

it("keeps the orchard in its own SOLO tab with no combat settings", () => {
  const html = render("mango-orchard", true);
  expect(html).toMatch(/aria-selected="true"[^>]*>\s*Trộm Xoài/);
  expect(html).toContain("mango-orchard.webp");
  expect(html).toContain("Bốc thăm");
  expect(html).not.toContain("<select");
  expect(html.match(/aria-haspopup="listbox"/g)).toHaveLength(6);
  expect(html).not.toMatch(/<button(?![^>]*disabled)/);
  expect(html).toContain("Cần bạn cứu");
  expect(html).toContain("Mục tiêu chung");
  expect(html).not.toMatch(/ HP|Số ván cần thắng|coal-express.webp/);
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

it("keeps the museum heist in its own SOLO tab with size, heist duration, police count, painting goal, similarity threshold, NPC count and custom Khác inputs", () => {
  const html = render("museum-heist", false);
  expect(html).toMatch(/aria-selected="true"[^>]*>\s*Trộm Tranh/);
  expect(html).toContain("museum-heist.webp");
  expect(html).toContain("Cỡ bản đồ");
  expect(html).toContain("Thời gian chơi");
  expect(html).toContain("Số Cảnh sát");
  expect(html).toContain("Số tranh cần tráo");
  expect(html).toContain("Độ giống tranh tối thiểu");
  expect(html).toContain("Số NPC");
  expect(html).toMatch(/aria-pressed="true"[^>]*>Lớn/);
  expect(html).toMatch(/aria-pressed="true"[^>]*>5 phút/);
  expect(html).toMatch(/aria-pressed="true"[^>]*>2<\/button>/);
  expect(html).toMatch(/aria-pressed="true"[^>]*>5<\/button>/);
  expect(html).toMatch(/aria-pressed="true"[^>]*>30%/);
  expect(html).toMatch(/aria-pressed="true"[^>]*>20<\/button>/);
  expect(html.match(/>Khác<\/button>/g)).toHaveLength(5);
  expect(html).not.toContain("<select");
  expect(html).not.toMatch(/ HP|Số ván cần thắng|coal-express\.webp/);

  // Non-preset custom values activate Khác with inline numeric inputs and respect readOnly
  const customHtml = render("museum-heist", true, { heistDuration: 180, policeCount: 5, paintings: 7, minSimilarity: 45, npcCount: 24 });
  expect(customHtml.match(/aria-pressed="true"[^>]*>Khác<\/button>/g)).toHaveLength(5);
  expect(customHtml).toContain('value="180"');
  expect(customHtml).toContain('value="5"');
  expect(customHtml).toContain('value="7"');
  expect(customHtml).toContain('value="45"');
  expect(customHtml).toContain('value="24"');
  expect(customHtml).toContain("3 phút");
  expect(customHtml).not.toMatch(/<button(?![^>]*disabled)/);
  expect(customHtml).not.toMatch(/<input(?![^>]*disabled)/);
});
