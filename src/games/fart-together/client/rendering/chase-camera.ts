import * as T from "three";
import { sampleRiver } from "../../logic/course";
import type { CourseData, FartTogetherView } from "../../logic/types";
import { WORLD_SCALE } from "./lighting";

export type CameraPreset = "chase" | "high";

export type ChaseCameraController = {
  update(view: FartTogetherView, course: CourseData, dt: number, preset: CameraPreset, shakeAmount: number): void;
  reset(): void;
};

/**
 * Third-person chase camera behind the circular raft, smoothly aligned to the river flow direction
 * (never violently spinning with `raft.angle`, so the crew stays oriented even when the raft spins!).
 */
export function createChaseCamera(camera: T.PerspectiveCamera): ChaseCameraController {
  let ready = false;
  const smoothPos = new T.Vector3();
  const smoothLook = new T.Vector3();
  let smoothDirX = 0;
  let smoothDirZ = -1;
  let currentFov = 56;

  return {
    reset() {
      ready = false;
    },
    update(view, course, dt, preset, shakeAmount) {
      const rx = view.raft.x * WORLD_SCALE;
      const rz = view.raft.y * WORLD_SCALE;

      // Follow the river's smooth tangent ahead of the raft so turns feel cinematic & natural
      const sample = sampleRiver(course, view.raft.x, view.raft.y);
      const targetDirX = sample.tangentX;
      const targetDirZ = sample.tangentY;

      if (!ready || Math.hypot(rx - smoothPos.x, rz - smoothPos.z) > 45) {
        smoothDirX = targetDirX;
        smoothDirZ = targetDirZ;
      } else {
        const dirEase = 1 - Math.exp(-2.8 * Math.max(dt, 1 / 60));
        smoothDirX += (targetDirX - smoothDirX) * dirEase;
        smoothDirZ += (targetDirZ - smoothDirZ) * dirEase;
        const len = Math.max(1e-4, Math.hypot(smoothDirX, smoothDirZ));
        smoothDirX /= len;
        smoothDirZ /= len;
      }

      // Third-person chase offsets (meters)
      const backDist = preset === "high" ? 10.5 : 12.2;
      const height = preset === "high" ? 14.5 : 8.4;
      const lookAhead = preset === "high" ? 4.8 : 7.6;

      // Add subtle speed push forward when racing fast
      const velX = view.raft.vx * WORLD_SCALE;
      const velZ = view.raft.vy * WORLD_SCALE;
      const speed = Math.hypot(velX, velZ);

      const desiredPosX = rx - smoothDirX * (backDist + Math.min(1.6, speed * 0.08));
      const desiredPosY = height;
      const desiredPosZ = rz - smoothDirZ * (backDist + Math.min(1.6, speed * 0.08));

      const desiredLookX = rx + smoothDirX * lookAhead + velX * 0.14;
      const desiredLookY = 0.75;
      const desiredLookZ = rz + smoothDirZ * lookAhead + velZ * 0.14;

      if (!ready) {
        smoothPos.set(desiredPosX, desiredPosY, desiredPosZ);
        smoothLook.set(desiredLookX, desiredLookY, desiredLookZ);
        ready = true;
      } else {
        const posEase = 1 - Math.exp(-6.5 * Math.max(dt, 1 / 60));
        smoothPos.x += (desiredPosX - smoothPos.x) * posEase;
        smoothPos.y += (desiredPosY - smoothPos.y) * posEase;
        smoothPos.z += (desiredPosZ - smoothPos.z) * posEase;

        const lookEase = 1 - Math.exp(-8.5 * Math.max(dt, 1 / 60));
        smoothLook.x += (desiredLookX - smoothLook.x) * lookEase;
        smoothLook.y += (desiredLookY - smoothLook.y) * lookEase;
        smoothLook.z += (desiredLookZ - smoothLook.z) * lookEase;
      }

      // Dynamic FOV excitement on turbo / fast speed
      const targetFov = (preset === "high" ? 52 : 56) + (view.raft.turboTime > 0 ? 6 : Math.min(4.5, speed * 0.25));
      currentFov += (targetFov - currentFov) * Math.min(1, dt * 6);
      if (Math.abs(camera.fov - currentFov) > 0.05) {
        camera.fov = currentFov;
        camera.updateProjectionMatrix();
      }

      // Camera shake impulse
      const shake = shakeAmount * 0.42;
      const sx = shake > 0.01 ? (Math.random() - 0.5) * shake : 0;
      const sy = shake > 0.01 ? (Math.random() - 0.5) * shake : 0;

      camera.position.set(smoothPos.x + sx, smoothPos.y + sy, smoothPos.z);
      camera.lookAt(smoothLook);
    },
  };
}
