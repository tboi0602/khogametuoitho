import type { Panel } from "../../../../logic/solo/maps/school/panels";

export const bluePaint = "#235177";
export const whitePaint = "#fff9eb";
export type PanelBox = (
  paint: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  roll?: number,
) => void;

export function framePaint(s: Panel) {
  return s.wing === "guard" ? "#245759" : s.wing === "main" ? bluePaint : whitePaint;
}
export function windowLeaf(box: PanelBox, s: Panel, w: number, side: number) {
  const paint = framePaint(s),
    h = s.height,
    solid = s.wing === "left";
  for (const sign of [-1, 1]) {
    box(paint, sign * (w / 2 - 0.034), h / 2, 0, 0.068, h, 0.062);
    box(paint, 0, h / 2 + sign * (h / 2 - 0.04), 0, w - 0.136, 0.08, 0.062);
  }
  box(paint, 0, h * 0.27, 0, w - 0.136, 0.052, 0.062);
  box(solid ? "#eee8da" : "glass", 0, h / 2, 0, w - 0.12, h - 0.12, solid ? 0.038 : 0.014);
  box("#bb9558", -side * (w / 2 - 0.039), h / 2 - 0.119, 0, 0.04, 0.163, 0.132);
}
