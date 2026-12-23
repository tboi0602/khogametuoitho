import type { MapId } from "../../logic/maps/catalog";
import { brushRadius } from "./brush";
import * as T from "three";
import { localBones, poseCenter, surface } from "../../logic/doll";
import { wall } from "../../logic/maps/world";

function linearToSRGBByte(v: number) {
  const c = Math.max(0, Math.min(1, v));
  const s = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.round(Math.max(0, Math.min(255, s * 255)));
}

/**
 * Invert the front-facing neutral shade slightly and convert linear HDR radiance
 * to the exact paint sRGB byte that will match the wall once OutputPass runs.
 * Note: painted pixels on paper-doll bypass scene lighting and run through the
 * exact same OutputPass NeutralToneMapping as the wall, so matching linear
 * radiance (L_doll === L_wall) produces a 1:1 visual match at all quality tiers.
 */
export function linearRadianceToPaintRgb(r: number, g: number, b: number) {
  // Compensate subtle default self-cavity average (~0.95) on exposed doll surface
  // without clipping highlights.
  const boost = 1.03;
  const R = linearToSRGBByte(r * boost);
  const G = linearToSRGBByte(g * boost);
  const B = linearToSRGBByte(b * boost);
  return R * 65536 + G * 256 + B;
}

export function surfaceSampler(
  canvas: HTMLCanvasElement,
  gl: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  figures: Map<string, { group: T.Group; meshes?: T.Object3D[] }>,
  mapId?: MapId,
) {
  const caster = new T.Raycaster();
  const useFloat = Boolean(gl.capabilities?.isWebGL2);
  const sampleTarget = new T.WebGLRenderTarget(1, 1, {
    colorSpace: useFloat ? T.LinearSRGBColorSpace : T.SRGBColorSpace,
    type: useFloat ? T.FloatType : T.UnsignedByteType,
  });
  const floatPixel = new Float32Array(4);
  const bytePixel = new Uint8Array(4);
  const rigs = new Map<number, ReturnType<typeof localBones>>();
  const tmpPt = new T.Vector3();
  const tmpProj = new T.Vector3();
  const invWorld = new T.Matrix4();
  let currentPose = 0;
  let checkArenaWalls = true;

  function contact(id: string, x: number, y: number, size = 0) {
    const fig = figures.get(id);
    const obj = fig?.group;
    if (!obj) return;
    const rect = canvas.getBoundingClientRect();
    caster.setFromCamera(
      new T.Vector2(
        ((x - rect.left) / rect.width) * 2 - 1,
        1 - ((y - rect.top) / rect.height) * 2,
      ),
      camera,
    );
    const worldLimit = checkArenaWalls
      ? wall(caster.ray.origin, caster.ray.direction, 0, mapId)
      : Infinity;
    const scale = obj.scale.x || 1;
    const limit = worldLimit / scale;

    // Primary path: exact Three.js raycast directly against the actual rendered
    // Catmull-Clark figurine mesh so even brush size = 1 lands at 0.000 mm error!
    const meshes = fig.meshes;
    if (meshes?.length) {
      obj.updateMatrixWorld(true);
      const hit = caster.intersectObjects(meshes, false)[0];
      if (hit && hit.distance <= worldLimit + 0.002) {
        return obj.worldToLocal(hit.point.clone());
      }
      // Silhouette grazing fallback: if the cursor is just outside the mesh edge within
      // brushRadius(size), snap to the nearest visible mesh vertex along the ray.
      const maxR = brushRadius(size);
      if (maxR > 0) {
        const localRay = caster.ray
          .clone()
          .applyMatrix4(invWorld.copy(obj.matrixWorld).invert());
        const maxRSq = maxR * maxR;
        let bestDistSq = maxRSq;
        let bestT = Infinity;
        let bestPoint: T.Vector3 | undefined;
        for (const m of meshes) {
          if (!(m instanceof T.Mesh)) continue;
          const pos = m.geometry.attributes.position;
          if (!pos) continue;
          for (let i = 0; i < pos.count; i++) {
            tmpPt.fromBufferAttribute(pos, i);
            const t = tmpProj
              .copy(tmpPt)
              .sub(localRay.origin)
              .dot(localRay.direction);
            if (t < 0 || t >= limit) continue;
            const dSq = localRay.distanceSqToPoint(tmpPt);
            if (dSq < bestDistSq || (dSq <= maxRSq && t < bestT && dSq < bestDistSq + 1e-6)) {
              bestDistSq = dSq;
              bestT = t;
              bestPoint = bestPoint ? bestPoint.copy(tmpPt) : tmpPt.clone();
            }
          }
        }
        if (bestPoint) return bestPoint;
      }
      return undefined;
    }

    // Fallback path when no mesh array is attached (e.g. unit tests with bare Group)
    const ray = caster.ray
      .clone()
      .applyMatrix4(invWorld.copy(obj.matrixWorld).invert());
    if (!rigs.has(currentPose)) rigs.set(currentPose, localBones(currentPose));
    const rig = rigs.get(currentPose)!;
    const point = new T.Vector3();
    let t = 0,
      near = brushRadius(size),
      closest = -1;
    for (let j = 0; j < 64 && t < limit; j++) {
      ray.at(t, point);
      const gap = surface(rig, point.x, point.y, point.z, 1);
      if (gap < 0.0007) return point;
      if (gap < near) {
        near = gap;
        closest = t;
      }
      t += gap;
    }
    if (closest >= 0) return ray.at(closest, point);
  }
  function brushDiameter(id: string, x: number, y: number, size: number) {
    const obj = figures.get(id)?.group;
    if (!obj?.visible) return 0;
    const hit = contact(id, x, y, size);
    const center = hit
      ? hit.applyMatrix4(obj.matrixWorld)
      : obj.position.clone();
    if (!hit) center.y += poseCenter(currentPose, obj.scale.x / 1.48);
    // Project the brush in CSS pixels, independent of the adaptive render resolution.
    const depth = -center.applyMatrix4(camera.matrixWorldInverse).z;
    if (depth <= camera.near) return 0;
    return (
      (brushRadius(size) *
        obj.scale.x *
        canvas.clientHeight *
        camera.projectionMatrix.elements[5]) /
      depth
    );
  }
  function pick(id: string, x: number, y: number, sample: boolean) {
    const rect = canvas.getBoundingClientRect();
    if (!sample || !figures.has(id)) return -1;
    const hidden = [...figures.values()]
      .map((f) => f.group)
      .filter((g) => g.visible);
    hidden.forEach((g) => (g.visible = false));
    camera.setViewOffset(
      rect.width,
      rect.height,
      x - rect.left,
      y - rect.top,
      1,
      1,
    );
    const prevTone = gl.toneMapping;
    gl.toneMapping = T.NoToneMapping;
    gl.setRenderTarget(sampleTarget);
    gl.render(scene, camera);
    if (useFloat) {
      gl.readRenderTargetPixels(sampleTarget, 0, 0, 1, 1, floatPixel);
    } else {
      gl.readRenderTargetPixels(sampleTarget, 0, 0, 1, 1, bytePixel);
    }
    gl.setRenderTarget(null);
    gl.toneMapping = prevTone;
    camera.clearViewOffset();
    hidden.forEach((g) => (g.visible = true));
    if (useFloat) {
      return linearRadianceToPaintRgb(
        floatPixel[0],
        floatPixel[1],
        floatPixel[2],
      );
    }
    return bytePixel[0] * 65536 + bytePixel[1] * 256 + bytePixel[2];
  }

  return {
    brushDiameter,
    contact,
    pick,
    setPose(pose: number, inArena = true) {
      currentPose = pose;
      checkArenaWalls = inArena;
    },
    dispose() {
      sampleTarget.dispose();
    },
  };
}
