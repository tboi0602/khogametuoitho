import { shapes } from "../../shapes";
import type { MapId } from "../../../../logic/maps";
export function cliffs(map: MapId) {
  const b = shapes();
  for (let i = 0; i < 78; i++) {
    const a = (2 * Math.PI * i) / 78,
      c = Math.cos(a),
      s = Math.sin(a),
      r = 51 / Math.max(Math.abs(c), Math.abs(s)),
      h = 10 + 5 * Math.sin(i * 5) + 3 * Math.cos(i * 3);
    const x = r * c,
      z = r * s;
    if (map === "canyon") {
      for (let j = 0; j < 5; j++)
        b.rod(
          [0x7d3430, 0xad4830, 0xca6335, 0xe08548, 0xffb96b][j],
          [x, h * j * 0.28 - 1, z],
          [x, h * (j + 1) * 0.28 - 0.85, z],
          6.8 - j * 0.48,
          6.3 - j * 0.48,
        );
      continue;
    }
    if (map === "cove") {
      b.lobe(0x669984, x, h * 0.1, z, 14, h * 0.78, 11, i, true);
      b.lobe(0x5eae52, x, h * 0.4, z, 11, h * 0.33, 10, i, true);
      continue;
    }
    b.lobe(0x697c97, x * 1.27, 2, z * 1.27, 28, 26 + 2 * h, 24, i, true);
    b.lobe(i % 2 ? 0x706d79 : 0x908886, x, h * 0.32, z, 10, h * 1.41, 11, i);
    b.lobe(0x686679, x * 0.97, h * 0.18, z * 0.97, 9, h * 0.94, 8, i + 2, true);
    b.lobe(
      map === "snow" ? 0xf0f7ff : map === "glow" ? 0x357a77 : 0x6d9343,
      x,
      h * 0.94,
      z,
      8,
      1.74,
      8,
      i,
      true,
    );
  }
  const m = b.mesh();
  m.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <fog_fragment>",
      `
   #ifdef USE_FOG
   gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,.72*smoothstep(16.,94.,vFogDepth));
   #endif
   `,
    );
  };
  return m;
}
