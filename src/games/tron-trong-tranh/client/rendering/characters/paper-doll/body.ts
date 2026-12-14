import { contactShadow } from "./contact-shadow";
import { surfacePaint } from "../../../painting/surface-paint";
import { dollScale } from "../../../../logic/doll";
import { stride } from "./gait";

import * as T from "three";
import type { Body } from "../../../../logic/doll";
import { side, rows } from "../../../../logic/paint/skin";
import { shapes } from "./surface";
export function makeDoll(models = shapes()) {
  const paint = surfacePaint(models.get);
  const pixels = paint.data;
  const map = new T.DataTexture(pixels, side, rows * 6);
  map.colorSpace = T.SRGBColorSpace;
  map.minFilter = map.magFilter = T.LinearFilter;
  const material = new T.MeshStandardMaterial({ map, roughness: 1 });
  // The middle of a painted patch preserves the eyedropper colour.
  material.onBeforeCompile = (shader) => {
    // With MSAA the pixel centre may lie outside the covered triangle.
    // Interpolate inside it so that the sampler never crosses a UV island.
    const centroid = (chunk: string) =>
      chunk.replace("varying vec2 vMapUv;", "centroid varying vec2 vMapUv;");
    shader.vertexShader = shader.vertexShader.replace(
      "#include <uv_pars_vertex>",
      centroid(T.ShaderChunk.uv_pars_vertex),
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <uv_pars_fragment>",
      centroid(T.ShaderChunk.uv_pars_fragment),
    );

    shader.vertexShader =
      "attribute float occlusion; varying float vCavity;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvCavity = occlusion;",
      );
    shader.fragmentShader =
      "varying float vCavity;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        [
          "float facing = clamp(dot(normal,normalize(vViewPosition)),0.0,1.0);",
          "float edge = 1.0 - smoothstep(0., 0.92, facing);",
          "float underside = smoothstep(0.04, 1.0, -normal.y);",
          "float shade = (1.0 - 0.38 * edge - 0.18 * underside) * vCavity;",
          "vec3 clay = min(outgoingLight, vec3(0.89,0.855,0.78)) * 0.58 + vec3(.27,.255,.219);",
          "outgoingLight = mix(clay, diffuseColor.rgb, diffuseColor.a) * shade;",
          "diffuseColor.a = 1.;",
          "#include <opaque_fragment>",
        ].join("\n"),
      );
  };
  const group = new T.Group();
  group.scale.setScalar(dollScale);
  const mesh = new T.Mesh(models.get(0), material);
  mesh.castShadow = mesh.receiveShadow = true;
  const rim = new T.Mesh(
    mesh.geometry,
    new T.MeshBasicMaterial({
      color: 0xffc842,
      side: T.BackSide,
      depthTest: true,
    }),
  );
  rim.scale.setScalar(1.044);
  rim.position.y = -0.02;
  rim.renderOrder = -1;
  group.add(mesh, rim);
  const walk = stride(mesh);
  const shadow = contactShadow(group);

  function update(p: Body, skin: string, highlight: boolean, moving = false) {
    mesh.geometry = rim.geometry = models.get(p.crouch ? 1 : p.pose);
    group.scale.setScalar(dollScale);
    group.position.set(p.x, p.y ?? 0, p.z);
    group.rotation.y = (p.turn * Math.PI) / 2;
    const active = walk(p, moving && !p.pose && !p.crouch);
    if (active) mesh.geometry = models.run(!!p.running);
    shadow(p, active ? mesh.morphTargetInfluences : undefined);
    rim.visible = highlight;
    if (paint.sync(skin)) map.needsUpdate = true;
  }
  return { group, meshes: [mesh], update, palette: paint.palette };
}
