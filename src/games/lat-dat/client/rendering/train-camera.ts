import * as T from "three";
import { CAR_WIDTH, ENGINE_Z, STORE_Z } from "../../logic/solo/maps/train";

export type FlightInput = { mx: number; mz: number; jump: boolean; crouch: boolean; sprint: boolean };

// Camera coordinates are local to the moving train. Remember only the last
// position of the local passenger, never a surviving player's pose.
export function trainCamera(camera: T.PerspectiveCamera) {
  // A reconnect during the countdown has no previous pose. Start over the middle car.
  let anchorX = 0, anchorZ = 0;
  const direction = new T.Vector3();
  const velocity = new T.Vector3();
  const { clamp } = T.MathUtils;
  let flying = false;
  return {
    track(p: { x: number; z: number }) {
      anchorX = clamp(p.x, -CAR_WIDTH / 2, CAR_WIDTH / 2);
      anchorZ = clamp(p.z, STORE_Z, ENGINE_Z - 5);
      const wasFlying = flying;
      flying = false;
      return wasFlying;
    },
    fly(look: { yaw: number; pitch: number }, input: FlightInput | undefined, dt: number) {
      const sx = Math.sin(look.yaw), cz = Math.cos(look.yaw);
      if (!flying) {
        // Start in front of the smokestack, clear of the cab roof.
        const z = Math.min(ENGINE_Z, anchorZ - 8 * cz);
        camera.position.set(anchorX - 8 * sx, 5.7 + Math.max(0, z - ENGINE_Z + 2), z);
        flying = true;
      }
      if (input) {
        // Keep WASD level while looking down. Space and Z control altitude.
        const { mx, mz, jump, crouch, sprint } = input;
        velocity.set(mz * sx - mx * cz, Number(jump) - Number(crouch), mz * cz + mx * sx);
        camera.position.addScaledVector(velocity.normalize(), dt * (sprint ? 18 : 8));
        const p = camera.position;
        p.x = clamp(p.x, -32, 32);
        p.y = clamp(p.y, 0.45, 26);
        p.z = clamp(p.z, STORE_Z - 26, ENGINE_Z + 32);
      }
      const horizontal = Math.cos(look.pitch);
      direction.set(sx * horizontal, Math.sin(look.pitch), cz * horizontal);
      camera.lookAt(direction.add(camera.position));
    },
  };
}
