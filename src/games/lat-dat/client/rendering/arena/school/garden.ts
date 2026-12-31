import { students, washDoor } from "../../../../logic/solo/maps/school/washrooms";
import { grassPatch } from "./meadow";
import { bananaPlant } from "./banana-plant";
import { readingGarden } from "./reading-garden";
import { seeded } from "../../../../logic/levels/seeded";
import type { Fitting } from "../../../../logic/solo/maps/school/fittings";
import { bougainvillea, roadsideShrub } from "./shrubs";
import { schoolTree } from "./school-trees";
import { grassPlot, flowerStrip, blossom } from "./lawns";
import { herbBeds } from "../../../../logic/solo/maps/school/plan";
import type { CampusMesh } from "./campus-mesh";

const leaf = ["#286449", "#387743", "#659c39", "#91b936", "#bfd64f"];

export function garden(m: CampusMesh, p: Fitting) {
  const r = seeded(Math.floor(18513 + p.x * 59 + p.z * 13));
  const { kind, w, d } = p;
  m.at(p, p.y);
  if (readingGarden(m, p, r)) return;
  if (kind === "planter" || kind === "tree") {
    const span = kind === "planter" ? 1.6 : 3.7;
    m.contact(0, 0.005, 0, span, span);
  }
  if (kind === "tree") schoolTree(m, r, p);
  else if (kind === "bougainvillea") bougainvillea(m, r);
  else if (kind === "shrub") {
    roadsideShrub(m, r, p.h);
    if (p.x > 34 && p.z > -45)
      for (let j = 0; j < 6; j++) {
        const x = -r() * 0.63,
          z = r() - 0.5,
          y = p.h * (0.85 + r() * 0.32);
        m.rod("#527238", [0, 0.15, 0], [x, y, z], 0.009);
        blossom(m, x, y, z, "#ffcf35", 2.4 * j);
      }
  } else if (kind === "banana") bananaPlant(m, r, p.h);
  else if (kind === "meadow") {
    const step = washDoor(students, 1);
    grassPatch(
      m,
      r,
      0,
      0,
      w,
      d,
      false,
      (x, z) => Math.abs(p.x + x - step.x) < 0.96 && Math.abs(p.z + z - step.z) < 1.04,
    );
  } else if (kind === "planter") bougainvillea(m, r);
  else if (kind === "herbs") {
    const variety = herbBeds.findIndex((b) => b.x === p.x && b.z === p.z);
    const label = herbBeds[variety]?.label ?? "";
    const grassy = ["Sả", "Hẹ", "Hành lá", "Gừng", "Nghệ"].includes(label);
    const succulent = label === "Nha đam";
    const purple = label === "Tía tô" || label === "Rau dền" || label === "Diếp cá";
    const fruiting = label === "Ớt" || label === "Cà chua";

    m.box(m.weathered("masonry"), 0, 0.14, 0, w, 0.28, d);
    m.box("#64472d", 0, 0.279, 0, w - 0.2, 0.034, d - 0.2);

    // Lightweight, botanically varied herb & vegetable rows (zero heavy sphere spam!)
    const cols = grassy ? 5 : 6;
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < cols; col++) {
        const x = (col - (cols - 1) / 2) * ((w - 0.55) / Math.max(1, cols - 1)) + (r() - 0.5) * 0.08;
        const z = (row - 0.5) * 0.68 + (r() - 0.5) * 0.08;
        if (grassy) {
          // Tall graceful Sả (lemongrass) / Hẹ (chives) / Hành lá / Gừng arching blade clumps
          const tall = label === "Sả" || label === "Gừng" || label === "Nghệ" ? 0.55 + r() * 0.25 : 0.34 + r() * 0.16;
          m.grass(x, 0.28, z, tall, r() * Math.PI * 2, label === "Hẹ" || label === "Hành lá" ? "#3b7b35" : "#5e923c");
          m.grass(x + 0.05, 0.28, z - 0.04, tall * 0.86, r() * Math.PI * 2, "#7aa946");
        } else if (succulent) {
          // Fleshy angled Nha đam (aloe vera) rosettes
          for (let k = 0; k < 5; k++) {
            const a = k * 1.25 + r() * 0.3;
            m.petal("#4f8d58", x, 0.32, z, 0.32 + r() * 0.1, 0.085, 0.85 + r() * 0.35, a);
          }
        } else {
          // Leafy vegetables & Vietnamese medicinal herbs (Tía tô, Cải xanh, Rau muống, Lá lốt, Ớt, Cà chua...)
          const hPlant = 0.16 + r() * 0.16;
          const baseCol = purple ? "#6e324b" : leaf[(variety + col) % 3];
          m.foliage(baseCol, x, 0.3 + hPlant * 0.5, z, 0.2 + r() * 0.06, hPlant, 0.2 + r() * 0.06, true);
          for (let k = 0; k < 3; k++) {
            const a = k * 2.1 + r() * 0.6;
            const c = purple && k % 2 === 0 ? "#853d5c" : leaf[1 + ((k + variety) % 3)];
            m.petal(c, x + 0.09 * Math.cos(a), 0.34 + hPlant * 0.7, z + 0.09 * Math.sin(a), 0.19, 0.12, 0.45 + r() * 0.4, a);
          }
          if (fruiting) {
            m.ball(label === "Ớt" ? "#d92b21" : "#e3452b", x + (r() - 0.5) * 0.14, 0.38 + hPlant * 0.9, z + (r() - 0.5) * 0.14, 0.032, label === "Ớt" ? 0.055 : 0.036, 0.032, true);
          }
        }
      }
    }
    m.box("#66533e", 0, 0.63, -0.79, 0.058, 0.72, 0.058);
    m.box("#18472f", 0, 0.93, -0.79, 1.25, 0.382, 0.073);
    if (herbBeds[variety]) {
      m.sign(herbBeds[variety].label.toUpperCase(), 0, 0.93, -0.84, 1.23, 0.365, "#246957", "#fff9df", Math.PI);
    }
  } else if (kind === "garden") grassPlot(m, r, w, d, p.rolling);
  else if (kind === "flowers") flowerStrip(m, r, w, d);
}
