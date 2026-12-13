import type { View } from "../../../logic/rules";
import { hearing } from "./hearing";
import type { Cue } from "./cue";

export function bowCues(prev: View, v: View, out: Cue[]) {
  let released = false;
  for (let i = 0; i < v.hunters; i++) {
    const at = v.actors[i],
      action = at.action;
    if (!at.alive || action === prev.actors[i]?.action) continue;
    if (action === "draw" || action === "look" || action === "release") {
      released ||= action === "release";
      out.push({
        kind: action,
        volume:
          action === "draw" ? 1.65 : action === "release" ? 1.5 : undefined,
        group: "action",
        at,
        owner: i,
        range: action === "release" ? hearing.release : hearing.draw,
        key: action + i,
      });
    }
  }
  if (v.shot > prev.shot && !released) {
    const at = v.flights.find((f) => f.id === v.shot) ?? v.actors[v.focus];
    out.push({
      kind: "release",
      volume: 1.5,
      group: "action",
      at,
      range: hearing.release,
    });
  }
  for (const f of v.flights)
    if (!prev.flights.some((p) => p.id === f.id))
      out.push({
        kind: "flight",
        group: "action",
        at: f,
        key: "flight" + f.id,
        loop: true,
        range: hearing.flight,
        volume: 0.42,
      });
  let marked = false;
  for (const at of v.marks)
    if (!prev.marks.some((p) => p.id === at.id)) {
      marked = true;
      out.push({
        kind: at.surface === "rock" ? "rock" : "wood",
        group: "action",
        at,
        range: hearing.impact,
      });
    }
  if (v.hit > prev.hit) {
    const at =
      v.actors.find((a, i) => !a.alive && prev.actors[i]?.alive) ??
      prev.flights[0] ??
      v.actors[v.focus];
    const decoy = v.feedback.includes("hươu giả");
    out.push(
      {
        kind: decoy ? "decoy" : "hit",
        group: "action",
        sample: "hit",
        volume: decoy ? 1.7 : 1.18,
        speed: decoy ? 0.74 : 1.13,
        at: decoy && v.hunter ? undefined : at,
        range: hearing.impact,
      },
      {
        kind: "call",
        group: "creature",
        at,
        range: hearing.impact,
        speed: decoy ? 1.38 : 1.05,
        volume: decoy ? 0.85 : 0.54,
      },
    );
  } else if (!marked && v.flash > prev.flash && v.feedback.includes("Trượt")) {
    const at =
      prev.flights.find((p) => !v.flights.some((f) => f.id === p.id)) ??
      v.actors[v.focus];
    out.push({
      kind: "miss",
      sample: "soil",
      group: "action",
      at,
      range: hearing.impact,
      speed: 0.76,
    });
  }
}
