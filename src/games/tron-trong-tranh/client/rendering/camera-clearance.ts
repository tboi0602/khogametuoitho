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
  // Stop a little before the wall so the near plane and animated silhouette
  // do not visually slice through thin panels at grazing angles.
  return Math.max(0, wall(from, direction, cameraPadding, mapId) - 0.035);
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

/** Unit vector from the doll back toward the camera for a view direction. */
function orbit(look: { yaw: number; pitch: number }) {
  return {
    x: -Math.sin(look.yaw) * Math.cos(look.pitch),
    y: -Math.sin(look.pitch),
    z: Math.cos(look.yaw) * Math.cos(look.pitch),
  };
}

/** The camera's usual near clip distance. */
export const nearPlane = 0.025;
/** Closest the near plane may come to the doll: half a body stays visible. */
const bodyDepth = 0.45;

/**
 * Third-person camera around a doll. The boom never shortens or swings: the
 * camera may pass through walls, and `near` is the clip distance that cuts
 * away whatever lies between the camera and the first wall behind the doll,
 * so the player always sees themselves from where they aimed.
 */
export function dollCamera(
  body: Body,
  look: { yaw: number; pitch: number; zoom: number; painting: boolean },
) {
  const center = focus(body, look.painting);
  const back = orbit(look);
  const reach = look.zoom;
  const open = cameraReach(center, back, body.mapId);
  const near = open < reach ? Math.min(reach - open + 0.03, reach - bodyDepth) : 0;
  return { center, back, reach, near: Math.max(nearPlane, near) };
}
