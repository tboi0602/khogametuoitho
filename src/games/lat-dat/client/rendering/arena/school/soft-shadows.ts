import * as T from "three";
import type { Quality } from "../../quality";

const shadowTierUniform = { value: 1 };

export function setSchoolShadowTier(quality: Quality) {
  shadowTierUniform.value = quality === "low" ? 0 : quality === "medium" ? 1 : 2;
}

const SOFT_TAP_HELPER = `
\tuniform float uSchoolShadowTier;
\tfloat schoolSoftTap( sampler2D shadowMap, vec2 shadowMapSize, vec2 texelSize, vec2 suv, float cz ) {
\t\tvec2 f = fract( suv * shadowMapSize + 0.5 );
\t\tvec2 base = suv - f * texelSize;
\t\tfloat lb = texture2DCompare( shadowMap, base, cz );
\t\tfloat rb = texture2DCompare( shadowMap, base + vec2( texelSize.x, 0.0 ), cz );
\t\tfloat lt = texture2DCompare( shadowMap, base + vec2( 0.0, texelSize.y ), cz );
\t\tfloat rt = texture2DCompare( shadowMap, base + texelSize, cz );
\t\treturn mix( mix( lb, rb, f.x ), mix( lt, rt, f.x ), f.y );
\t}
`;

const SOFT_PCF_BLOCK = `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
\t\t\tvec2 texelSize = vec2( 1.0 ) / shadowMapSize;
\t\t\tvec2 sc = shadowCoord.xy;
\t\t\tfloat cz = shadowCoord.z;
\t\t\t// Quality-tiered off-axis bilinear penumbra (4 / 8 / 12 lookups instead of 20)
\t\t\t// keeps sunlight patches on yellow stucco smooth with zero square stair-steps!
\t\t\tfloat r = max( 0.85, shadowRadius ) * 0.78;
\t\t\tif ( uSchoolShadowTier < 0.5 ) {
\t\t\t\tshadow = schoolSoftTap( shadowMap, shadowMapSize, texelSize, sc, cz );
\t\t\t} else if ( uSchoolShadowTier < 1.5 ) {
\t\t\t\tvec2 d = vec2( 0.8480, 0.5299 ) * r * 0.62 * texelSize;
\t\t\t\tshadow = (
\t\t\t\t\tschoolSoftTap( shadowMap, shadowMapSize, texelSize, sc + d, cz ) +
\t\t\t\t\tschoolSoftTap( shadowMap, shadowMapSize, texelSize, sc - d, cz )
\t\t\t\t) * 0.5;
\t\t\t} else {
\t\t\t\tvec2 t1 = vec2( 0.9272, 0.3746 ) * r * texelSize;
\t\t\t\tvec2 t2 = vec2( -0.7880, 0.6157 ) * r * texelSize;
\t\t\t\tvec2 t3 = vec2( -0.1392, -0.9903 ) * r * texelSize;
\t\t\t\tshadow = (
\t\t\t\t\tschoolSoftTap( shadowMap, shadowMapSize, texelSize, sc + t1, cz ) +
\t\t\t\t\tschoolSoftTap( shadowMap, shadowMapSize, texelSize, sc + t2, cz ) +
\t\t\t\t\tschoolSoftTap( shadowMap, shadowMapSize, texelSize, sc + t3, cz )
\t\t\t\t) * 0.3333333;
\t\t\t}
\t\t#elif defined( SHADOWMAP_TYPE_VSM )`;

export function buildSoftShadowChunk(source = T.ShaderChunk.shadowmap_pars_fragment) {
  const fnAnchor = "float getShadow(";
  const fnIdx = source.indexOf(fnAnchor);
  const start = source.indexOf("#elif defined( SHADOWMAP_TYPE_PCF_SOFT )");
  const end = source.indexOf("#elif defined( SHADOWMAP_TYPE_VSM )");
  if (fnIdx < 0 || start < 0 || end <= start) return null;
  const withPcf =
    source.slice(0, start) + SOFT_PCF_BLOCK + source.slice(end + "#elif defined( SHADOWMAP_TYPE_VSM )".length);
  const helperIdx = withPcf.indexOf(fnAnchor);
  return withPcf.slice(0, helperIdx) + SOFT_TAP_HELPER + "\t" + withPcf.slice(helperIdx);
}

const patchedChunk = buildSoftShadowChunk();
const boundMaterials = new WeakSet<T.Material>();

/**
 * Replaces Three.js's tight axis-aligned PCF_SOFT filter on school campus materials
 * with a quality-tiered off-axis bilinear penumbra (4 / 8 / 12 taps via shared uniform)
 * so sunlight patches stay smooth without shader recompiles or heavy 20-tap fillrate cost.
 */
export function softenCampusShadows<M extends T.Material>(material: M): M {
  if (!patchedChunk || boundMaterials.has(material)) return material;
  boundMaterials.add(material);
  const prevCompile = material.onBeforeCompile.bind(material);
  const prevKey = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => prevKey() + "-school-soft-shadow-v2";
  material.onBeforeCompile = (shader, gl) => {
    prevCompile(shader, gl);
    shader.uniforms.uSchoolShadowTier = shadowTierUniform;
    shader.fragmentShader = shader.fragmentShader.replace("#include <shadowmap_pars_fragment>", patchedChunk);
  };
  return material;
}
