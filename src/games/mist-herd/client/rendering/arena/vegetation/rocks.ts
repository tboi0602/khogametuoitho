import { sandstone } from "../terrain/sandstone";
import { grain, outcrop } from "./stone";

import { shapes } from "../../shapes";
import type { MapId } from "../../../../logic/maps";
export function rock(map: MapId, variant: number, far: boolean) {
  const b = shapes(true),
    slate =
      map === "glow"
        ? 0x596580
        : map === "snow"
          ? 0x788395
          : map === "mangrove"
            ? 0x626b68
            : 0x948d82;
  if (map === "canyon") {
    b.coloredPart(sandstone(variant, far));
    if (!far) {
      b.coloredPart(
        sandstone(variant + 7, true)
          .scale(0.51, 0.42, 0.52)
          .translate(-0.68, 0, 0.46),
      );
      b.coloredPart(
        sandstone(variant + 4, true)
          .scale(0.42, 0.24, 0.43)
          .translate(0.61, 0, -0.69),
      );
    }
    const mesa = b.mesh();
    if (!far) grain(mesa.material);
    return mesa;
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
          : map === "mangrove"
            ? 0x5c8f4c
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
