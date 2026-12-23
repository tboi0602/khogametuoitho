import { builder, type Paint } from "./builder";
import {
  barn,
  buildBarnYard,
  ibcTotes,
  roundHayStacks,
  silo,
} from "./farm/barn-yard";
import {
  buildPastureAndGarden,
  cowCutouts,
  pumpkins,
  sheepCutouts,
  tractor,
} from "./farm/pasture-garden";

export { barn, cowCutouts, ibcTotes, pumpkins, roundHayStacks, sheepCutouts, silo, tractor };

export const farmSize = {
  left: -15,
  right: 15,
  front: -17,
  back: 11,
  height: 8.2,
};

/**
 * Compact 30 x 28 m "Indoor Country" (Nông trại trong nhà) studio arena matching
 * the original Meccha Chameleon Indoor Country map:
 * - Enclosed industrial studio ceiling with LED light panels, hanging cotton clouds
 *   and a blue-and-white striped hot-air balloon
 * - Painted aqua-teal sky + rolling green hills backdrop walls with glowing EXIT signs
 * - 2D wooden cutout dairy cows & sheep with yellow wooden A-frame easel supports
 * - Classic Red Barn with walkable hayloft ("Gác cỏ"), giant 2-tier stacked round hay bales
 *   with a propane tank, caged green IBC water totes, corrugated metal grain silo,
 *   pumpkin garden beds, striped market tent, bronze horse statue and crawlable tractor
 */
export function farm() {
  const b = builder();
  const { left, right, front, back, height } = farmSize;
  const turf: Paint = { color: 0xffffff, finish: "grass_turf" };
  const studioWall: Paint = { color: 0x39b8a8, finish: "plaster" };
  const studioCeiling: Paint = { color: 0x42473d, finish: "concrete_raw" };

  b.shell(left, right, front, back, height, {
    floor: turf,
    wall: studioWall,
    ceiling: studioCeiling,
  });

  // Low painted country backdrop lineup wall (exact z = -5 invariant!)
  b.lineup(2.5, {
    upper: { color: 0x38baa6, finish: "plaster" },
    lower: { color: 0x3b7f42, finish: "wood" },
    dado: 1.05,
  });

  buildBarnYard(b);
  buildPastureAndGarden(b);
  return b.blocks;
}
