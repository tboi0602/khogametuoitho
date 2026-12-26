import type { ArenaId } from "../../mode";
import type { Vec } from "../../math";
import { piece, type Piece } from "./arena";
import type { Stand } from "./armory";

// Entry is the lip of an existing platform. Directions are quarter turns from +Z.
export type Ascent = { entry: Vec; heading: number; bend: -1 | 0 | 1; name: string };
export function localPoint([x, y, z]: Vec, yaw: number, across: number, rise: number, forward: number): Vec {
  return [
    x + Math.cos(yaw) * across + Math.sin(yaw) * forward,
    y + rise,
    z + Math.cos(yaw) * forward - Math.sin(yaw) * across,
  ];
}

// Perilous mountain-climbing trails leading to rare weapons: narrow rocky spurs,
// staggered pull-up cliffs, deep abyss gaps, and towering flanking mountain crags.
export function buildAscent({ entry, heading, bend, name }: Ascent, map: ArenaId) {
  const industrial = map === "floating-construction";
  const pieces: Piece[] = [];
  const drops: Stand[] = [];
  let yaw = (heading * Math.PI) / 2,
    edge = entry;

  function landing(width: number, depth: number, gap: number, rise: number, shift = 0) {
    const top = localPoint(edge, yaw, shift, rise, gap + depth / 2);
    const h = industrial ? 1.6 : top[1] + 7;
    pieces.push(piece("ledge", localPoint(top, yaw, 0, -h / 2, 0), [width, h, depth], yaw));
    edge = localPoint(top, yaw, 0, 0, depth / 2);
    return top;
  }

  const outside = bend || 1;

  // Stage 1: Leap over the entry abyss onto a narrow rocky spur, then pull up two steep cliff lips.
  landing(2.7, 3.2, 1.3, 0);
  const first = landing(2.6, 3.1, 0, 1.6);
  if (map === "sky-archipelago" && bend) landing(2.5, 3.2, 0, 1.6, 0.55 * outside);
  const rest = landing(4.6, 4.6, 0, 1.6);
  drops.push({ at: localPoint(rest, yaw, -outside * 1.45, 0, 0), tier: "advanced", locked: false });

  // Lower mountain crag massif framing the chasm drop-off.
  if (!industrial) {
    pieces.push(
      piece("crag", localPoint(first, yaw, -outside * 4.5, -1.5, -0.4), [5.6, 13, 4.8], yaw),
      piece("crag", localPoint(rest, yaw, -outside * 5.8, 1.2, 0.8), [6.4, 19, 6.2], yaw),
      piece("crag", localPoint(rest, yaw, outside * 4.9, -2.5, -1.2), [4.4, 11, 4.2], yaw),
    );
  }

  // Turn onto the upper ridge facing a deeper abyss chasm.
  yaw += (bend * Math.PI) / 2;
  edge = localPoint(rest, yaw, 0, 0, 2.3);

  // Stage 2: Treacherous narrow stepping spur / high steel beam across the mid-mountain abyss.
  if (industrial && bend) {
    landing(1.35, 5.4, 1.35, 0);
    landing(2.5, 3.4, 1.45, 0);
  } else {
    // Narrow mountain stepping pillar with abyss on all sides — bad jump means a fall!
    const spurShift = bend ? 0.5 * outside : 0;
    const spur = landing(2.2, 3.8, 1.35, 0, spurShift);
    if (!industrial) {
      pieces.push(piece("crag", localPoint(spur, yaw, -4.6 * outside, -2.5, 0.3), [4.6, 14, 4.4], yaw));
    }
    landing(2.5, 3.3, 1.3, 0, bend ? -0.35 * outside : 0);
  }

  // Stage 3: Steep three-tier mountain cliff climb (+1.6m × 3) up into the sky!
  const high = landing(2.7, 3.2, 0, 1.6);
  landing(2.8, 3.2, 0, 1.6);
  const crown = landing(2.7, 3.5, 0, 1.6, bend ? 0.45 * outside : 0);

  // Final perilous abyss leap onto the rare-weapon mountain summit.
  const peak = landing(4.6, 4.6, 1.45, 0, bend ? 0.85 * outside : 0);
  drops.push({ at: peak, tier: "rare", locked: false, landmark: name });

  // Towering jagged mountain peaks framing the high summit.
  if (!industrial) {
    pieces.push(
      piece("crag", localPoint(high, yaw, 4.8 * outside, 0.5, 0), [5.8, 18, 5.2], yaw),
      piece("crag", localPoint(crown, yaw, -5.0 * outside, 1.4, 0.2), [5.6, 21, 5.2], yaw),
      piece("crag", localPoint(peak, yaw, -5.6 * outside, 1.2, 1.0), [6.0, 23, 5.8], yaw),
      piece("crag", localPoint(peak, yaw, -1.6 * outside, 1.6, 5.8), [7.4, 21, 5.6], yaw),
      piece("crag", localPoint(peak, yaw, 4.8 * outside, -0.5, 4.2), [5.0, 16, 4.6], yaw),
    );
  }
  return { pieces, drops };
}
