import { grain, outcrop } from "./stone";

import { shapes } from "../../shapes";
import type { MapId } from "../../../../logic/maps";
export function rock(map: MapId, variant: number, far: boolean) {
  const b = shapes(true),
    slate = map === "glow" ? 0x596580 : map === "snow" ? 0x788395 : 0x948d82;
  if (map === "canyon") {
    for (let i = 0; i < 5; i++) {
      const y = 0.414 * i,
        r = 1.08 - 0.055 * i;
      b.rod(
        [0x893e2c, 0xc45631, 0xe78146, 0xae4731, 0xffaa60][i],
        [0, y - 0.22, 0],
        [0, y + 0.22, 0],
        r,
        r - 0.07,
      );
    }
    return b.mesh();
  }
  if (map === "snow" && variant === 1) {
    for (const j of [-1, 0, 1]) {
      const x = j * 0.56;
      b.rod(
        j ? 0x69b5db : 0x84daff,
        [x, -0.18, 0],
        [x * 1.17, j ? 1.06 : 1.63, 0.08 * j],
        0.47,
        0.29,
      );
      b.cone(0xd3f9ff, x * 1.17, j ? 1.24 : 1.81, 0.08 * j, 0.3, 0.38);
    }
    return b.mesh();
  }
  const cap =
    map === "cove"
      ? 0xffe6ae
      : map === "snow"
        ? 0xf5fcff
        : map === "glow"
          ? 0x4ab4ac
          : 0x84964b;
  b.coloredPart(outcrop(variant, far, slate, cap));
  if (!far)
    b.coloredPart(
      outcrop(variant + 12, true, 0x827a74, cap)
        .scale(0.49, 0.43, 0.61)
        .translate(-0.62, 0, 0.39),
    );
  const mesh = b.mesh();
  if (!far) grain(mesh.material);
  return mesh;
}
