import * as T from "three";

// Each instance gets a row of bone matrices. The exported mesh is in bind space
// with identity bindMatrix and two nonzero joint weights at most per vertex.
export function skinBatch(
  geometry: T.BufferGeometry,
  joints: number,
  capacity: number,
  ears = false,
) {
  const data = new Float32Array(joints * 16 * capacity);
  const palette = new T.DataTexture(
    data,
    joints * 4,
    capacity,
    T.RGBAFormat,
    T.FloatType,
  );
  const material = new T.MeshLambertMaterial({ vertexColors: true });
  if (ears) material.userData.skinnedEars = true;
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  for (const shaderMaterial of [material, depth]) {
    shaderMaterial.customProgramCacheKey = () => "fawn-skin-v1";
    shaderMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.herdBones = { value: palette };
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <skinning_pars_vertex>",
          `
          uniform highp sampler2D herdBones;
          attribute vec4 skinIndex;
          attribute vec4 skinWeight;
          mat4 joint(float id) {
            ivec2 p = ivec2(int(id)*4, gl_InstanceID);
            return mat4(texelFetch(herdBones,p,0), texelFetch(herdBones,p+ivec2(1,0),0),
              texelFetch(herdBones,p+ivec2(2,0),0), texelFetch(herdBones,p+ivec2(3,0),0));
          }`,
        )
        .replace(
          "#include <skinbase_vertex>",
          "mat4 pose = joint(skinIndex.x)*skinWeight.x + joint(skinIndex.y)*skinWeight.y;",
        )
        .replace(
          "#include <skinnormal_vertex>",
          "objectNormal = mat3(pose) * objectNormal;",
        )
        .replace(
          "#include <skinning_vertex>",
          "transformed = (pose * vec4(transformed,1.)).xyz;",
        );
    };
  }
  const batch = new T.InstancedMesh(geometry, material, capacity);
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  batch.customDepthMaterial = depth;
  batch.count = 0;
  batch.frustumCulled = false;
  batch.castShadow = true;
  batch.addEventListener("dispose", () => {
    palette.dispose();
    depth.dispose();
  });
  return {
    batch,
    append(world: T.Matrix4, skeleton: T.Skeleton, tint?: T.Color) {
      const idx = batch.count++;
      data.set(skeleton.boneMatrices, idx * joints * 16);
      batch.setMatrixAt(idx, world);
      if (tint) {
        batch.setColorAt(idx, tint);
        if (batch.instanceColor)
          batch.instanceColor.setUsage(T.DynamicDrawUsage);
      }
    },
    flush() {
      batch.visible = batch.count > 0;
      if (!batch.visible) return;
      palette.needsUpdate = true;
      batch.instanceMatrix.clearUpdateRanges();
      batch.instanceMatrix.addUpdateRange(0, batch.count * 16);
      batch.instanceMatrix.needsUpdate = true;
      if (batch.instanceColor) {
        batch.instanceColor.clearUpdateRanges();
        batch.instanceColor.addUpdateRange(0, batch.count * 3);
        batch.instanceColor.needsUpdate = true;
      }
    },
  };
}
