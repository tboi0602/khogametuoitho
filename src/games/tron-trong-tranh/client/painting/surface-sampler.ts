import type { MapId } from "../../logic/maps/catalog";
import { brushRadius } from "./brush";
import * as T from "three";
import { localBones, poseCenter, surface } from "../../logic/doll";
import { wall } from "../../logic/maps/world";
export function surfaceSampler(
  canvas: HTMLCanvasElement,
  gl: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  figures: Map<string, { group: T.Group }>,
  mapId?: MapId,
) {
  const caster = new T.Raycaster();
  const sampleTarget = new T.WebGLRenderTarget(1, 1, {
    colorSpace: T.SRGBColorSpace,
  });
  const samplePixel = new Uint8Array(4);
  const rigs = new Map<number, ReturnType<typeof localBones>>();
  let currentPose = 0;
  function contact(id: string, x: number, y: number, size = 0) {
    const obj = figures.get(id)?.group;
    if (!obj) return;
    const rect = canvas.getBoundingClientRect();
    caster.setFromCamera(
      new T.Vector2(
        ((x - rect.left) / rect.width) * 2 - 1,
        1 - ((y - rect.top) / rect.height) * 2,
      ),
      camera,
    );
    const limit =
      wall(caster.ray.origin, caster.ray.direction, 0, mapId) / obj.scale.x;
    const ray = caster.ray
      .clone()
      .applyMatrix4(obj.matrixWorld.clone().invert());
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
    // A brush grazing the silhouette can still cover the rim. Keep the point
    // on the cursor ray so only the overlapping part of the brush paints.
    if (closest >= 0) return ray.at(closest, point);
  }
  function brushDiameter(id: string, x: number, y: number, size: number) {
    const obj = figures.get(id)?.group;
    if (!obj?.visible) return 0;
    const hit = contact(id, x, y, size);
    const center = hit
      ? hit.applyMatrix4(obj.matrixWorld)
      : obj.position.clone();
    if (!hit) center.y += poseCenter(currentPose);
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
    gl.setRenderTarget(sampleTarget);
    gl.render(scene, camera);
    gl.readRenderTargetPixels(sampleTarget, 0, 0, 1, 1, samplePixel);
    gl.setRenderTarget(null);
    camera.clearViewOffset();
    hidden.forEach((g) => (g.visible = true));
    return samplePixel[0] * 65536 + samplePixel[1] * 256 + samplePixel[2];
  }

  return {
    brushDiameter,
    contact,
    pick,
    setPose(pose: number) {
      currentPose = pose;
    },
    dispose() {
      sampleTarget.dispose();
    },
  };
}
