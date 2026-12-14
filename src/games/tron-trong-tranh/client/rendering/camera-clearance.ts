import { bones, poseCenter, type Body } from "../../logic/doll";
import { wall, type Point } from "../../logic/maps/world";
import { cameraPadding, forward } from "../../logic/sight";

// Sweep a volume instead of a single line. At a grazing angle the centre
// can still be in front of a wall while the near plane already cuts through it.
export function cameraReach(
  from: Point,
  direction: Point,
  mapId?: Body["mapId"],
) {
  return Math.max(0, wall(from, direction, cameraPadding, mapId) - 0.002);
}

const up = { x: 0, y: 1, z: 0 };

function focus(body: Body, painting: boolean) {
  const center = {
    x: body.x,
    y: (body.y ?? 0) + poseCenter(body.crouch ? 1 : body.pose),
    z: body.z,
  };
  const ceiling = wall(center, up, cameraPadding, body.mapId);
  if (ceiling === 0) {
    // An asymmetric pose can wrap around a ledge. Use an actual body point
    // rather than starting the camera inside the ledge.
    const head = bones(body)[0];
    return { x: head.x, y: head.y, z: head.z };
  }
  if (!painting) center.y += Math.max(0, Math.min(0.17, ceiling - 0.003));
  return center;
}

export function dollCamera(
  body: Body,
  look: { yaw: number; pitch: number; zoom: number; painting: boolean },
) {
  const center = focus(body, look.painting);
  const f = forward(look);
  let back = { x: -f.x, y: -f.y, z: -f.z };
  let limit = cameraReach(center, back, body.mapId);
  if (limit < 0.48) {
    // Keep yaw while moving up over the character. A low ceiling needs a
    // different path, so only commit to the lift if it gives more room.
    const t = Math.min(1, (0.48 - limit) / 0.45);
    const lift = 0.985 * t * t * (3 - 2 * t);
    const pitch = -look.pitch + (Math.PI / 2 + look.pitch) * lift;
    const raised = {
      x: -Math.sin(look.yaw) * Math.cos(pitch),
      y: Math.sin(pitch),
      z: Math.cos(look.yaw) * Math.cos(pitch),
    };
    const room = cameraReach(center, raised, body.mapId);
    if (room > limit) {
      back = raised;
      limit = room;
    }
  }
  if (limit < 0.2) {
    // Trapped between two faces: retreat into free space, never enforce
    // a minimum zoom that would put the camera on the far side.
    const side = { x: Math.cos(look.yaw), y: 0, z: Math.sin(look.yaw) };
    for (const dir of [
      f,
      side,
      { x: -side.x, y: 0, z: -side.z },
      up,
      { x: 0, y: -1, z: 0 },
    ]) {
      const room = cameraReach(center, dir, body.mapId);
      if (room > limit) {
        limit = room;
        back = dir;
      }
      if (limit >= 0.6) break;
    }
  }
  return { center, back, reach: Math.min(look.zoom, limit) };
}
