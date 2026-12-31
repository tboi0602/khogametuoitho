import * as T from "three";
import { lookDirection } from "../../logic/math";
import type { ObstacleIndex } from "./obstacle-index";

// At the stage's 60 degree vertical FOV the standing doll fills about 30%
// of the view. Leave the arm reach, look angles and collider scale alone.
const DISTANCE = 6.25;
const HEIGHT = 0.55;
const FIRST_PERSON_LIFT = 0.62;

export type CameraView = "third" | "first";

export type FollowCameraOptions = {
  immediate?: boolean;
  distance?: number;
  height?: number;
  firstPersonLift?: number;
};

/**
 * Third-person / first-person orbit around the doll's chest. The look angles are the same ones
 * sent to the host, so looking up raises the arms. Pressing `1` switches to first-person eye view
 * and `3` returns to third-person follow.
 */
export function cameraRig(
  camera: T.PerspectiveCamera,
  fixed: ObstacleIndex,
  moving: T.Object3D,
  options?: FollowCameraOptions,
) {
  const origin = new T.Vector3();
  const ray = new T.Raycaster();
  const candidates: T.Object3D[] = [],
    hits: T.Intersection[] = [];
  const region = new T.Box3(),
    bounds = new T.Box3(),
    end = new T.Vector3();
  return followCamera(
    camera,
    (focus, back, side, up, distance) => {
      let want = distance;
      // One conservative broad phase for the whole bundle of five rays.
      end.copy(focus).addScaledVector(back, want);
      region.makeEmpty().expandByPoint(focus).expandByPoint(end).expandByScalar(0.16);
      candidates.length = 0;
      fixed.collect(region, candidates);
      moving.traverseVisible((object) => {
        if (!(object instanceof T.Mesh)) return;
        if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
        bounds.copy(object.geometry.boundingBox).applyMatrix4(object.matrixWorld);
        if (region.intersectsBox(bounds)) candidates.push(object);
      });
      const stepDir = new T.Vector3();
      for (const [x, y] of [
        [0, 0],
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, -1],
      ]) {
        if (x === 0 && y === 0) {
          origin.copy(focus);
        } else {
          // Verify the corner offset from focus doesn't cross through a thin wall before casting back!
          stepDir.copy(side).multiplyScalar(x).addScaledVector(up, y);
          const stepLen = stepDir.length();
          if (stepLen > 1e-4) {
            stepDir.divideScalar(stepLen);
            ray.set(focus, stepDir);
            ray.far = stepLen;
            hits.length = 0;
            const cornerHit = ray.intersectObjects(candidates, false, hits)[0];
            const safeStep = cornerHit ? Math.max(0, cornerHit.distance - 0.04) : stepLen;
            origin.copy(focus).addScaledVector(stepDir, safeStep);
          } else {
            origin.copy(focus);
          }
        }
        ray.set(origin, back);
        ray.far = want;
        hits.length = 0;
        const hit = ray.intersectObjects(candidates, false, hits)[0];
        if (hit) want = Math.max(0.05, hit.distance - 0.22);
      }
      return want;
    },
    options,
  );
}

type CameraLimit = (focus: T.Vector3, back: T.Vector3, side: T.Vector3, up: T.Vector3, distance: number) => number;

// Share framing and camera response even when the map has its own collision index.
export function followCamera(
  camera: T.PerspectiveCamera,
  limit: CameraLimit,
  options?: boolean | FollowCameraOptions,
) {
  const cfg: FollowCameraOptions = typeof options === "boolean" ? { immediate: options } : (options ?? {});
  const immediate = !!cfg.immediate;
  const distance = cfg.distance ?? DISTANCE;
  const height = cfg.height ?? HEIGHT;
  const firstPersonLift = cfg.firstPersonLift ?? FIRST_PERSON_LIFT;
  const focus = new T.Vector3();
  const side = new T.Vector3(),
    up = new T.Vector3();
  let boom = distance;
  let ready = false;
  let mode: CameraView = "third";

  return {
    reset() {
      ready = false;
      boom = mode === "first" ? 0 : distance;
    },
    view(): CameraView {
      return mode;
    },
    setView(next: CameraView) {
      if (mode === next) return;
      mode = next;
      boom = next === "first" ? 0 : distance;
      ready = false;
    },
    update(chest: { x: number; y: number; z: number }, yaw: number, pitch: number, dt: number) {
      const lift = mode === "first" ? firstPersonLift : height;
      const target = new T.Vector3(chest.x, chest.y + lift, chest.z);
      const followRate = mode === "first" ? 24 : 14;
      if (immediate || !ready || focus.distanceTo(target) > 6) focus.copy(target);
      else focus.lerp(target, 1 - Math.exp(-dt * followRate));
      ready = true;
      const d = lookDirection(yaw, pitch);
      if (mode === "first") {
        boom = 0;
        camera.position.copy(focus);
        camera.lookAt(focus.x + d.x, focus.y + d.y, focus.z + d.z);
        return 0;
      }
      const back = new T.Vector3(-d.x, -d.y, -d.z);
      side.set(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(0.13);
      up.crossVectors(back, side).normalize().multiplyScalar(0.09);
      const want = limit(focus, back, side, up, distance);
      boom = want < boom ? want : boom + (want - boom) * (1 - Math.exp(-dt * 4));
      camera.position.copy(focus).addScaledVector(back, boom);
      camera.lookAt(focus.x + d.x, focus.y + d.y, focus.z + d.z);
      return boom;
    },
  };
}
