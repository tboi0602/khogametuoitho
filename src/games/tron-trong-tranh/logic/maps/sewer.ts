import { builder, type Paint } from "./builder";
import {
  buildSewerTunnels,
  cones,
  greenPipes,
  pallets,
  pipeBundles,
} from "./sewer/tunnels";
import {
  bridges,
  buildCanalAndLounge,
  canal,
  canalEnd,
  canalStones,
  neonLamps,
} from "./sewer/canal-lounge";

export {
  bridges,
  canal,
  canalEnd,
  canalStones,
  cones,
  greenPipes,
  neonLamps,
  pallets,
  pipeBundles,
};

export const sewerSize = {
  left: -18,
  right: 18,
  front: -15,
  back: 21,
  height: 6.4,
};

/**
 * Atmospheric Underground "Sewer" (Cống ngầm) matching the original Meccha Chameleon Sewer:
 * - Dark aged damp brown brickwork with semicircular vaulted brick archways
 * - Wet reflective muddy-brown sewage canal with concrete stepping stones & rusted bridges
 * - Giant curved rusty-brown & corrugated-green sewer pipes arching overhead
 * - Teal-strapped steel pipe bundles, burlap sandbag mounds, wooden pallet stacks & plank shack
 * - Colorful street graffiti murals on aged brick walls
 * - Iconic Elevated Steel-Grate Neon-Purple Lounge ("Cầu bảo trì") with bright red dining
 *   chairs, round black tables & glowing magenta floor lamps!
 */
export function sewer() {
  const b = builder();
  const { left, right, front, back, height } = sewerSize;
  const floor: Paint = { color: 0x6c726b, finish: "concrete_raw" };
  const wall: Paint = { color: 0xffffff, finish: "sewer_brick" };
  const ceiling: Paint = { color: 0x352b23, finish: "sewer_brick" };

  b.shell(left, right, front, back, height, { floor, wall, ceiling });
  // Exact z = -5 lineup brick wall with hazard trim
  b.lineup(3.6, { upper: wall, lower: floor, dado: 0.95 });

  buildSewerTunnels(b, height);
  buildCanalAndLounge(b, height);
  return b.blocks;
}
