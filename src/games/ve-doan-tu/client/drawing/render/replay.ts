import type { Op } from "../../../logic/canvas-ops";
import { applySingleOp, clearCanvas, type Seam, type StrokeCursor } from "./draw-op";

/**
 * Resolve all `["u"]` undo ops into the effective list of draw ops with their
 * original indices preserved (so seeded spray bursts stay deterministic).
 */
export function resolveEffectiveOps(
  ops: readonly Op[],
): Array<{ op: Op; index: number }> {
  // Group ops into atomic undoable commands:
  // ["b", ...] followed by any ["p", ...] belongs to one stroke command.
  // ["s", ...], ["f", ...], ["c"] are each one command.
  const commands: Array<Array<{ op: Op; index: number }>> = [];
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    if (op[0] === "u") {
      commands.pop();
      continue;
    }
    if (op[0] === "p") {
      const last = commands[commands.length - 1];
      if (last && last[0].op[0] === "b") {
        last.push({ op, index: i });
      }
      continue;
    }
    commands.push([{ op, index: i }]);
  }

  // Start from the latest clear command if present
  let startCmd = 0;
  for (let i = commands.length - 1; i >= 0; i--) {
    if (commands[i][0].op[0] === "c") {
      startCmd = i;
      break;
    }
  }

  const flat: Array<{ op: Op; index: number }> = [];
  for (let i = startCmd; i < commands.length; i++) {
    for (const item of commands[i]) flat.push(item);
  }
  return flat;
}

export function replayOps(
  ctx: CanvasRenderingContext2D,
  ops: readonly Op[],
  seam: Seam = null,
): StrokeCursor | null {
  clearCanvas(ctx, seam);
  const effective = resolveEffectiveOps(ops);
  let cursor: StrokeCursor | null = null;
  for (const { op, index } of effective) {
    cursor = applySingleOp(ctx, op, index, cursor, seam);
  }
  return cursor;
}
