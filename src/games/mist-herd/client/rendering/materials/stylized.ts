import * as T from "three";
import { type Wind, breezeOffset } from "./wind";
// Compose with the cinematic dissolve rather than overriding its uniforms.
export function stylized(root: T.Object3D, wind: Wind) {
  const done = new Set<T.Material>();
  root.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    const m = obj.material;
    if (!(m instanceof T.MeshLambertMaterial) || done.has(m)) return;
    done.add(m);
    const original = m.onBeforeCompile,
      prior = m.customProgramCacheKey();
    const canopy = !!m.userData.leaves,
      sprig = m.userData.sprig ?? 0,
      ear = !!m.userData.ears;
    m.customProgramCacheKey = () =>
      prior + "wrap" + Number(canopy) + Number(ear) + Number(!!sprig);
    m.onBeforeCompile = (shader, renderer) => {
      original.call(m, shader, renderer);
      shader.uniforms.uWind = wind;
      const prefix = "varying float meadowHeight;\n";
      let move = "";
      if (canopy || sprig) {
        shader.uniforms.sprigWind = { value: sprig };
        move = "const bool canopyWind=" + canopy + ";" + breezeOffset;
      }
      if (ear)
        move =
          "float flick=sin(1.9*uWind+float(gl_InstanceID)*4.12);transformed.y+=smoothstep(.36,.68,abs(position.x))*.087*pow(max(flick,0.),12.)*sin(uWind*21.);";
      shader.vertexShader =
        prefix +
        (canopy || ear || sprig ? "uniform float uWind;\n" : "") +
        (canopy || sprig ? "uniform float sprigWind;\n" : "") +
        shader.vertexShader
          .replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\n" + move,
          )
          .replace(
            "#include <project_vertex>",
            "#include <project_vertex>\n meadowHeight=cameraPosition.y+(vec3(mvPosition.xyz*mat3(viewMatrix))).y;",
          );
      shader.fragmentShader =
        prefix +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
   float edge=1.-abs(dot(normal,normalize(vViewPosition)));
   outgoingLight+=diffuseColor.rgb*(.095+.18*edge*edge*edge);
   #ifdef USE_FOG
    outgoingLight=mix(outgoingLight,fogColor,.16*(1.-smoothstep(.0,4.,meadowHeight))*smoothstep(5.,36.,vFogDepth));
   #endif
   #include <opaque_fragment>
 `,
        );
    };
  });
}
