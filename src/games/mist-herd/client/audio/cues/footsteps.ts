import type { View } from "../../../logic/rules";
import { distance } from "../../../logic/forest";
import { surface } from "./surface";
import { stepRange } from "./hearing";
import type { Cue } from "./cue";

export function footsteps() {
  const walked = new Float64Array(118);
  return (prev: View | undefined, v: View, others: boolean) => {
    const cues: Cue[] = [];
    v.actors.forEach((a, i) => {
      const b = prev?.actors[i];
      if (
        !b ||
        !a.alive ||
        !b.alive ||
        (!others && i !== v.me) ||
        a.jump ||
        (!a.moving && !b.jump)
      ) {
        walked[i] = 0;
        return;
      }
      const delta = distance(a, b),
        land = b.jump > 0;
      if (delta > 2.5 && !land) {
        walked[i] = 0;
        return;
      }
      walked[i] += delta;
      const stride = a.running ? 1.3 : 1.2;
      if (!land && walked[i] < stride) return;
      walked[i] = land ? 0 : walked[i] % stride;
      const hunter = i < v.hunters,
        kind = surface(a, v.map);
      const common = {
        group: "step",
        at: a,
        owner: i,
        range: stepRange(hunter, a.running || land, a.spirit),
      } as const;
      cues.push({
        ...common,
        kind,
        speed: a.spirit ? 0.68 : hunter ? 0.91 : 1.12,
        volume:
          (a.spirit ? 0.87 : hunter ? 0.61 : 0.41) *
          (a.running ? 1.26 : 1) *
          (land ? 1.35 : 1),
      });
      if (kind !== "water" && (land || a.spirit || !hunter))
        cues.push({
          ...common,
          kind: land || a.spirit ? "land" : "bridge",
          speed: a.spirit ? 0.61 : 1.28,
          volume: land ? 0.44 : a.spirit ? 0.5 : 0.105,
        });
    });
    return cues;
  };
}
