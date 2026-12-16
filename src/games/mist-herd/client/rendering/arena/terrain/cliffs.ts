import { ridge } from "./ridge";
import { grain } from "../vegetation/stone";
import { shapes } from "../../shapes";
import type { MapId } from "../../../../logic/maps";
export function cliffs(map: MapId) {
  const b = shapes(true);
  if (map !== "canyon") {
    b.coloredPart(ridge(map, false));
    b.coloredPart(ridge(map, true));
  } else
    for (let i = 0; i < 78; i++) {
      const a = (2 * Math.PI * i) / 78,
        c = Math.cos(a),
        s = Math.sin(a),
        r = 51 / Math.max(Math.abs(c), Math.abs(s)),
        h = 10 + 5 * Math.sin(i * 5) + 3 * Math.cos(i * 3);
      const x = r * c,
        z = r * s;

      for (let j = 0; j < 5; j++)
        b.rod(
          [0x7d3430, 0xad4830, 0xca6335, 0xe08548, 0xffb96b][j],
          [x, h * j * 0.28 - 1, z],
          [x, h * (j + 1) * 0.28 - 0.85, z],
          6.8 - j * 0.48,
          6.3 - j * 0.48,
        );
    }
  const m = b.mesh();
  grain(m.material, 0.26);
  const previous = m.material.onBeforeCompile;
  m.material.onBeforeCompile = (shader, renderer) => {
    previous.call(m.material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <fog_fragment>",
      `
   #ifdef USE_FOG
   gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,.87*smoothstep(8.,77.,vFogDepth));
   #endif
   `,
    );
  };
  return m;
}
