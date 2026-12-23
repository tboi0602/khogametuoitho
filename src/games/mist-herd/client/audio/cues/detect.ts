import type { View } from "../../../logic/rules";
import { doorway, forage } from "../../../logic/forest";
import { wonRound } from "../../outcome";
import type { Cue } from "./cue";
import { hearing } from "./hearing";
import { bowCues } from "./bow";
import { creatures } from "./creatures";
export function detectCues(prev: View | undefined, v: View): Cue[] {
  const out: Cue[] = [];
  if (!prev || v.tick < prev.tick) return out;
  if (v.open !== prev.open) {
    out.push(
      {
        kind: v.open ? "open" : "close",
        group: "action",
        at: doorway,
        range: hearing.door,
      },
      {
        kind: "creak",
        group: "action",
        at: doorway,
        range: hearing.door,
        speed: v.open ? 1 : 0.7,
        volume: 0.46,
      },
    );
  }
  if (v.barricade.hit !== prev.barricade.hit) {
    if (v.barricade.hp === v.barricade.max) {
      out.push(
        { kind: "close", group: "action", at: doorway, range: hearing.door, speed: 0.85, volume: 0.85 },
        { kind: "wood", group: "action", at: doorway, range: 24, speed: 0.82, volume: 0.75 },
      );
    } else if (v.barricade.hp > 0) {
      out.push(
        { kind: "wood", group: "action", at: doorway, range: 30, speed: 0.74, volume: 1.0 },
        { kind: "strike", group: "action", at: doorway, range: 28, speed: 0.9, volume: 0.85 },
      );
    } else {
      out.push(
        { kind: "wood", group: "action", at: doorway, range: 34, speed: 0.62, volume: 1.1 },
        { kind: "roar", group: "action", at: doorway, range: 30, speed: 0.76, volume: 0.72 },
      );
    }
  }
  if (!prev.winner) {
    bowCues(prev, v, out);
    if (!(v.hide && v.hunter)) {
      creatures(prev, v, out);
      const bushes = forage[v.map];
      for (let i = 0; i < v.berries.length; i++) {
        if (prev.berries[i] && !v.berries[i] && bushes[i]) {
          out.push(
            {
              kind: "rustle",
              group: "creature",
              at: bushes[i],
              range: 22,
              volume: 0.68,
            },
            {
              kind: "eat",
              group: "creature",
              at: bushes[i],
              range: 16,
              volume: 0.54,
            },
          );
        }
      }
    }
    if (v.winner) out.push({ kind: wonRound(v) ? "win" : "lose", group: "ui" });
    if (v.night && !prev.night) out.push({ kind: "night", group: "ui" });
    const phase = v.change?.phase;
    if (
      (phase === "morph" || phase === "blend") &&
      phase !== prev.change?.phase
    )
      out.push({ kind: phase, group: "ui" });
    if (v.sanity < prev.sanity && v.hunter)
      out.push({ kind: "sanity", group: "ui" });
    if (v.hide && v.hide <= 3 && v.hide !== prev.hide)
      out.push({ kind: "tick", group: "ui" });
  }
  return out;
}
