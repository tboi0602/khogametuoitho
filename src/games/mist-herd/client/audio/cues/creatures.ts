import type { View } from "../../../logic/rules";
import { hearing } from "./hearing";
import type { Cue } from "./cue";
export function creatures(prev: View, v: View, out: Cue[]) {
  for (let i = v.hunters; i < v.actors.length; i++) {
    const a = v.actors[i],
      b = prev.actors[i];
    if (!a.alive || !b) continue;
    const base = { group: "creature", at: a, owner: i } as const;
    if (
      a.eating &&
      (!b.eating || Math.floor(v.tick / 26) !== Math.floor(prev.tick / 26))
    )
      out.push({ ...base, kind: "eat", range: hearing.eat, volume: 0.48 });
    if (
      a.hungry &&
      (!b.hungry ||
        Math.floor((v.tick + i * 19) / 190) !==
          Math.floor((prev.tick + i * 19) / 190))
    )
      out.push({ ...base, kind: "hungry", range: 12, volume: 0.62 });
    if (a.calling && !b.calling)
      out.push({ ...base, kind: "call", range: hearing.call });
    if (a.boost && !b.boost)
      out.push(
        { ...base, kind: "dash", range: hearing.dash },
        { ...base, kind: "bridge", range: hearing.dash, speed: 1.35 },
      );
    if (a.strike && !b.strike)
      out.push(
        { ...base, kind: "strike", range: hearing.strike },
        { ...base, kind: "flight", speed: 0.68, range: hearing.strike },
      );
    if (
      a.spirit &&
      ((v.change?.phase === "morph" && prev.change?.phase !== "morph") ||
        (v.inReach && !prev.inReach && i === v.me))
    )
      out.push({ ...base, kind: "roar", speed: 0.83, range: hearing.roar });
  }
}
