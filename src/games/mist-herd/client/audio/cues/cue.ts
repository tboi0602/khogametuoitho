import type { Source } from "../engine/spatial";
import type { Group } from "../engine/voices";
import type samples from "../engine/samples.json";
export type Sample = keyof typeof samples;
export type Cue = {
  kind:
    | Sample
    | "miss"
    | "decoy"
    | "dash"
    | "heartbeat"
    | "night"
    | "morph"
    | "blend"
    | "win"
    | "lose"
    | "sanity"
    | "tick"
    | "bee"
    | "chime"
    | "wind"
    | "stream"
    | "hearth"
    | "rustle"
    | "hungry";
  group: Group;
  sample?: Sample;
  at?: Source;
  range?: number;
  volume?: number;
  speed?: number;
  key?: string;
  loop?: boolean;
  owner?: number;
};
