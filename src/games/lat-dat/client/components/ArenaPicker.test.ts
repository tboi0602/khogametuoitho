import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { soloConfig, type MapId } from "../../logic/mode";
import { ArenaPicker } from "./ArenaPicker";

vi.mock("@phosphor-icons/react", () => ({
  ArrowClockwise: () => null,
  Bomb: () => null,
  BoxingGlove: () => null,
  CaretDown: () => null,
  Check: () => null,
  Heart: () => null,
  MagnifyingGlass: () => null,
  Palette: () => null,
  ShieldCheck: () => null,
  Timer: () => null,
  Train: () => null,
  Tree: () => null,
  Trophy: () => null,
  Users: () => null,
}));

function render(map: MapId, readOnly = false, extra: Record<string, unknown> = {}) {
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
  expect(html.match(/role="tab"/g)).toHaveLength(6);
  expect(html).toMatch(/aria-selected="true"[^>]*>\s*Đấu sinh tồn/);
  expect(html.match(/\.webp/g)).toHaveLength(3);
  expect(html.match(/aria-haspopup="listbox"/g)).toHaveLength(2);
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
  expect(html).not.toMatch(/ HP|Số ván cần thắng|coal-express.webp/);
});

it("shows only the train without survival settings to a guest joining a coal race", () => {
  const html = render("coal-express", true);
  expect(html).toMatch(/aria-selected="true"[^>]*>\s*Đua nạp than/);
  expect(html.match(/\.webp/g)).toHaveLength(1);
  expect(html).toContain("coal-express.webp");
  expect(html.match(/aria-haspopup="listbox"/g)).toHaveLength(2);
  expect(html).toContain("Thời gian hồi sinh · 10 giây");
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
  expect(html).toContain("Số món cần giao");
  expect(html).toContain("Độ giống tranh tối thiểu");
  expect(html).toContain("Tăng tốc chạy cảnh sát · +15%");
  expect(html).toContain("Số NPC");
  expect(html).toContain("Cỡ bản đồ · Lớn (7–10 người)");
  expect(html).toContain("Thời gian chơi · 5 phút");
  expect(html).toContain("Độ giống tranh tối thiểu · 30%");
  expect(html).toContain("Số NPC · 20 NPC");
  expect(html.match(/aria-haspopup="listbox"/g)).toHaveLength(7);
  expect(html).not.toContain("<select");
  expect(html).not.toMatch(/ HP|Số ván cần thắng|coal-express\.webp/);

  const customHtml = render("museum-heist", true, { heistDuration: 180, policeSpeedBonus: 23, policeCount: 5, paintings: 7, minSimilarity: 45, npcCount: 24 });
  for (const text of ["5 người", "7 món", "+23%", "3 phút", "45%", "24 NPC"])
    expect(customHtml).toContain(text);
  expect(customHtml).not.toMatch(/<button(?![^>]*disabled)/);
  expect(customHtml).not.toMatch(/<input(?![^>]*disabled)/);
});

it("keeps bomb-tag in its own SOLO tab with size, duration, bomb count and rounds settings", () => {
  const html = render("bomb-tag", false, { bomb: { duration: 0, count: 2, size: "large" } });
  expect(html).toMatch(/aria-selected="true"[^>]*>\s*Truyền Bom/);
  expect(html).toContain("bomb-tag.webp");
  expect(html).toContain("Độ rộng mỏ");
  expect(html).toContain("Thời gian bom");
  expect(html).toContain("Số bom");
  expect(html).toContain("Lớn (7–10 người)");
  expect(html).toContain("Ẩn giờ (10–22 giây)");
  expect(html).toContain("2 bom");
  expect(html).toContain("+30%");
  expect(html).toContain("Choáng khi bị ném trúng");
  expect(html).toContain("1,5 giây");
  expect(html.match(/aria-haspopup="listbox"/g)).toHaveLength(6);
  expect(html).not.toContain("<select");
});

it("displays custom values in read-only lobbies with no native selects", () => {
  const bomb = render("bomb-tag", true, {target:16, bomb:{count:5, duration:26, speedBonus:38, stunSeconds:2.7}});
  const train = render("coal-express", true, {train:{duration:212, revive:7}});
  for (const label of ["16 ván", "5 bom", "26 giây", "+38%", "2,7 giây"]) expect(bomb).toContain(label);
  expect(train).toContain("3 phút 32 giây");
  expect(train).toContain("7 giây");
  expect(train+bomb).not.toMatch(/<select|<button(?![^>]*disabled)/);
});

it("shows the school with read-only multiplayer timers and no combat rules", () => {
  const html = render("old-school", true);
  expect(html).toMatch(/aria-selected="true"[^>]*>\s*Trốn Tìm/);
  expect(html).toContain("THCS Nguyễn Thái Bình");
  expect(html).toContain("old-school.jpg");
  expect(html).toContain("Thời gian đi trốn");
  expect(html).toContain("Thời gian đi tìm");
  expect(html).toContain("Tốc độ người bắt");
  expect(html).toContain("Nhanh hơn 15%");
  expect(html).not.toMatch(/<button(?![^>]*disabled)| HP|Số ván cần thắng|Số bạn cần tìm/);
});
