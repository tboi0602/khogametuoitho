import * as T from "three";
import type { Stand } from "../../../logic/solo/maps/armory";
import type { SoloView } from "../../../logic/solo/snapshot";
import type { V3 } from "../../../logic/math";

type Label = { x: number; y: number; width: number };
type Marker = { x: number; y: number; distance: number; title: string; color: string };

// Reserve the closest visible direction for each reward band. Empty stands
// disappear for everyone when the host sends the next rack update.
export function lootGuides(drops: Stand[]) {
  const projected = new T.Vector3();
  let panel: { w: number; h: number; right: number; bottom: number } | undefined;
  return (
    c: CanvasRenderingContext2D,
    camera: T.Camera,
    p: V3,
    view: SoloView,
    labels: Label[],
    overlaps: (x: number, y: number, width: number) => boolean,
  ) => {
    const { clientWidth: w, clientHeight: h } = c.canvas;
    if (!panel || w !== panel.w || h !== panel.h) {
      const board = c.canvas.parentElement?.querySelector<HTMLElement>("[data-fighter-board]");
      if (board)
        panel = {
          w,
          h,
          right: board.offsetLeft + board.offsetWidth + 8,
          bottom: board.offsetTop + board.offsetHeight + 8,
        };
    }
    let summit: Marker | undefined, nearby: Marker | undefined;
    for (let i = 0; i < drops.length; i++) {
      if (view.racks[i] < 0) continue;
      const {
        at: [x, y, z],
        landmark,
        tier,
      } = drops[i];
      const distance = Math.hypot(x - p.x, y + 1 - p.y, z - p.z);
      const current = landmark ? summit : nearby;
      if (
        distance <= 6 ||
        distance > (landmark ? 95 : tier === "advanced" ? 36 : 18) ||
        (current && distance >= current.distance)
      )
        continue;
      projected.set(x, y + (landmark ? 5.6 : 3.2), z).project(camera);
      if (Math.abs(projected.z) > 1 || Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1) continue;
      const sealed = view.sealed.includes(i);
      const marker = {
        x: ((1 + projected.x) * w) / 2,
        y: ((1 - projected.y) * h) / 2,
        distance,
        title: landmark ? landmark + " · Đồ hiếm" : sealed ? "Tủ kính" : tier === "advanced" ? "Đồ tốt" : "Vũ khí",
        color: landmark ? "#ffda72" : "#97f3e3",
      };
      if (landmark) summit = marker;
      else nearby = marker;
    }
    for (const marker of [nearby, summit]) {
      if (!marker) continue;
      const { y, title, distance, color } = marker;
      const left = panel && y - 27 < panel.bottom ? panel.right : 4;
      const range = " · " + Math.round(distance) + " m";
      let text = title + range;
      let width = c.measureText(text).width + 22;
      if (marker === summit && (marker.x - width / 2 < left || marker.x + width / 2 > w - 4)) {
        text = "Đồ hiếm" + range;
        width = c.measureText(text).width + 22;
      }
      // Slide the label clear of the scoreboard but keep its pointer on the stand.
      const x = Math.max(left + width / 2, Math.min(w - 4 - width / 2, marker.x));
      if (
        Math.abs(x - marker.x) > width / 2 - 9 ||
        x + width / 2 > w - 4 ||
        y < 42 ||
        y > h - 70 ||
        overlaps(x, y - 11, width)
      )
        continue;
      labels.push({ x, y: y - 11, width });
      c.fillStyle = "#182e45e8";
      c.beginPath();
      c.roundRect(x - width / 2, y - 27, width, 28, 9);
      c.fill();
      c.fillStyle = color;
      c.fillText(text, x, y - 8);
      c.beginPath();
      c.moveTo(marker.x - 6, y + 5);
      c.lineTo(marker.x + 6, y + 5);
      c.lineTo(marker.x, y + 12);
      c.fill();
    }
  };
}
