import type { Vec } from "../../math";
import type { ArenaId } from "../../mode";

export type PropBox = { at: Vec; size: Vec; yaw: number };

export type MapProp =
  | { kind: "stone-arch"; at: Vec; span: number; height: number; yaw: number }
  | { kind: "temple-tree"; at: Vec; scale: number }
  | { kind: "banner-pole"; at: Vec; height: number; dir: number }
  | { kind: "crane"; at: Vec; yaw: number; mastH: number; boomL: number }
  | { kind: "watchtower"; at: Vec; height: number }
  | { kind: "concrete-frame"; at: Vec }
  | { kind: "brick-pallet"; at: Vec; yaw: number }
  | { kind: "hazard-barrier"; at: Vec; yaw: number }
  | { kind: "traffic-cone"; at: Vec }
  | { kind: "cable-spool"; at: Vec }
  | { kind: "concrete-pipes"; at: Vec; yaw: number }
  | { kind: "pine-tree"; at: Vec; scale: number }
  | { kind: "palm-tree"; at: Vec; yaw: number; scale: number };

function rotated(origin: Vec, yaw: number, lx: number, ly: number, lz: number): Vec {
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw);
  return [origin[0] + lx * cos + lz * sin, origin[1] + ly, origin[2] - lx * sin + lz * cos];
}

/** Single source of truth for walkable-surface scenery props on each arena. */
export function mapProps(id: ArenaId, factor: number): MapProp[] {
  const props: MapProp[] = [];
  if (id === "sky-ruins") {
    for (const side of [-1, 1]) {
      const sx = (v: number) => v * side * factor;
      const sz = (v: number) => v * side * factor;
      // Stone archways framing bridge entrances & raised sanctuary (wide open center walkway).
      props.push(
        { kind: "stone-arch", at: [sx(6.6), 0, sz(-3.8)], span: 4.6, height: 4.4, yaw: Math.PI / 2 },
        { kind: "stone-arch", at: [sx(11.5), 0, sz(-5.2)], span: 4.4, height: 4.2, yaw: 0 },
        { kind: "stone-arch", at: [sx(5.2), 3.0, sz(6.4)], span: 4.2, height: 3.8, yaw: 0 },
        // Red temple banner poles.
        { kind: "banner-pole", at: [sx(7.5), 6.5, sz(9.0)], height: 5.2, dir: side },
        { kind: "banner-pole", at: [sx(13.2), 0, sz(-4.6)], height: 4.8, dir: side },
        // Lush temple trees tucked cleanly near corners & cliffs (clear of all 10 spawns & drops).
        { kind: "temple-tree", at: [sx(7.2), 0, sz(6.2)], scale: 1.35 },
        { kind: "temple-tree", at: [sx(-5.8), 0, sz(7.1)], scale: 1.15 },
        { kind: "temple-tree", at: [sx(12.6), 0, sz(2.5)], scale: 1.05 },
        { kind: "temple-tree", at: [sx(6.2), 3.0, sz(7.2)], scale: 0.9 },
      );
    }
    return props;
  }

  if (id === "floating-construction") {
    // Two towering yellow lattice cranes flanking the central sky chasm.
    props.push(
      { kind: "crane", at: [-13.2 * factor, 0, -4.2 * factor], yaw: 0.35, mastH: 21, boomL: 19 },
      { kind: "crane", at: [13.2 * factor, 0, -3.8 * factor], yaw: Math.PI - 0.45, mastH: 20, boomL: 18 },
    );
    for (const sign of [-1, 1]) {
      const sx = (v: number) => v * sign * factor;
      const sz = (v: number) => v * sign * factor;
      props.push(
        { kind: "watchtower", at: [sx(20.2), 0, sz(-10.2)], height: 6.2 },
        { kind: "watchtower", at: [sx(-6.8), 0, sz(18.0)], height: 5.6 },
        { kind: "concrete-frame", at: [sx(6.6), 0, sz(-17.8)] },
        { kind: "brick-pallet", at: [sx(-4.6), 0, sz(-13.8)], yaw: 0.22 },
        { kind: "brick-pallet", at: [sx(7.6), 0, sz(-6.8)], yaw: 0.25 },
        { kind: "brick-pallet", at: [sx(13.8), 0, sz(9.6)], yaw: -0.35 },
        { kind: "hazard-barrier", at: [sx(7.8), 0, sz(1.5)], yaw: Math.PI / 2 },
        { kind: "hazard-barrier", at: [sx(-2.8), 0, sz(7.4)], yaw: 0 },
        { kind: "hazard-barrier", at: [sx(12.8), 0, sz(-3.2)], yaw: Math.PI / 2 },
        { kind: "traffic-cone", at: [sx(-2.8), 0, sz(-13.1)] },
        { kind: "traffic-cone", at: [sx(2.9), 0, sz(-13.1)] },
        { kind: "traffic-cone", at: [sx(6.4), 0, sz(7.1)] },
        { kind: "traffic-cone", at: [sx(-7.8), 0, sz(-5.6)] },
        { kind: "traffic-cone", at: [sx(13.2), 0, sz(-5.2)] },
        { kind: "cable-spool", at: [sx(4.4), 0, sz(-13.4)] },
        { kind: "cable-spool", at: [sx(-7.6), 0, sz(-6.8)] },
        { kind: "cable-spool", at: [sx(19.4), 0, sz(3.4)] },
        { kind: "concrete-pipes", at: [sx(19.2), 0, sz(-0.8)], yaw: 0.4 },
        { kind: "concrete-pipes", at: [sx(-5.8), 0, sz(-15.2)], yaw: -0.3 },
      );
    }
    return props;
  }

  // sky-archipelago: pine & palm trees framing outer & central island perimeters.
  for (let i = 0; i < 4; i++) {
    const yaw = (i * Math.PI) / 2;
    const rot = (lx: number, lz: number): Vec => [
      lx * Math.cos(yaw) + lz * Math.sin(yaw),
      0,
      lz * Math.cos(yaw) - lx * Math.sin(yaw),
    ];
    props.push(
      { kind: "pine-tree", at: rot(-4.1 * factor, 17.6 * factor), scale: 1.35 },
      { kind: "pine-tree", at: rot(-3.9 * factor, 22.8 * factor), scale: 1.15 },
      { kind: "pine-tree", at: rot(4.4 * factor, 15.2 * factor), scale: 1.2 },
      { kind: "palm-tree", at: rot(1.2 * factor, 22.9 * factor), yaw: yaw + 0.5, scale: 1.15 },
      { kind: "pine-tree", at: rot(-6.8 * factor, 6.8 * factor), scale: 1.25 },
      { kind: "palm-tree", at: rot(6.9 * factor, -6.5 * factor), yaw: yaw - 0.6, scale: 1.05 },
    );
  }
  return props;
}

/** Generate exact Rapier physics colliders for every solid floor-level prop so players never clip through scenery. */
export function propColliders(props: readonly MapProp[]): PropBox[] {
  const boxes: PropBox[] = [];
  for (const p of props) {
    switch (p.kind) {
      case "stone-arch": {
        const half = p.span / 2;
        for (const side of [-1, 1]) {
          boxes.push({ at: rotated(p.at, p.yaw, side * half, p.height / 2, 0), size: [0.95, p.height, 1.0], yaw: p.yaw });
        }
        boxes.push({
          at: rotated(p.at, p.yaw, 0, p.height + 0.42, 0),
          size: [p.span + 1.15, 0.9, 1.05],
          yaw: p.yaw,
        });
        break;
      }
      case "temple-tree":
        boxes.push({
          at: [p.at[0], p.at[1] + 1.1 * p.scale, p.at[2]],
          size: [0.72 * p.scale, 2.2 * p.scale, 0.72 * p.scale],
          yaw: 0,
        });
        break;
      case "banner-pole":
        boxes.push({ at: [p.at[0], p.at[1] + p.height / 2, p.at[2]], size: [0.22, p.height, 0.22], yaw: 0 });
        break;
      case "crane":
        boxes.push(
          { at: rotated(p.at, p.yaw, 0, 0.35, 0), size: [2.6, 0.7, 2.6], yaw: p.yaw },
          { at: rotated(p.at, p.yaw, 0, p.mastH / 2 + 0.5, 0), size: [1.66, p.mastH, 1.66], yaw: p.yaw },
        );
        break;
      case "watchtower": {
        const half = 1.45;
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            boxes.push({
              at: [p.at[0] + sx * half, p.at[1] + p.height / 2, p.at[2] + sz * half],
              size: [0.28, p.height, 0.28],
              yaw: 0,
            });
          }
        }
        boxes.push(
          { at: [p.at[0], p.at[1] + p.height * 0.5, p.at[2]], size: [half * 2.25, 0.26, half * 2.25], yaw: 0 },
          { at: [p.at[0], p.at[1] + p.height, p.at[2]], size: [half * 2.35, 0.28, half * 2.35], yaw: 0 },
        );
        break;
      }
      case "concrete-frame": {
        const w = 5.4,
          d = 4.2,
          floors = 2,
          fh = 2.6;
        for (const sx of [-1, 0, 1]) {
          for (const sz of [-1, 1]) {
            boxes.push({
              at: [p.at[0] + sx * (w / 2), p.at[1] + (floors * fh + 0.9) / 2, p.at[2] + sz * (d / 2)],
              size: [0.44, floors * fh + 0.9, 0.44],
              yaw: 0,
            });
          }
        }
        for (let f = 1; f <= floors; f++) {
          boxes.push({ at: [p.at[0], p.at[1] + f * fh, p.at[2]], size: [w + 0.6, 0.32, d + 0.6], yaw: 0 });
        }
        break;
      }
      case "brick-pallet":
        boxes.push({ at: [p.at[0], p.at[1] + 0.52, p.at[2]], size: [1.7, 1.04, 1.32], yaw: p.yaw });
        break;
      case "hazard-barrier":
        boxes.push({ at: [p.at[0], p.at[1] + 0.48, p.at[2]], size: [2.3, 0.96, 0.52], yaw: p.yaw });
        break;
      case "traffic-cone":
        boxes.push({ at: [p.at[0], p.at[1] + 0.38, p.at[2]], size: [0.52, 0.76, 0.52], yaw: 0 });
        break;
      case "cable-spool":
        boxes.push({ at: [p.at[0], p.at[1] + 0.48, p.at[2]], size: [1.3, 0.96, 1.3], yaw: 0 });
        break;
      case "concrete-pipes":
        boxes.push({ at: [p.at[0], p.at[1] + 0.74, p.at[2]], size: [1.66, 1.48, 1.72], yaw: p.yaw });
        break;
      case "pine-tree":
        boxes.push({
          at: [p.at[0], p.at[1] + 0.9 * p.scale, p.at[2]],
          size: [0.56 * p.scale, 1.8 * p.scale, 0.56 * p.scale],
          yaw: 0,
        });
        break;
      case "palm-tree":
        boxes.push({
          at: [p.at[0], p.at[1] + 1.8 * p.scale, p.at[2]],
          size: [0.48 * p.scale, 3.6 * p.scale, 0.48 * p.scale],
          yaw: 0,
        });
        break;
    }
  }
  return boxes;
}
