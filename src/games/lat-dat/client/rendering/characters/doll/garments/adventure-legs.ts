import * as T from "three";
import type { AdventureCut } from "../../../../../logic/look";
import { HIP_X, LEG_SCALE, SIDE } from "../../../../../logic/ragdoll/anatomy";
import { cream, spine, tint, type Fabric, type Row } from "./fabric";
import { pantsBase } from "./pants-base";

const boot = new T.Color("#483132");
const strap = new T.Color("#49332c");
const ice = new T.Color("#bee3dd");
const dark = new T.Color("#242436");

function skirt(f: Fabric, fabric: T.Color, fringe: boolean) {
  const start = f.count;
  const shell: Row[] = [
    [0.709, 0.304, 0.25], [0.699, 0.337, 0.272], [0.75, 0.336, 0.257],
    [0.855, 0.312, 0.238], [0.98, 0.286, 0.306, 0.044],
    [1.006, 0.265, 0.297, 0.05], [1.033, 0.232, 0.263, 0.053],
  ];
  f.loft(spine, shell, fabric, 32);
  // Keep the lining visible looking up under the moving hem.
  f.loft(spine, [...shell].reverse(), tint(fabric, -0.24), 32);
  if (fringe) {
    for (let i = 0; i < 32; i++) {
      const a = i * Math.PI / 16;
      f.loft("pelvis", [
        [0.665 + 0.009 * (i % 2), 0.027, 0.024, 0.271*Math.cos(a), 0.34*Math.sin(a)],
        [0.73, 0.038, 0.032, 0.256*Math.cos(a), 0.338*Math.sin(a)],
      ], cream, 6);
    }
    f.loft("pelvis", [[0.913, 0.307, 0.3, 0.036], [0.985, 0.3, 0.329, 0.044]], ice, 32);
  } else {
    // Round map patch offset to one side of the hem.
    for (const [size, color, z] of [[0.091, strap, 0.2], [0.064, cream, 0.219]] as const) {
      f.loft("pelvis", [
        [0.817-size, 0.007, 0.012, z, -0.191],
        [0.817-size*0.65, size*0.78, 0.039, z, -0.191],
        [0.817, size, 0.049, z, -0.191],
        [0.817+size*0.7, size*0.72, 0.04, z, -0.191],
        [0.817+size, 0.008, 0.012, z, -0.191],
      ], color, 12);
    }
  }
  f.sections.skirt = { start, end: f.count };
}

function waist(f: Fabric, design: AdventureCut, color: T.Color) {
  if (design === "chart" || design === "fringe") return skirt(f, color, design === "fringe");
  if (design === "sash") {
    // Wrap the hips below the spine hinge. Turn the top edge in underneath
    // the bib so a forward bend cannot push the belt through the shirt.
    f.loft(spine, [
      [0.856, 0.281, 0.246, 0.015], [0.875, 0.305, 0.27, 0.021],
      [0.932, 0.311, 0.316, 0.037], [0.976, 0.306, 0.342, 0.046],
      [0.989, 0.286, 0.336, 0.048], [0.995, 0.248, 0.286, 0.048],
    ], ice, 28);
    f.loft("pelvis", [
      [0.665, 0.052, 0.023, 0.21, -0.26], [0.893, 0.062, 0.029, 0.235, -0.216],
      [0.959, 0.047, 0.025, 0.3, -0.174],
    ], ice, 12);
  } else if (design === "harness") {
    f.loft("pelvis", [[0.913, 0.288, 0.286, 0.036], [0.997, 0.302, 0.337, 0.048]], strap, 28);
    f.loft("pelvis", [[0.928, 0.049, 0.015, 0.339], [0.984, 0.049, 0.014, 0.382]], cream, 10);
  }
}

// The stock GLB stops at the waist in the body draw. The joined lower body
// and rounded feet must stay present even when no clothing is selected.
export function adventureLegs(f: Fabric, design: AdventureCut | null, color: T.Color, skin: T.Color) {
  const skirt = design === "fringe" || design === "chart";
  const laced = design === "fringe";
  const harness = design === "harness";
  const wrapped = design === "straps";
  const short = design === "sash";
  pantsBase(f, skirt ? skin : color, short || wrapped ? 0.009 : 0, !design || skirt);
  if (design) waist(f, design, color);
  for (const side of ["L","R"] as const) {
    const sign = SIDE[side], x = sign * HIP_X;
    const shin = `shin${side}` as const, thigh = `thigh${side}` as const;
    // Keep boot and strap widths in world space as the leg length changes.
    const shoe = `shoe${side}` as const;
    function limb(bone: typeof thigh | typeof shin | typeof shoe, rows: Row[], paint: T.Color, segments: number) {
      const radial = 0.76 / LEG_SCALE;
      f.loft(bone, rows.map(([y,w,d,z=0,cx=x]) =>
        [y, w*radial, d*radial, z*radial, x+(cx-x)*radial]), paint, segments);
    }
    function band(bone: typeof thigh | typeof shin, y: number, h: number, radius: number, fabric: T.Color) {
      limb(bone, [[y, radius, radius, 0, x], [y+h, radius, radius, 0, x]], fabric, 16);
    }
    if (harness) {
      for (const y of [0.525, 0.656]) band(thigh, y, 0.045, 0.145, strap);
      const outer = x + sign*0.17;
      limb(thigh, [
        [0.508, 0.051, 0.128, 0, outer], [0.534, 0.067, 0.15, 0, outer],
        [0.693, 0.069, 0.149, 0, outer], [0.713, 0.044, 0.127, 0, outer],
      ], new T.Color("#68757b"), 8);
      for (const z of [-0.066,0,0.066]) limb(thigh, [
        [0.545, 0.012, 0.018, z, outer+sign*0.064], [0.68, 0.012, 0.018, z, outer+sign*0.064],
      ], dark, 6);
    }
    if (short) band(thigh, 0.383, 0.086, 0.155, ice);
    const leather = !design ? skin : laced ? cream : wrapped ? dark : short ? new T.Color("#948044") : boot;
    const calf = harness || laced ? leather : wrapped ? color : skin;
    if (design && !skirt) limb(shin, [
      [0.097, 0.085, 0.096, 0, x], [0.195, 0.106, 0.106, 0, x],
      [0.381, 0.116, 0.121, 0, x], [0.452, 0.115, 0.12, 0, x],
      [0.501, 0.081, 0.085, 0, x], [0.534, 0.004, 0.004, 0, x],
    ], calf, 16);
    if (wrapped) {
      band(shin, 0.157, 0.221, 0.127, cream);
      for (let i=0; i<4; i++) band(shin, 0.17+i*0.058, 0.01, 0.128, tint(cream,-0.22));
    } else if (design) {
      const high = laced || harness;
      const top = high ? 0.444 : short ? 0.23 : 0.305;
      band(shin, 0.087, top-0.087, 0.134, leather);
      band(shin, top-0.054, 0.07, 0.158, tint(leather, laced ? -0.17 : 0.14));
      if (laced) {
        for (let i=0; i<4; i++) {
          const y = 0.185+i*0.053;
          for (const s of [-1,1]) limb(shin, [
            [y, 0.012, 0.009, 0.134, x+0.038*s], [y+0.049, 0.012, 0.009, 0.134, x-0.038*s],
          ], dark, 6);
        }
      }
    }
    const rows: Row[] = [
      [0.006, 0.008, 0.01, 0.036, x], [0.014, 0.105, 0.146, 0.04, x],
      [0.05, 0.12, 0.165, 0.044, x], [0.097, 0.121, 0.158, 0.043, x],
      [0.142, 0.108, 0.128, 0.02, x], [0.175, 0.091, 0.096, 0, x],
      [0.191, 0.035, 0.043, 0, x],
    ];
    limb(shoe, rows, leather, 16);
    if (design) limb(shoe, [
      [0.002, 0.117, 0.159, 0.043, x], [0.012, 0.131, 0.176, 0.043, x],
      [0.048, 0.129, 0.172, 0.044, x], [0.056, 0.118, 0.155, 0.044, x],
    ], tint(leather, -0.39), 16);
  }
}
