import { compactGround } from "./terrain/ground";
import * as T from "three";
import { pathDistance, relief } from "../../../logic/landforms";
import type { MapId } from "../../../logic/maps";
import { depth } from "../../../logic/water";

// Shared shoreline samples keep the transparent surface separate from the solid bed.
export function basin(
  ground: number,
  tint: number,
  sand: number,
  map: MapId = "oak",
) {
  const bed = new T.PlaneGeometry(110, 110, 220, 220).rotateX(-Math.PI / 2);
  const position = bed.getAttribute("position");
  const colors = [],
    waterColors = [],
    indices: number[] = [],
    levels: number[] = [],
    detail: number[] = [];
  const green = new T.Color(ground),
    bank = new T.Color(sand),
    deep = new T.Color(tint).multiplyScalar(0.48);
  const c = new T.Color(),
    foam = new T.Color(0xd1fff5),
    trail = new T.Color(
      map === "snow"
        ? 0xa5c6da
        : map === "glow"
          ? 0x75698e
          : map === "canyon"
            ? 0xb76137
            : map === "cove"
              ? 0xf8dd97
              : map === "mangrove"
                ? 0x9c825c
                : 0xb78252,
    );
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i),
      d = depth({ x, z }, map),
      y = relief({ x, z }, map),
      path = pathDistance(x, z, map);
    detail.push(
      d || y || Number(map === "oak" ? Math.abs(x) <= 6 : Math.abs(path) < 0.6),
    );
    levels.push(d);
    position.setY(i, y - d);
    c.copy(green)
      .lerp(bank, Math.min(1, d * 60))
      .multiplyScalar(1 - 0.52 * d);
    if (!d) {
      const w = 1 - T.MathUtils.smoothstep(path, -0.32, 0.31);
      c.lerp(trail, w).multiplyScalar(
        0.98 +
          0.103 * Math.sin(x * 0.83 + z * 0.49) +
          0.068 * Math.sin(z * 3.91 - x * 2.72),
      );
    }
    colors.push(c.r, c.g, c.b);
    c.setHex(0x98eee2).lerp(deep, Math.min(1, d * 1.33));
    c.lerp(foam, 0.72 * (1 - T.MathUtils.smoothstep(d, 0, 0.175)));
    waterColors.push(c.r, c.g, c.b, Math.min(1, d * 20) * (0.43 + 0.42 * d));
  }
  bed.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  bed.computeVertexNormals();
  const floor = new T.Mesh(
    bed,
    new T.MeshLambertMaterial({ vertexColors: true }),
  );
  floor.receiveShadow = true;
  const surface = new T.BufferGeometry();
  const flat = position.clone();
  for (let i = 0; i < flat.count; i++) flat.setY(i, 0.034);
  const src = bed.index!.array;
  for (let i = 0; i < src.length; i += 3) {
    const a = src[i],
      b = src[i + 1],
      c = src[i + 2];
    if (levels[a] || levels[b] || levels[c]) indices.push(a, b, c);
  }
  surface.setAttribute("position", flat);
  surface.setAttribute("color", new T.Float32BufferAttribute(waterColors, 4));
  compactGround(bed, detail);
  surface.setIndex(indices);
  surface.computeVertexNormals();
  const clock = { value: 0 };
  const mat = new T.MeshPhongMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    shininess: 48,
    specular: 0x87d7ef,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.waveTime = clock;
    shader.vertexShader =
      "varying float crest;uniform float waveTime;\n" +
      shader.vertexShader
        .replace(
          "#include <beginnormal_vertex>",
          `
   float a=position.x*2.1+waveTime*1.8;
   float b=position.z*3.2-waveTime*1.4;
   vec3 objectNormal=normalize(vec3(-.055*cos(a),1.,-.067*cos(b)));
  `,
        )
        .replace(
          "#include <begin_vertex>",
          `crest=smoothstep(.84,1.,sin(a*.35+b));vec3 transformed=position+vec3(0.,.011*sin(a)+.009*sin(b),0.);`,
        );
    shader.fragmentShader =
      "varying float crest;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
    outgoingLight+=vec3(.082,.13,.13)*crest;
    float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
    #ifdef USE_FOG
      outgoingLight=mix(outgoingLight,mix(fogColor,vec3(.14,.48,.79),abs(normal.y)*.34),edge*.63);
    #endif
    #include <opaque_fragment>
  `,
      );
  };
  const sheet = new T.Mesh(surface, mat);
  sheet.renderOrder = 1;
  return { floor, sheet, clock };
}
