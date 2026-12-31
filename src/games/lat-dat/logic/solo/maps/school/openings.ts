import { pantry } from "./annexes";
import { wingBack, canteen, doorX, facade, gate, guardhouse, main, roomsOf, stairs, wings } from "./plan";
import { panel, type Panel } from "./panels";
import { casements } from "./shutters";
import { restrooms, sides, stalls, washDoor, washFloor } from "./washrooms";
import type { Fitting } from "./fittings";

export function cupboardBody(p: Fitting) {
  const { w, d, h } = p;
  return [
    { x: 0, y: h / 2, z: -d / 2 + 0.028, w, h, d: 0.056 },
    ...sides.map((side) => ({ x: side * (w / 2 - 0.032), y: h / 2, z: 0, w: 0.064, h, d })),
    { x: 0, y: 0.035, z: 0, w, h: 0.07, d },
    { x: 0, y: h - 0.043, z: 0, w, h: 0.086, d },
    { x: 0, y: h - 0.173, z: 0, w, h: 0.036, d: d - 0.025 },
  ];
}

function cabinetDoors(props: Fitting[]) {
  const items: Panel[] = [];
  for (const p of props) {
    if (p.kind === "cupboard") {
      const doors = panel(
        p,
        0,
        p.d / 2 + 0.016,
        p.y + 0.067,
        p.w - 0.054,
        p.h - 0.15,
        "cupboard",
        "tủ gỗ",
        "double",
        false,
      );
      doors.cabinet = p;
      items.push(doors);
      continue;
    }
    if (p.kind === "model") {
      const cover = panel(p, 0, p.d / 2 + 0.012, p.y + 0.9, p.w - 0.075, 0.6, "display", "tủ mô hình", "slide", false);
      cover.frameless = true;
      items.push(cover);
      continue;
    }
    if (!["trophies", "drums", "chemicals", "specimens"].includes(p.kind)) continue;
    const bays = p.w > 3 ? 2 : 1;
    const span = (p.w - 0.09) / bays;
    for (let i = 0; i < bays; i++) {
      const x = (i - (bays - 1) / 2) * span;
      items.push(panel(p, x, p.d / 2 + 0.023, p.y + 0.42, span, p.h - 0.57, "display", "tủ kính", "slide", false));
      for (const sign of sides) {
        const drawer = panel(
          p,
          x + (sign * span) / 4,
          p.d / 2 + 0.019,
          p.y + 0.046,
          span / 2 - 0.018,
          0.282,
          "drawer",
          "ngăn kéo",
          "pull",
          false,
        );
        drawer.travel = p.d * 0.62;
        items.push(drawer);
      }
    }
  }
  return items;
}

export function schoolOpenings(props: Fitting[]) {
  const items: Panel[] = casements();
  for (const r of wings.flatMap(roomsOf)) {
    const entry = panel(r, doorX(r), facade, r.y + 0.012, 1.46, 2.45, "door", "cửa phòng", "double", true);
    entry.wing = r.wing;
    items.push(entry);
  }
  items.push(
    panel(
      main,
      stairs.exit,
      wingBack(main.id),
      main.base + 0.008,
      1.62,
      stairs.landing - stairs.slab - 0.069,
      "rear",
      "cửa sau",
      "double",
      true,
    ),
  );
  for (const wc of restrooms)
    for (const side of sides) {
      items.push(panel(washDoor(wc, side), 0, 0, washFloor + 0.022, 1.19, 2.27, "washroom", "cửa WC", "left", true));
    }
  for (const stall of stalls)
    items.push(panel(stall, -0.075, 0.855, washFloor + 0.06, 1.035, 1.89, "stall", "cửa buồng", "left", true));
  const guard = panel(
    guardhouse,
    0,
    guardhouse.depth / 2,
    guardhouse.base + 0.012,
    1.64,
    2.44,
    "door",
    "cửa bảo vệ",
    "double",
    true,
  );
  guard.wing = "guard";
  items.push(guard);
  const storage = panel(
    canteen,
    pantry.door,
    pantry.z,
    canteen.base + 0.01,
    pantry.gap - 0.08,
    2.22,
    "pantry",
    "cửa kho",
    "right",
    true,
    2,
  );
  storage.inward = true;
  items.push(storage);
  items.push(panel(gate, 0, 0, 0.025, 7.1, 2.65, "gate", "cổng lớn", "double", false));
  items.push(panel(gate, gate.path + 0.025, 0.26, 0.025, 1.89, 2.36, "gate", "cổng học sinh", "right", true));
  return items.concat(cabinetDoors(props));
}
