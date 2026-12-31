import { describe, it, expect } from "vitest";
import { casements } from "./shutters";
import { pickPanel, advancePanel, blockedByPanel } from "./panels";
import { point, roomViews } from "./plan";

describe("school casements", () => {
  for (const label of ["Cửa sổ trắng", "Cửa sổ xanh"]) {
    it("opens and closes the intended pair at " + label, () => {
      const p = roomViews.find((s) => s.label === label)!;
      const items = casements();
      const dir = { x: Math.sin(p.yaw), y: 0, z: -Math.cos(p.yaw) };
      const eye = { x: p.x, y: p.y + 1.55, z: p.z };
      const s = pickPanel(items, eye, dir)!;
      expect(s.wing).toBe(label.endsWith("xanh") ? "main" : "left");
      expect(s.fraction).toBe(0);
      s.open = true;
      for (let i = 0; i < 15; i++) advancePanel(s, 0.04, p);
      expect(s.fraction).toBe(1);
      const leaf = point(s, 0.945, 0.6);
      expect(blockedByPanel(items, leaf.x, leaf.z, p.y, 0.23)).toBe(true);
      expect(pickPanel(items, eye, dir)).toBe(s);
      s.open = false;
      for (let i = 0; i < 15; i++) advancePanel(s, 0.04, p);
      expect(s.fraction).toBe(0);
      expect(blockedByPanel(items, leaf.x, leaf.z, p.y, 0.23)).toBe(false);
      expect(pickPanel(items, { ...eye, y: eye.y + 3.84 }, dir)).not.toBe(s);
    });
  }
  it("does not sweep through someone outside", () => {
    const s = casements()[0],
      p = { ...point(s, 0.82, 0.572), y: s.y - 1.82 };
    s.open = true;
    for (let i = 0; i < 26; i++) advancePanel(s, 0.04, p);
    expect(s.open).toBe(false);
    expect(s.fraction).toBe(0);
  });
});
