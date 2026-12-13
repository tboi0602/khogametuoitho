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
