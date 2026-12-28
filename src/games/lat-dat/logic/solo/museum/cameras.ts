import type { MuseumSpec } from "../maps/museum";

export const CAMERA_RANGE = 6.5;
export const CAMERA_ARC = 0.5;

export function cameraMounts(spec: MuseumSpec) {
  return spec.artworks.map(({ at, viewAt, id, room, kind }) => {
    const yaw = Math.atan2(viewAt[0] - at[0], viewAt[2] - at[2]) + (kind === "artifact" ? Math.PI / 2 : 0);
    const offset = kind === "painting" ? 0.26 : -2.8;
    return {
      id, yaw, room, floor: viewAt[1],
      x: at[0] + Math.sin(yaw) * offset, y: viewAt[1] + 3.72, z: at[2] + Math.cos(yaw) * offset,
    };
  });
}

export type Mount = ReturnType<typeof cameraMounts>[number];
export const sweepYaw = (mount: Mount, time: number) =>
  mount.yaw + 1.14 * Math.sin(time * 0.56 + mount.id * 2.4);
