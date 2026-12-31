import type { Panel } from "../../../../logic/solo/maps/school/panels";
import { framePaint, windowLeaf, type PanelBox } from "./windows";

const brass = "#d7ab64",
  wood = "#754025";
function bars(box: PanelBox, w: number, h: number, side: number) {
  const blue = "#126799",
    n = Math.round(w / 0.222);
  const rail = 0.97;
  for (let i = 1; i < n; i++) {
    const x = w * (i / n - 0.5);
    box(blue, x, h / 2 + 0.03, 0, 0.032, h - 0.213, 0.04);
    box("#2076a7", x, h - 0.066, 0, 0.022, 0.137, 0.024);
  }
  for (const sign of [-1, 1]) box(blue, sign * (w / 2 - 0.032), h / 2, 0, 0.064, h - 0.075, 0.068);
  for (const y of [0.13, rail - 0.044, rail + 0.044, h - 0.24]) box(blue, 0, y, 0, w, 0.057, 0.075);
  for (const level of [0.56, (rail + h - 0.24) / 2]) {
    const rx = 0.168,
      ry = level < rail ? 0.288 : 0.399;
    const x = side * (w / 2 - 0.58);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        box(
          blue,
          x + (a * rx) / 2,
          level + (b * ry) / 2,
          0,
          0.029,
          Math.hypot(rx, ry),
          0.056,
          a * b * Math.atan2(rx, ry),
        );
        box(blue, x + a * (rx + 0.08), level + (b * (ry + 0.067)) / 2, 0, 0.028, ry + 0.068, 0.049);
        if (a === 1) box(blue, x, level + b * (ry + 0.063), 0, 2 * (rx + 0.08), 0.028, 0.052);
      }
  }
  box("#abb8b6", -side * (w / 2 - 0.121), 1.078, 0, 0.035, 0.272, 0.18);
  if (w > 2) {
    box("#385460", -side * (w / 2 - 0.14), 0.078, 0, 0.103, 0.155, 0.046);
    box("#354448", -side * (w / 2 - 0.14), 0.033, 0, 0.075, 0.089, 0.106);
  }
}

function drawer(box: PanelBox, w: number, h: number, travel: number) {
  box("timber", 0, h / 2, 0, w, h, 0.038);
  box("#995b36", 0, h / 2, 0.021, w - 0.07, h - 0.064, 0.013);
  box(brass, 0, h / 2, 0.068, 0.156, 0.024, 0.026);
  const depth = travel + 0.11;
  box("#bb8450", 0, 0.028, -depth / 2, w - 0.064, 0.026, depth);
  for (const sign of [-1, 1]) {
    box(wood, sign * (w / 2 - 0.045), 0.113, -depth / 2, 0.025, 0.186, depth);
    box(brass, sign * 0.062, h / 2, 0.046, 0.021, 0.021, 0.054);
  }
  box(wood, 0, 0.114, -depth, w - 0.09, 0.194, 0.022);
}

export function doorLeaf(box: PanelBox, s: Panel, w: number, side: number) {
  const h = s.height,
    grip = -side * (w / 2 - 0.092);
  switch (s.style) {
    case "window":
      return windowLeaf(box, s, w, side);
    case "gate":
      return bars(box, w, h, side);
    case "drawer":
      return drawer(box, w, h, s.travel);
    case "door": {
      const paint = framePaint(s);
      box(paint, 0, 0.525, 0, w, 1.05, 0.077);
      box(
        s.wing === "main" ? "#1d4363" : s.wing === "guard" ? "#184745" : "#e8e1d3",
        0,
        0.523,
        0,
        w - 0.116,
        0.84,
        0.086,
      );
      box(paint, 0, 0.523, 0, w - 0.191, 0.748, 0.097);
      for (const a of [-1, 1]) box(paint, a * (w / 2 - 0.034), (h + 1.05) / 2, 0, 0.068, h - 1.05, 0.081);
      for (const y of [1.052, 1.873, h - 0.033]) box(paint, 0, y, 0, w - 0.136, 0.066, 0.078);
      if (s.wing === "left") {
        for (const y of [1.278, 1.48, 1.68, 2.14]) box(paint, 0, y, 0, w - 0.132, 0.022, 0.037);
        box(paint, 0, 1.755, 0, 0.024, 1.35, 0.033);
      }
      box("glass", 0, (h + 1.05) / 2, 0, w - 0.132, h - 1.09, 0.016);
      break;
    }
    case "display": {
      if (s.frameless) {
        box("glass", 0, h / 2, 0, w - 0.004, h - 0.006, 0.009);
        box(brass, 0, 0.012, 0, w, 0.024, 0.02);
        box(brass, grip, 0.068, 0.018, 0.107, 0.023, 0.031);
        return;
      }
      box("glass", 0, h / 2, 0, w - 0.043, h - 0.043, 0.012);
      for (const end of [-1, 1]) {
        box(wood, end * (w / 2 - 0.015), h / 2, 0, 0.03, h, 0.036);
        box(wood, 0, h / 2 + end * (h / 2 - 0.016), 0, w - 0.06, 0.032, 0.035);
      }
      box(brass, -side * (w / 2 - 0.04), h / 2, 0.022, 0.04, 0.146, 0.026);
      return;
    }
    case "cupboard": {
      // Cut three narrow vents at eye level so someone inside can peek out.
      const ventY = 1.55,
        gap = 0.026,
        pitch = 0.051;
      const bottom = ventY - pitch - gap / 2,
        top = ventY + pitch + gap / 2;
      box("timber", 0, bottom / 2, 0, w, bottom, 0.048);
      box("timber", 0, (h + top) / 2, 0, w, h - top, 0.048);
      for (const sign of [-1, 1]) {
        box("timber", sign * w * 0.38, ventY, 0, w * 0.24, top - bottom, 0.048);
        box("#4c301f", 0, ventY + (sign * pitch) / 2, 0, w * 0.52, pitch - gap, 0.043);
        box("#955c39", 0, bottom / 2, sign * 0.025, w - 0.111, bottom - 0.16, 0.016);
        box("timber", 0, bottom / 2, sign * 0.037, w - 0.162, bottom - 0.214, 0.014);
        box(brass, grip, 0.97, sign * 0.079, 0.027, 0.233, 0.034);
        for (const y of [0.88, 1.06]) box(brass, grip, y, sign * 0.051, 0.027, 0.024, 0.06);
      }
      return;
    }
    default: {
      const paint = s.style === "rear" ? "#235177" : s.style === "pantry" ? "timber" : "#246463";
      box(paint, 0, h / 2, 0, w, h, 0.058);
      if (s.style === "pantry") {
        for (let i = 1; i < 9; i++) box(wood, w * (i / 9 - 0.5), h / 2, 0, 0.009, h, 0.066);
        for (const y of [0.17, h - 0.17]) box(wood, 0, y, 0, w, 0.086, 0.077);
      } else {
        box(s.style === "rear" ? "#1d4363" : "#39817b", 0, h / 2, 0, w - 0.13, h - 0.198, 0.068);
        if (s.style === "washroom")
          for (let i = 0; i < 5; i++) box("#205553", 0, 0.193 + i * 0.055, 0, w - 0.32, 0.033, 0.079);
      }
    }
  }
  const metal = s.style === "stall" || s.style === "washroom" ? "#bfc9c6" : brass;
  const y = s.style === "stall" ? 0.953 : 1.026;
  box(metal, grip, y, 0, 0.05, 0.056, 0.176);
  for (const sign of [-1, 1]) {
    box(metal, grip, y, sign * 0.048, 0.07, 0.158, 0.026);
    box(metal, grip + side * 0.043, y, sign * 0.092, 0.131, 0.034, 0.041);
  }
}
