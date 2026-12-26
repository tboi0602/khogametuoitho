import * as T from "three";
import type { ItemKind } from "../../../logic/solo/items";
import type { Shapes } from "../solid-shapes";
import { INTERACTIVE as a, SCENERY as c } from "../arena/palette";

type Rod = (color: string, r1: number, r2: number, len: number, z: number) => void;

const CRIMSON = "#d63830";
const GOLD = "#f7c948";
const SPARK = "#ff9d2e";
const CORE = "#fff4a8";
const IRON_DARK = "#2c333c";
const CYAN = "#2ea8d6";

/** 3D procedural models for the high-knockback explosive & rocket weapons. */
export function explosiveModel(s: Shapes, kind: ItemKind, d: number, rod: Rod) {
  switch (kind) {
    case "bomb": {
      // Giant classic cartoon round iron bomb with brass collar, curved rope fuse & glowing spark star.
      s.add(new T.SphereGeometry(0.37, 14, 12), IRON_DARK, 0, 0, 0);
      s.add(new T.CylinderGeometry(0.13, 0.145, 0.15, 10), a.brass, 0, 0.35, 0);
      s.add(new T.CylinderGeometry(0.042, 0.042, 0.24, 6).rotateZ(-0.45), c.rope, 0.08, 0.51, 0);
      s.add(new T.OctahedronGeometry(0.115), SPARK, 0.18, 0.62, 0);
      s.add(new T.OctahedronGeometry(0.068), CORE, 0.18, 0.62, 0);
      return true;
    }
    case "dynamite": {
      // Chunky oversized bundle of 3 red TNT sticks bound with dark straps & sizzling fuse.
      for (const [x, y] of [
        [-0.1, -0.048],
        [0.1, -0.048],
        [0, 0.1],
      ] as const) {
        s.add(new T.CylinderGeometry(0.088, 0.088, d * 0.88, 10).rotateX(Math.PI / 2), CRIMSON, x, y, 0);
      }
      for (const z of [-0.22, 0.22]) s.box(IRON_DARK, 0.38, 0.34, 0.085, 0, 0.025, z);
      s.box(GOLD, 0.28, 0.14, 0.25, 0, 0.17, 0);
      rod(c.rope, 0.028, 0.028, 0.22, d * 0.48);
      s.add(new T.OctahedronGeometry(0.085), SPARK, 0, 0, d * 0.56);
      return true;
    }
    case "rocket": {
      // Oversized red-and-gold skyrocket with huge pointed nosecone, 4 swept fins & long guide stick.
      rod(CRIMSON, 0.18, 0.18, d * 0.62, 0.08);
      rod(GOLD, 0.19, 0.19, 0.16, 0.3);
      rod(GOLD, 0.19, 0.19, 0.16, -0.14);
      s.add(new T.ConeGeometry(0.23, 0.56, 12).rotateX(Math.PI / 2), GOLD, 0, 0, d * 0.48);
      rod(IRON_DARK, 0.14, 0.18, 0.22, -d * 0.32);
      s.add(new T.OctahedronGeometry(0.14), SPARK, 0, 0, -d * 0.44);
      for (let i = 0; i < 4; i++) {
        const angle = (i * Math.PI) / 2;
        s.add(
          new T.BoxGeometry(0.055, 0.28, 0.38).rotateZ(angle),
          CRIMSON,
          Math.sin(angle) * 0.24,
          Math.cos(angle) * 0.24,
          -d * 0.22,
        );
      }
      rod(c.wood, 0.044, 0.044, d * 0.72, -d * 0.16);
      return true;
    }
    case "bottleRocket": {
      // Chunky cyan-red-gold firework skyrocket on a long wooden tail stick.
      rod(CYAN, 0.12, 0.12, d * 0.52, 0.13);
      rod(GOLD, 0.13, 0.13, 0.12, 0.3);
      s.add(new T.ConeGeometry(0.16, 0.4, 10).rotateX(Math.PI / 2), CRIMSON, 0, 0, d * 0.44);
      rod(c.wood, 0.036, 0.036, d * 0.78, -d * 0.12);
      s.add(new T.OctahedronGeometry(0.105), SPARK, 0, 0, -d * 0.24);
      return true;
    }
    case "cannon": {
      // Big crimson-and-brass shock mortar barrel with flared gold muzzle & grip handle.
      rod(IRON_DARK, 0.26, 0.29, d * 0.66, 0.12);
      rod(CRIMSON, 0.285, 0.285, d * 0.26, 0.08);
      rod(GOLD, 0.32, 0.28, 0.22, d * 0.42);
      rod(GOLD, 0.3, 0.3, 0.11, -0.22);
      rod(c.woodDark, 0.1, 0.115, 0.54, -d * 0.34);
      s.add(new T.OctahedronGeometry(0.11), SPARK, 0, 0.34, -0.12);
      return true;
    }
    case "firecracker": {
      // Big festive crimson-and-gold firecracker bundle with sparking fuse.
      rod(CRIMSON, 0.155, 0.155, d * 0.8, 0);
      rod(GOLD, 0.168, 0.168, 0.11, 0.19);
      rod(GOLD, 0.168, 0.168, 0.11, -0.19);
      rod(c.rope, 0.032, 0.032, 0.22, d * 0.46);
      s.add(new T.OctahedronGeometry(0.095), SPARK, 0, 0, d * 0.54);
      s.add(new T.OctahedronGeometry(0.055), CORE, 0, 0, d * 0.54);
      return true;
    }
    default:
      return false;
  }
}
