import { progress, validProgress, type Progress } from "../logic/levels/progress";
import type { Level } from "../logic/levels/cloud-isle";
import type { View } from "../logic/rules";

type Save = Progress & { run: string; savedAt: number };
const prefix = (level: Level) => "lat-dat:progress:1:" + level.id + ":" + level.revision + ":";

export function latestSave(level: Level): Save | null {
  try {
    let best: Save | null = null;
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(prefix(level))) continue;
      let save: Save;
      try {
        save = JSON.parse(localStorage.getItem(key) ?? "null");
      } catch {
        continue;
      }
      if (
        validProgress(level, save) &&
        typeof save.run === "string" &&
        Number.isFinite(save.savedAt) &&
        (!best || save.savedAt > best.savedAt)
      )
        best = save;
    }
    return best;
  } catch {
    return null;
  }
}

export function progressWriter(level: Level, run: string, warn: () => void) {
  let last = 0;
  let done = false;
  const key = prefix(level) + run;
  return (view: Pick<View, "map" | "revision" | "phase" | "checkpoint" | "latches">) => {
    if (done || view.map !== level.id || view.revision !== level.revision) return;
    try {
      if (view.phase === "done") {
        done = true;
        localStorage.removeItem(key);
      } else if (view.checkpoint > last && level.checkpoints[view.checkpoint]) {
        const p = progress(level, view.checkpoint);
        if (!p.locks.every((id) => view.latches[id]?.locked)) return;
        last = view.checkpoint;
        localStorage.setItem(key, JSON.stringify({ ...p, run, savedAt: Date.now() }));
      }
    } catch {
      warn();
    }
  };
}
