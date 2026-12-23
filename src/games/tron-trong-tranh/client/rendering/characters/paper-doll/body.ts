import { contactShadow } from "./contact-shadow";
import { surfacePaint } from "../../../painting/surface-paint";
import { activePose, bodyScale, dollScale } from "../../../../logic/doll";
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
  const material = new T.MeshStandardMaterial({ map, roughness: 0.72 });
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
          "float edge = 1.0 - smoothstep(0.0, 0.78, facing);",
          "float underside = smoothstep(0.08, 1.0, -normal.y);",
          "float shade = (1.0 - 0.16 * edge - 0.12 * underside) * vCavity;",
          "float lum = dot(outgoingLight, vec3(0.299, 0.587, 0.114));",
          "vec3 neutralLight = mix(outgoingLight, vec3(lum), 0.68);",
          "vec3 clay = (min(neutralLight, vec3(1.0)) * 0.44 + vec3(0.55)) * vec3(0.985, 0.975, 0.955);",
          "outgoingLight = mix(clay, diffuseColor.rgb, diffuseColor.a) * shade;",
          "diffuseColor.a = 1.;",
          "#include <opaque_fragment>",
        ].join("\n"),
      );
  };
  const group = new T.Group();
  group.scale.setScalar(dollScale);
  const mesh = new T.Mesh(models.get(0), material);
  // Only the short contact shadow should give away the doll's position.
  // Keep the solid doll mesh IN the GTAO depth/normal pass so background props
  // never bleed X-ray ambient occlusion lines through the character on High tier!
  mesh.receiveShadow = true;
  const rim = new T.Mesh(
    mesh.geometry,
    new T.MeshBasicMaterial({
      color: 0xffc842,
      side: T.BackSide,
      depthTest: true,
    }),
  );
  rim.userData.skipAmbientOcclusion = true;
  rim.scale.setScalar(1.044);
  rim.position.y = -0.02;
  rim.renderOrder = -1;
  group.add(mesh, rim);
  const walk = stride(mesh);
  const shadow = contactShadow(group);

  function update(p: Body, skin: string, highlight: boolean, moving = false) {
    const pose = activePose(p);
    mesh.geometry = rim.geometry = models.get(pose);
    group.scale.setScalar(bodyScale(p));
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
