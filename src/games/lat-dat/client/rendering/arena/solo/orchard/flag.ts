import * as T from "three";
import { FARMHOUSE } from "../../../../../logic/solo/maps/orchard";

// The hoist stays on the pole. Both faces use the cloth UVs so the star
// follows each fold without separate geometry, textures or CPU cloth updates.
export function porchFlag() {
  const clock = { value: 0 };
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { clock, red: { value: new T.Color("#e52219") }, gold: { value: new T.Color("#ffdf21") } },
    vertexShader: `
      uniform float clock;
      varying vec2 cloth;
      varying float light;
      void main() {
        cloth = uv;
        float u = uv.x;
        float phase = 7.8 * u - 4.1 * clock + 0.75 * uv.y;
        float flutter = 1.9 * phase + 1.6 * uv.y + 1.2 * clock;
        float gust = 0.8 + 0.2 * sin(clock * 1.35);
        vec3 p = position;
        p.z += u * gust * (0.19 * sin(phase) + 0.053 * sin(flutter));
        p.y += u * (0.065 * sin(phase - 1.2) - 0.095 * u);
        p.x -= u * (0.055 + 0.025 * sin(flutter));
        light = 0.94 + gust * (0.14 * cos(phase) + 0.045 * u * cos(flutter));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 red, gold;
      varying vec2 cloth;
      varying float light;
      void main() {
        vec2 p = (cloth - 0.5) * vec2(1.5, 1.0);
        // Fold the five identical sectors onto the edge of a single point.
        float a = abs(mod(atan(p.x, p.y) + 0.628319, 1.256637) - 0.628319);
        float edge = length(p) * sin(a + 0.314159) - 0.3 * 0.309017;
        float aa = max(fwidth(edge) * 0.55, 0.0001);
        gl_FragColor = vec4(mix(gold, red, smoothstep(-aa, aa, edge)) * light, 1.);
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(1.86, 1.24, 20, 6), material);
  mesh.position.set(FARMHOUSE[0] - 2.83, 5.91, FARMHOUSE[1] + 3.45);
  return { mesh, update(time: number) { clock.value = time; } };
}
