import * as T from "three";
import { lookDirection } from "../../logic/math";

// At the stage's 60 degree vertical FOV the standing doll fills about 30%
// of the view. Leave the arm reach, look angles and collider scale alone.
const DISTANCE = 6.25;
const HEIGHT = 0.55;

/**
 * Third-person orbit around the doll's chest. The look angles are the same ones sent to the host,
 * so looking up raises the arms. The boom shortens instantly when level geometry is in the way
 * and eases back out afterwards.
 */
export function cameraRig(camera: T.PerspectiveCamera, solids: T.Object3D[], moving: T.Object3D) {
  const focus = new T.Vector3();
  const origin = new T.Vector3(), side = new T.Vector3(), up = new T.Vector3();
  const ray = new T.Raycaster();
  const candidates: T.Object3D[] = [], hits: T.Intersection[] = [];
  const region = new T.Box3(), bounds = new T.Box3(), end = new T.Vector3();
  const fixed = solids.map(object => ({ object, box: new T.Box3().setFromObject(object) }));
  let boom = DISTANCE;
  let ready = false;
  return {
    update(chest: { x: number; y: number; z: number }, yaw: number, pitch: number, dt: number) {
      const target = new T.Vector3(chest.x, chest.y + HEIGHT, chest.z);
      if (!ready || focus.distanceTo(target) > 6) focus.copy(target);
      else focus.lerp(target, 1 - Math.exp(-dt * 14));
      ready = true;
      const d = lookDirection(yaw, pitch);
      const back = new T.Vector3(-d.x, -d.y, -d.z);
      side.set(Math.cos(yaw),0,-Math.sin(yaw)).multiplyScalar(0.13);
      up.crossVectors(back,side).normalize().multiplyScalar(0.09);
      let want = DISTANCE;
      // One conservative broad phase for the whole bundle of five rays.
      end.copy(focus).addScaledVector(back, want);
      region.makeEmpty().expandByPoint(focus).expandByPoint(end).expandByScalar(0.16);
      candidates.length = 0;
      for (const { object, box } of fixed) if (region.intersectsBox(box)) candidates.push(object);
      moving.traverseVisible(object => {
        if (!(object instanceof T.Mesh)) return;
        if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
        bounds.copy(object.geometry.boundingBox).applyMatrix4(object.matrixWorld);
        if (region.intersectsBox(bounds)) candidates.push(object);
      });
      for (const [x,y] of [[0,0],[1,1],[-1,1],[1,-1],[-1,-1]]) {
        origin.copy(focus).addScaledVector(side,x).addScaledVector(up,y);
        ray.set(origin,back);
        ray.far = want;
        hits.length = 0;
        const hit = ray.intersectObjects(candidates, false, hits)[0];
        if (hit) want = Math.max(0.45,hit.distance-0.2);
      }
      boom = want < boom ? want : boom + (want - boom) * (1 - Math.exp(-dt * 4));
      camera.position.copy(focus).addScaledVector(back, boom);
      camera.lookAt(focus.x + d.x, focus.y + d.y, focus.z + d.z);
    },
  };
}
