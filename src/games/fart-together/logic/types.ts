export type CourseId = "jungle-rapids" | "mill-gorge" | "croc-volcano";
export type Difficulty = "normal" | "hard" | "nightmare";

export type FartTogetherRulesConfig = {
  course: CourseId;
  difficulty: Difficulty;
  syncBonus: boolean;
  slapEnabled: boolean;
};

export type FartTogetherSettings = FartTogetherRulesConfig & {
  seed: number;
};

export type HippoSkinId = "pink" | "mint" | "lavender" | "lemon" | "sky" | "peach" | "berry" | "matcha";

export type PlayerInput = {
  /** -1 = step right / CCW, 0 = stay, +1 = step left / CW along rim */
  move: -1 | 0 | 1;
  /** Hold to sustain continuous fart jet, or tap for bursts */
  fart: boolean;
  /** Press to slap nearby teammate along the rim */
  slap: boolean;
  seq: number;
};

export type RaftState = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  omega: number;
  radius: number;
  hp: number;
  maxHp: number;
  invuln: number;
  squash: number;
  squashAngle: number;
  poopSlow: number;
  turboTime: number;
};

export type HippoState = {
  playerId: string;
  name: string;
  seat: number;
  skin: HippoSkinId;
  /** Polar angle on the raft rim in raft-local space (radians). */
  localAngle: number;
  /** Current world polar angle = raft.angle + localAngle */
  worldAngle: number;
  moveDir: -1 | 0 | 1;
  /** 0..100 gas meter */
  gas: number;
  /** Seconds holding fart while gas === 0 (triggers poop accident past threshold) */
  strain: number;
  farting: boolean;
  fartPower: number;
  stun: number;
  slapCooldown: number;
  slapAnim: number;
  poopAnim: number;
  lastBurstAt: number;
  farts: number;
  syncs: number;
  poops: number;
  slaps: number;
};

export type RiverBankHazard = "normal" | "spikes" | "lava";

export type RiverWaypoint = {
  x: number;
  y: number;
  halfWidth: number;
  current: number;
  leftHazard: RiverBankHazard;
  rightHazard: RiverBankHazard;
  crossCurrent?: number;
};

export type BumperDef = {
  id: string;
  x: number;
  y: number;
  radius: number;
  kind: "mushroom" | "barrel" | "spike-rock";
};

export type WhirlpoolDef = {
  id: string;
  x: number;
  y: number;
  radius: number;
  spinDir: -1 | 1;
  strength: number;
};

export type GateDef = {
  id: string;
  x: number;
  y: number;
  axisAngle: number;
  barHalfLength: number;
  thickness: number;
  amplitude: number;
  period: number;
  phase: number;
  lethal: boolean;
};

export type WindmillDef = {
  id: string;
  x: number;
  y: number;
  bladeLength: number;
  bladeRadius: number;
  speed: number;
  initialAngle: number;
};

export type GeyserDef = {
  id: string;
  x: number;
  y: number;
  radius: number;
  period: number;
  phase: number;
  /** Fraction of period spent erupting (after telegraph) */
  activeDuration: number;
  /** Seconds of bubbling warning before eruption */
  warnDuration: number;
  lethal: boolean;
};

export type ChiliDef = {
  id: string;
  x: number;
  y: number;
  radius: number;
};

export type CrocZoneDef = {
  id: string;
  startProgress: number;
  endProgress: number;
  speed: number;
};

export type CheckpointDef = {
  index: number;
  progress: number;
  x: number;
  y: number;
  heading: number;
  halfWidth: number;
};

export type CourseData = {
  id: CourseId;
  name: string;
  subtitle: string;
  difficultyLabel: string;
  lengthLabel: string;
  theme: "jungle" | "mill" | "volcano";
  points: RiverWaypoint[];
  cumLengths: number[];
  totalLength: number;
  checkpoints: CheckpointDef[];
  bumpers: BumperDef[];
  whirlpools: WhirlpoolDef[];
  gates: GateDef[];
  windmills: WindmillDef[];
  geysers: GeyserDef[];
  chilis: ChiliDef[];
  crocZones: CrocZoneDef[];
};

export type CrocState = {
  active: boolean;
  zoneId: string;
  x: number;
  y: number;
  angle: number;
  biteCooldown: number;
  snapAnim: number;
  tailPhase: number;
};

export type PoopSplat = {
  id: number;
  localAngle: number;
  radialFraction: number;
  ttl: number;
};

export type TransientEvent = {
  id: number;
  kind:
    | "fart"
    | "sync"
    | "poop"
    | "slap"
    | "bounce"
    | "damage"
    | "checkpoint"
    | "chili"
    | "croc-bite"
    | "geyser"
    | "sink"
    | "win";
  x: number;
  y: number;
  angle?: number;
  playerId?: string;
  intensity?: number;
};

export type MatchPhase = "countdown" | "playing" | "respawning" | "finished";

export type FartTogetherState = {
  matchId: string;
  seed: number;
  settings: FartTogetherRulesConfig;
  course: CourseData;
  phase: MatchPhase;
  elapsed: number;
  countdown: number;
  respawnTimer: number;
  raft: RaftState;
  hippos: HippoState[];
  inputs: Record<string, PlayerInput>;
  prevFart: Record<string, boolean>;
  prevSlap: Record<string, boolean>;
  progress: number;
  bestProgress: number;
  checkpointIndex: number;
  deaths: number;
  syncCount: number;
  lastSyncAt: number;
  takenChilis: string[];
  croc: CrocState;
  poops: PoopSplat[];
  events: TransientEvent[];
  nextEventId: number;
  nextPoopId: number;
  geyserCooldown: number;
  netForceX: number;
  netForceY: number;
  netTorque: number;
  finishTime: number | null;
  crocBites: number;
};

export type FartTogetherView = {
  matchId: string;
  seed: number;
  courseId: CourseId;
  difficulty: Difficulty;
  slapEnabled: boolean;
  phase: MatchPhase;
  elapsed: number;
  countdown: number;
  respawnTimer: number;
  raft: RaftState;
  hippos: Array<{
    playerId: string;
    name: string;
    seat: number;
    skin: HippoSkinId;
    localAngle: number;
    worldAngle: number;
    moveDir: -1 | 0 | 1;
    gas: number;
    strain: number;
    farting: boolean;
    fartPower: number;
    stun: number;
    slapAnim: number;
    poopAnim: number;
    farts: number;
    syncs: number;
    poops: number;
    slaps: number;
  }>;
  progress: number;
  checkpointIndex: number;
  checkpointTotal: number;
  deaths: number;
  syncCount: number;
  takenChilis: string[];
  croc: CrocState;
  poops: PoopSplat[];
  events: TransientEvent[];
  netForceX: number;
  netForceY: number;
  netTorque: number;
  finishTime: number | null;
  crocBites: number;
};
