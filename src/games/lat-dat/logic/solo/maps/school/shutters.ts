import { backWall, facade, guardhouse, roomsOf, windows, wings } from "./plan";
import { lookout } from "./annexes";
import { panel, type Panel } from "./panels";

export function casements() {
  const items: Panel[] = [];
  for (const r of wings.flatMap(roomsOf))
    for (const front of [true, false])
      for (const x of windows(r, front)) {
        const z = front ? facade + 0.105 : backWall(r) - 0.105;
        const pane = panel(r, x, z, r.y + 1.01, 1.89, 1.62, "window", "cửa sổ", "double", false, front ? 0 : 2);
        pane.wing = r.wing;
        items.push(pane);
      }
  const { w, z, h, bottom } = lookout;
  const side = panel(
    guardhouse,
    -guardhouse.width / 2 - 0.103,
    z,
    guardhouse.base + bottom + 0.035,
    w - 0.074,
    h - 0.07,
    "window",
    "cửa sổ",
    "double",
    false,
    -1,
  );
  side.wing = "guard";
  items.push(side);
  for (const sign of [-1, 1]) {
    const front = panel(
      guardhouse,
      sign * 1.64,
      guardhouse.depth / 2 + 0.115,
      guardhouse.base + 1.02,
      1.45,
      1.46,
      "window",
      "cửa sổ",
      "double",
      false,
    );
    front.wing = "guard";
    items.push(front);
  }
  return items;
}
