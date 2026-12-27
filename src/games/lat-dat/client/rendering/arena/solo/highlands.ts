import * as T from "three";
import { ConvexGeometry } from "three/addons/geometries/ConvexGeometry.js";
import type { ArenaId } from "../../../../logic/mode";
import type { Arena, Piece } from "../../../../logic/solo/maps/arena";
import { cragVertices } from "../../../../logic/solo/maps/crag";
import { localPoint } from "../../../../logic/solo/maps/ascent";
import type { Shapes } from "../../solid-shapes";

const stone: Record<ArenaId, { low: string; middle: string; high: string; cap: string }> = {
  "sky-ruins": { low: "#714e49", middle: "#bf8360", high: "#e6c591", cap: "#f1ddba" },
  "sky-archipelago": { low: "#385965", middle: "#658178", high: "#91b36b", cap: "#b8cd76" },
  "floating-construction": { low: "#3c4a58", middle: "#6b808d", high: "#9aa5aa", cap: "#b8c2c3" },
  "coal-express": { low: "#3e373a", middle: "#675753", high: "#9b8170", cap: "#bfa792" },
  "mango-orchard": { low: "#99472d", middle: "#bb6937", high: "#d29748", cap: "#adc84c" },
  "museum-heist": { low: "#6f442c", middle: "#bfa88a", high: "#efe5d2", cap: "#f8f3e8" },
  "bomb-tag": { low: "#4a4e69", middle: "#9a8c98", high: "#c9ada7", cap: "#f2e9e4" },
};

export function cliff(s: Shapes, p: Piece, id: ArenaId) {
  const geom = new ConvexGeometry(cragVertices(p.size).map((v) => new T.Vector3(...v)));
  const { low, middle, high } = stone[id];
  s.add(geom, (y) => (y < 0 ? low : y < p.size[1] * 0.48 ? middle : high), ...p.at, p.yaw);
  if (id === "floating-construction") return;
  const [w, h, d] = p.size;
  // Alpine shrubs and broken stone on the narrow peaks.
  const crown = localPoint(p.at, p.yaw, w * 0.08, h / 2, -d * 0.08);
  for (let i = 0; i < 3; i++) {
    const pos = localPoint(crown, p.yaw, (i - 1) * w * 0.09, 0.12, (i % 2) * d * 0.05);
    s.add(
      new T.DodecahedronGeometry(0.4 + i * 0.08).scale(1, 0.8, 1),
      id === "sky-ruins" ? "#ad7751" : "#537f54",
      ...pos,
    );
  }
  if (id === "sky-archipelago" && h > 10) {
    s.box("#795943", 0.19, 1.4, 0.19, ...localPoint(crown, p.yaw, 0, 0.7, 0));
    for (let i = 0; i < 3; i++)
      s.add(
        new T.ConeGeometry(1.16 - i * 0.22, 1.85, 7),
        ["#285d57", "#36795e", "#58945f"][i],
        ...localPoint(crown, p.yaw, 0, 1.7 + i * 0.72, 0),
      );
  }
}

export function ledge(s: Shapes, { at, size: [w, h, d], yaw }: Piece, id: ArenaId) {
  const { low, middle, high, cap } = stone[id];
  const top = h / 2;
  // The amber stripe follows the actual front edge used by the hand joints.
  s.box(middle, w, h, d, ...at, yaw);
  s.box(cap, w + 0.012, 0.17, d + 0.012, ...localPoint(at, yaw, 0, top - 0.08, 0), yaw);
  s.box("#ffbc45", w * 0.7, 0.12, 0.18, ...localPoint(at, yaw, 0, top - 0.045, -d / 2 + 0.071), yaw);
  if (id === "floating-construction") {
    for (const sign of [-1, 1]) {
      s.box(low, w + 0.02, 0.25, d + 0.02, ...localPoint(at, yaw, 0, sign * 0.44, 0), yaw);
      for (const end of [-1, 1]) {
        const base = localPoint(at, yaw, sign * (w / 2 - 0.2), 0, end * (d / 2 - 0.2));
        const length = base[1] + 6;
        s.box("#425668", 0.28, length, 0.28, ...localPoint(base, yaw, 0, -length / 2, 0), yaw);
      }
      s.add(
        new T.BoxGeometry(0.16, Math.hypot(w - 0.4, 5), 0.18).rotateZ(sign * Math.atan2(w - 0.4, 5)),
        "#ba8548",
        ...localPoint(at, yaw, 0, -3.25, sign * (d / 2 - 0.2)),
        yaw,
      );
    }
  } else {
    s.box(high, w + 0.022, 0.29, d + 0.022, ...localPoint(at, yaw, 0, top - 0.32, 0), yaw);
    s.box(low, w + 0.024, 0.14, d + 0.024, ...localPoint(at, yaw, 0, top - 1.22, 0), yaw);
    for (const sign of [-1, 1]) {
      // Keep decorative cliff cheeks strictly below the climbable lip so players never step on hollow rock.
      const centre = localPoint(at, yaw, sign * w * 0.34, -h * 0.16 - 0.35, 0);
      s.add(new T.IcosahedronGeometry(1).scale(0.62, Math.max(0.4, h * 0.44), d * 0.38), low, ...centre, yaw);
    }
  }
}

export function routeMarks(s: Shapes, arena: Arena) {
  for (const { entry, heading } of arena.ascents) {
    const yaw = (heading * Math.PI) / 2;
    for (const side of [-1, 1]) {
      s.box("#f4b343", 0.24, 0.035, 1.1, ...localPoint(entry, yaw, 0.33 * side, 0.025, -0.9), yaw - side * 0.72);
    }
  }
  for (const { at, tier } of arena.drops) {
    if (tier === "common") continue;
    const rare = tier === "rare";
    s.add(
      new T.RingGeometry(1, 1.13, 12).rotateX(-Math.PI / 2),
      rare ? "#ffca4d" : "#54e6df",
      ...localPoint(at, 0, 0, 0.035, 0),
    );
    if (!rare) continue;
    const pole = localPoint(at, 0, 2, 0, 2);
    s.box("#503f39", 0.095, 4.8, 0.095, ...localPoint(pole, 0, 0, 2.4, 0));
    s.add(new T.OctahedronGeometry(0.21), "#ffcb57", ...localPoint(pole, 0, 0, 4.84, 0));
    s.box("#b64b27", 1.85, 1.1, 0.055, ...localPoint(pole, 0, 0.93, 4, 0));
    s.add(new T.BoxGeometry(0.52, 0.52, 0.07).rotateZ(Math.PI / 4), "#ffdc75", ...localPoint(pole, 0, 0.9, 4, 0));
  }
}
