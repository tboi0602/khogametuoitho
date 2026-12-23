import type { Solid } from "./geometry";

// Camera, shots and movement share these volumes, including open cavities.
export function contactShapes(b: Solid): Solid[] {
  const parts: Solid[] = [];
  function part(
    x: number,
    z: number,
    w: number,
    d: number,
    bottom: number,
    top: number,
  ) {
    parts.push({
      x: b.x + x * b.w,
      z: b.z + z * b.d,
      w: w * b.w,
      d: d * b.d,
      h: (top - bottom) * b.h,
      y: b.y + ((top + bottom) / 2 - 0.5) * b.h,
      color: b.color,
      finish: b.finish,
      ...(b.step ? { step: true } : {}),
    });
  }
  function rim(bottom: number, top: number, outer: number, inner: number) {
    for (let i = -4; i <= 4; i++) {
      const z = (i * outer) / 4.5;
      const half = Math.sqrt(outer * outer - z * z);
      const hole = Math.sqrt(Math.max(0, inner * inner - z * z));
      if (!hole) part(0, z, half * 2, outer / 4.5, bottom, top);
      else
        for (const sign of [-1, 1])
          part(
            (sign * (half + hole)) / 2,
            z,
            half - hole,
            outer / 4.5,
            bottom,
            top,
          );
    }
  }
  if (b.model === "pool_table") {
    // The four legs have their own solids. Keep the gap under the apron open.
    const top = 1 + 0.094 / b.h;
    for (const side of [-1, 1]) {
      part(0.458 * side, 0, 0.084, 1, 1, top);
      part(0, 0.474 * side, 0.832, 0.052, 1, top);
    }
    part(0.05 / b.w, 0.92 / b.d, 0.128 / b.w, 0.128 / b.d, 1, 1 + 0.128 / b.h);
    for (let row = 0; row < 5; row++)
      part(
        0,
        -(0.61 + row * 0.116) / b.d,
        ((row + 1) * 0.133) / b.w,
        0.116 / b.d,
        1,
        1 + 0.128 / b.h,
      );
    return [b, ...parts];
  } else if (b.model === "toilet") {
    part(0, -0.35, 0.86, 0.28, 0, 1);
    part(0, 0, 0.5, 0.5, 0, 0.32);
    part(0, 0.065, 0.93, 0.84, 0.32, 0.735);
  } else if (b.model === "bench") {
    part(0, 0, 1, 1, 0.77, 1);
    for (const sign of [-1, 1]) {
      part(0, 0.36 * sign, 0.58, 0.12, 0.12, 0.77);
      part(0, 0.36 * sign, 0.94, 0.15, 0, 0.12);
    }
  } else if (b.model === "headphones") {
    for (const sign of [-1, 1]) {
      part(0, 0.39 * sign, 0.3, 0.18, 0.34, 0.86);
      part(0, 0.27 * sign, 1, 0.44, 0, 0.38);
    }
    part(0, 0, 0.3, 0.8, 0.86, 1);
  } else if (b.model === "pot") {
    rim(0, 0.12, 0.37, 0);
    rim(0.12, 0.75, 0.455, 0.34);
    rim(0.75, 1, 0.5, 0.385);
  } else if (b.model === "goblet") {
    part(0, 0, 0.65, 0.65, 0, 0.09);
    part(0, 0, 0.18, 0.18, 0.09, 0.57);
    rim(0.57, 0.7, 0.36, 0);
    rim(0.7, 1, 0.48, 0.35);
  } else if (
    b.shape === "column" ||
    b.shape === "barrel" ||
    b.model === "drum" ||
    b.model === "vessel" ||
    b.model === "can" ||
    b.model === "mansion/vase" ||
    b.model === "mansion/barrel" ||
    b.model === "mansion/propane_tank" ||
    b.model === "mansion/fire_extinguisher" ||
    b.model === "mansion/round_table"
  ) {
    const aspect = b.shape === "column" ? Math.min(b.d, b.w) : 0;
    const slices = 13;
    const half = (slices - 1) / 2;
    for (let i = -half; i <= half; i++) {
      const z = i / slices;
      const zEval = Math.max(0, Math.abs(i) - 0.35) / slices;
      part(
        0,
        z * (aspect ? aspect / b.d : 1),
        Math.sqrt(Math.max(0.04, 1 - 4 * zEval * zEval)) * (aspect ? aspect / b.w : 1),
        (aspect ? aspect / b.d : 1) / slices,
        0,
        1,
      );
    }
  } else return [b];
  return parts;
}
