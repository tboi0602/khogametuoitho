import type { Finish, Shape, Solid } from "./geometry";

export type Paint = {
  model?: string;
  color: number;
  finish?: Finish;
  shape?: Shape;
  yaw?: number;
  variant?: string;
  emissive?: number;
  legHeight?: number;
};
/** A door or window opening along a wall: centre, width and optional sill/lintel. */
export type Gap = { at: number; width: number; bottom?: number; top?: number };
/** Wall paint: one finish, or wallpaper above a wainscot/dado of another. */
export type WallPaint = Paint | { upper: Paint; lower: Paint; dado?: number };

/**
 * Collision and visual boxes for one map. Everything here is solid: hiders can
 * stand on it, climb it and hide behind it, and it blocks the seeker's shots.
 */
export function builder() {
  const blocks: Solid[] = [];
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    paint: Paint,
  ) {
    const {
      color,
      finish = "grain",
      shape,
      model,
      yaw,
      variant,
      emissive,
      legHeight,
    } = paint;
    const entry: Solid = { x, y, z, w, h, d, color, finish };
    if (model) entry.model = model;
    else if (shape) entry.shape = shape;
    if (yaw) entry.yaw = yaw;
    if (variant) entry.variant = variant;
    if (emissive !== undefined) entry.emissive = emissive;
    if (legHeight !== undefined) entry.legHeight = legHeight;
    blocks.push(entry);
    return entry;
  }
  /** Box resting on a base height: (x, z) centre, size, bottom y. */
  function block(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    paint: Paint,
    bottom = 0,
  ) {
    return box(x, bottom + h / 2, z, w, h, d, paint);
  }
  /** Floor slab, four outer walls and ceiling of a rectangular hall. */
  function shell(
    left: number,
    right: number,
    front: number,
    back: number,
    height: number,
    paints: { floor: Paint; wall: Paint; ceiling: Paint },
  ) {
    const w = right - left,
      d = back - front,
      cx = (left + right) / 2,
      cz = (front + back) / 2;
    box(cx, -0.1, cz, w + 0.4, 0.2, d + 0.4, paints.floor);
    box(cx, height + 0.1, cz, w + 0.4, 0.2, d + 0.4, paints.ceiling);
    for (const x of [left - 0.1, right + 0.1])
      box(x, height / 2, cz, 0.2, height, d + 0.4, paints.wall);
    for (const z of [front - 0.1, back + 0.1])
      box(cx, height / 2, z, w + 0.4, height, 0.2, paints.wall);
  }
  /** Wall running along x at depth z, from x0 to x1, with openings. */
  function wallX(
    z: number,
    x0: number,
    x1: number,
    height: number,
    paint: WallPaint,
    gaps: Gap[] = [],
    thickness = 0.2,
    bottomY = 0,
  ) {
    segments(x0, x1, height, gaps, paint, bottomY, (a, b, y0, y1, p) =>
      box((a + b) / 2, (y0 + y1) / 2, z, b - a, y1 - y0, thickness, p),
    );
  }
  /** Wall running along z at x, from z0 to z1, with openings. */
  function wallZ(
    x: number,
    z0: number,
    z1: number,
    height: number,
    paint: WallPaint,
    gaps: Gap[] = [],
    thickness = 0.2,
    bottomY = 0,
  ) {
    segments(z0, z1, height, gaps, paint, bottomY, (a, b, y0, y1, p) =>
      box(x, (y0 + y1) / 2, (a + b) / 2, thickness, y1 - y0, b - a, p),
    );
  }
  function segments(
    from: number,
    to: number,
    height: number,
    gaps: Gap[],
    paint: WallPaint,
    baseY: number,
    out: (a: number, b: number, y0: number, y1: number, p: Paint) => void,
  ) {
    const emit = (a: number, b: number, y0: number, y1: number) => {
      if (!("upper" in paint)) return out(a, b, baseY + y0, baseY + y1, paint);
      const dado = paint.dado ?? 1.1;
      if (y0 < dado) out(a, b, baseY + y0, baseY + Math.min(y1, dado), paint.lower);
      if (y1 > dado) out(a, b, baseY + Math.max(y0, dado), baseY + y1, paint.upper);
    };
    let cursor = from;
    for (const g of [...gaps].sort((a, b) => a.at - b.at)) {
      const a = g.at - g.width / 2,
        b = g.at + g.width / 2;
      if (a > cursor) emit(cursor, a, 0, height);
      const bottom = g.bottom ?? 0,
        top = Math.min(height, g.top ?? 2.6);
      if (bottom > 0) emit(a, b, 0, bottom);
      if (top < height) emit(a, b, top, height);
      cursor = Math.max(cursor, b);
    }
    if (cursor < to) emit(cursor, to, 0, height);
  }
  /** Straight flight of steps rising toward -z (dir -1) or +z (dir 1). */
  function stairs(
    x: number,
    z: number,
    width: number,
    count: number,
    rise: number,
    run: number,
    dir: 1 | -1,
    paint: Paint,
    baseY = 0,
  ) {
    for (let i = 0; i < count; i++) {
      const s = block(
        x,
        z + dir * (i + 0.5) * run,
        width,
        run,
        (i + 1) * rise,
        paint,
        baseY,
      );
      s.step = true;
    }
  }
  /** Straight flight of steps rising toward -x (dir -1) or +x (dir 1). */
  function stairsX(
    x: number,
    z: number,
    width: number,
    count: number,
    rise: number,
    run: number,
    dir: 1 | -1,
    paint: Paint,
    baseY = 0,
  ) {
    for (let i = 0; i < count; i++) {
      const s = block(
        x + dir * (i + 0.5) * run,
        z,
        run,
        width,
        (i + 1) * rise,
        paint,
        baseY,
      );
      s.step = true;
    }
  }
  /**
   * The line-up wall: hiders spawn in a row with their backs to it (front face
   * at z = -5) and the seeker starts facing them, so every map shares it.
   */
  function lineup(
    height: number,
    paint: WallPaint,
    from = lineupWall.left,
    to = lineupWall.right,
  ) {
    wallX(lineupWall.z - 0.1, from, to, height, paint);
  }
  /** Table top on four legs: hiders and seekers can crawl underneath. */
  function table(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    paint: Paint,
    bottom = 0,
  ) {
    block(x, z, w, d, 0.06, paint, bottom + h - 0.06);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        block(
          x + sx * (w / 2 - 0.06),
          z + sz * (d / 2 - 0.06),
          0.08,
          0.08,
          h - 0.06,
          paint,
          bottom,
        );
  }
  return { blocks, box, block, shell, wallX, wallZ, stairs, stairsX, lineup, table };
}
export const lineupWall = { z: -5, left: -7, right: 5.6 };
export type Builder = ReturnType<typeof builder>;
