import type { Piece } from "../../../../logic/solo/maps/arena";
import type { Shapes } from "../../solid-shapes";
import { SCENERY as c } from "../palette";

const CONCRETE = "#cfd5d8";
const CONCRETE_TRIM = "#aeb8be";
const STEEL_RED = "#b4483a";
const STEEL_TEAL = "#3d8594";
const STEEL_DARK = "#4b6475";
const PLANK_LIGHT = "#c9965b";
const PLANK_DARK = "#9e7041";
const BRICK_RED = "#c75d42";
const EDGE_YELLOW = "#e2b24d";

export function worksite(s: Shapes, { kind, at: [x, y, z], size: [w, h, d] }: Piece) {
  if (kind === "cargo") {
    const paint = x > 0 ? "#c57a5a" : "#4d7c8f";
    s.box(paint, w, h, d, x, y, z);
    for (const side of [-1, 1]) {
      s.box(STEEL_DARK, w + 0.06, h + 0.02, 0.16, x, y, z + (side * d) / 2);
      if (h > 1) s.box(CONCRETE_TRIM, w + 0.08, 0.16, d, x, y + side * (h / 2 - 0.12), z);
    }
    return;
  }

  if (kind === "timber") {
    // Style low timber cover loads as stacked wooden crates / brick pallets with steel straps.
    const isBrickStack = h < 1.8 && w > 2.4;
    s.box(isBrickStack ? BRICK_RED : PLANK_LIGHT, w, h, d, x, y, z);
    s.box(PLANK_DARK, w + 0.08, 0.14, d + 0.08, x, y - h / 2 + 0.07, z);
    for (const side of [-1, 1]) {
      s.box(STEEL_DARK, 0.16, h + 0.03, d + 0.04, x + side * w * 0.31, y, z);
      s.box(PLANK_DARK, w + 0.02, 0.055, d + 0.03, x, y + side * h * 0.21, z);
    }
    return;
  }

  if (kind === "step") {
    s.box(PLANK_LIGHT, w, h, d, x, y, z);
    s.box(PLANK_DARK, w + 0.02, 0.06, d + 0.02, x, y + h / 2 - 0.03, z);
    return;
  }

  if (kind === "girder") {
    if (h > w && h > d) {
      // Vertical steel structural column supporting raised decks.
      s.box(STEEL_DARK, w, h, d, x, y, z);
      return;
    }
    // Horizontal span between floating concrete slabs: wooden plank bridge over a red/teal I-beam!
    const alongZ = d > w;
    const beamColor = Math.abs(x) > Math.abs(z) ? STEEL_TEAL : STEEL_RED;
    s.box(beamColor, w * 0.92, h * 0.55, d * 0.92, x, y - h * 0.24, z);
    const planks = Math.min(18, Math.max(6, Math.round((alongZ ? d : w) / 0.72)));
    for (let i = 0; i < planks; i++) {
      const t = (i + 0.5) / planks - 0.5;
      const color = i % 3 === 0 ? PLANK_DARK : PLANK_LIGHT;
      if (alongZ) s.box(color, w, h * 0.48, d / planks - 0.04, x, y + h * 0.24, z + t * d);
      else s.box(color, w / planks - 0.04, h * 0.48, d, x + t * w, y + h * 0.24, z);
    }
    // Timber side rail posts & rope rail along the plank bridge.
    for (const side of [-1, 1]) {
      if (alongZ) {
        s.box(c.rope, 0.08, 0.08, d, x + side * (w / 2 - 0.14), y + 0.72, z);
        for (const end of [-0.42, 0, 0.42]) s.box(PLANK_DARK, 0.12, 0.85, 0.12, x + side * (w / 2 - 0.14), y + 0.36, z + end * d);
      } else {
        s.box(c.rope, w, 0.08, 0.08, x, y + 0.72, z + side * (d / 2 - 0.14));
        for (const end of [-0.42, 0, 0.42]) s.box(PLANK_DARK, 0.12, 0.85, 0.12, x + end * w, y + 0.36, z + side * (d / 2 - 0.14));
      }
    }
    return;
  }

  // Main beveled floating concrete work deck.
  s.box(CONCRETE, w, h, d, x, y, z);
  const top = y + h / 2;
  for (const side of [-1, 1]) {
    s.box(CONCRETE_TRIM, w + 0.08, 0.28, 0.24, x, top - 0.18, z + (side * d) / 2);
    s.box(CONCRETE_TRIM, 0.24, 0.28, d + 0.08, x + (side * w) / 2, top - 0.18, z);
    for (const end of [-1, 1]) {
      const sx = x + side * (w / 2 - 0.38),
        sz = z + end * (d / 2 - 0.38);
      s.box(EDGE_YELLOW, 2.4, 0.04, 0.36, sx - side * 1.02, top + 0.01, sz);
      s.box(EDGE_YELLOW, 0.36, 0.04, 2.04, sx, top + 0.01, sz - end * 1.19);
    }
  }
}
