import { activePose, bones, poseCenter, type Body } from "../../logic/doll";
import { wall, type Point } from "../../logic/maps/world";
import { cameraPadding } from "../../logic/sight";

// Sweep a volume instead of a single line. At a grazing angle the centre
// can still be in front of a wall while the near plane already cuts through it.
export function cameraReach(
  from: Point,
  direction: Point,
  mapId?: Body["mapId"],
) {
  // Stop a little before the wall so the near plane and animated silhouette
  // do not visually slice through thin panels at grazing angles.
  return Math.max(0, wall(from, direction, cameraPadding, mapId) - 0.035);
}

const up = { x: 0, y: 1, z: 0 };

function focus(body: Body, painting: boolean) {
  const scale = body.scale ?? 1;
  const center = {
    x: body.x,
    y: (body.y ?? 0) + poseCenter(activePose(body), scale),
    z: body.z,
  };
  const ceiling = wall(center, up, cameraPadding, body.mapId);
  if (ceiling === 0) {
    // An asymmetric pose can wrap around a ledge. Use an actual body point
    // rather than starting the camera inside the ledge.
    const head = bones(body)[0];
    return { x: head.x, y: head.y, z: head.z };
  }
  if (!painting)
    center.y += Math.max(0, Math.min(0.24 * scale, ceiling - 0.003));
  return center;
}

/** Unit vector from the doll back toward the camera for a view direction. */
function orbit(look: { yaw: number; pitch: number }) {
  return {
    x: -Math.sin(look.yaw) * Math.cos(look.pitch),
    y: -Math.sin(look.pitch),
    z: Math.cos(look.yaw) * Math.cos(look.pitch),
  };
}

/** Keep the requested orbit angle while retracting to the first solid. */
export function dollCamera(
  body: Body,
  look: { yaw: number; pitch: number; zoom: number; painting: boolean },
) {
  const center = focus(body, look.painting);
  const back = orbit(look);
  const reach = Math.min(look.zoom, cameraReach(center, back, body.mapId));
  return { center, back, reach };
}
