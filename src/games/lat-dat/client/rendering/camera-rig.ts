import * as T from "three";
import { lookDirection } from "../../logic/math";

const DISTANCE = 4.6;
const HEIGHT = 0.55;

/**
 * Third-person orbit around the doll's chest. The look angles are the same ones sent to the host,
 * so looking up raises the arms. The boom shortens instantly when level geometry is in the way
 * and eases back out afterwards.
 */
export function cameraRig(camera: T.PerspectiveCamera, solids: () => T.Object3D[]) {
  const focus = new T.Vector3();
  const ray = new T.Raycaster();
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
      ray.set(focus, back);
      ray.far = DISTANCE;
      const hit = ray.intersectObjects(solids(), true)[0];
      const want = hit ? Math.max(0.6, hit.distance - 0.3) : DISTANCE;
      boom = want < boom ? want : boom + (want - boom) * (1 - Math.exp(-dt * 4));
      camera.position.copy(focus).addScaledVector(back, boom);
      camera.lookAt(focus.x + d.x, focus.y + d.y, focus.z + d.z);
    },
  };
}
