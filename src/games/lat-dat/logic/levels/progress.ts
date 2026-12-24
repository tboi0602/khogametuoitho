import type { Level } from "./cloud-isle";

export type Progress = { map: string; revision: number; checkpoint: number; locks: string[] };

export function progress(level: Level, checkpoint: number): Progress {
  return {
    map: level.id,
    revision: level.revision,
    checkpoint,
    locks: level.stations
      .filter((s) => s.unlock <= checkpoint)
      .map((s) => s.id)
      .sort(),
  };
}

export function validProgress(level: Level, raw: unknown): raw is Progress {
  const p = raw as Partial<Progress> | null;
  if (
    !p ||
    p.map !== level.id ||
    p.revision !== level.revision ||
    !Number.isSafeInteger(p.checkpoint) ||
    !p.checkpoint ||
    !level.checkpoints[p.checkpoint]
  )
    return false;
  return JSON.stringify(p.locks) === JSON.stringify(progress(level, p.checkpoint).locks);
}
