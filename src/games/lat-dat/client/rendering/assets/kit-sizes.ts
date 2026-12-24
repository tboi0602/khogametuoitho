import { cloudIsle, type Level, type Vec } from "../../../logic/levels/cloud-isle";

/** Tutorial board: width, height and centre height of the painted face, in the sign's frame. */
export const SIGN_BOARD = { w: 2.1, h: 1.1, y: 1.65 } as const;

/**
 * Sizes the kit's gameplay pieces are modelled at, taken from the level so the baked art fills
 * each collision box exactly. Read by `scripts/lat-dat/build-models.mjs` (handed to Blender),
 * by the code-drawn fallback kit and by the layers that place the pieces.
 */
export function kitSizes(level: Level) {
  if (level.route) level = cloudIsle;
  const gate = level.blocks.filter((b) => b.tone === "gate");
  const wood = level.blocks.filter((b) => b.tone === "wood");
  const post = wood.find((b) => b.size[1] >= b.size[0])!;
  const prop = (tone: "crate" | "weight") => level.props.find((p) => p.tone === tone)!.size;
  return {
    gatePier: gate.find((b) => b.size[1] >= 2)!.size,
    gateLintel: gate.find((b) => b.size[1] < 2)!.size,
    post: post.size,
    beam: wood.find((b) => b.size[1] < b.size[0])!.size,
    /** Distance of the swing posts from the lane centre: the beam's rope lashings sit there. */
    postX: Math.abs(post.at[0]),
    door: level.door.size,
    crate: prop("crate"),
    weight: prop("weight"),
    /** Board outline (face plus a 8 cm frame) and centre height. */
    signBoard: [SIGN_BOARD.w + 0.16, SIGN_BOARD.h + 0.16, SIGN_BOARD.y] as Vec,
  };
}

export type KitSizes = ReturnType<typeof kitSizes>;
