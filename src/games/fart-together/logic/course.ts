import type {
  BumperDef,
  CheckpointDef,
  ChiliDef,
  CourseData,
  CourseId,
  CrocZoneDef,
  GateDef,
  GeyserDef,
  RiverBankHazard,
  RiverWaypoint,
  WhirlpoolDef,
  WindmillDef,
} from "./types";

export type ControlNode = {
  x: number;
  y: number;
  halfWidth: number;
  current: number;
  leftHazard?: RiverBankHazard;
  rightHazard?: RiverBankHazard;
  crossCurrent?: number;
};

export type RiverSample = {
  centerX: number;
  centerY: number;
  tangentX: number;
  tangentY: number;
  normalX: number;
  normalY: number;
  signedOffset: number;
  distFromCenter: number;
  halfWidth: number;
  current: number;
  crossCurrent: number;
  leftHazard: RiverBankHazard;
  rightHazard: RiverBankHazard;
  progress: number;
  distAlong: number;
  segmentIndex: number;
};

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function buildPolylineFromNodes(nodes: readonly ControlNode[], samplesPerSpan = 8): {
  points: RiverWaypoint[];
  cumLengths: number[];
  totalLength: number;
} {
  const points: RiverWaypoint[] = [];
  const n = nodes.length;
  for (let i = 0; i < n - 1; i++) {
    const n0 = nodes[Math.max(0, i - 1)];
    const n1 = nodes[i];
    const n2 = nodes[i + 1];
    const n3 = nodes[Math.min(n - 1, i + 2)];
    const steps = i === n - 2 ? samplesPerSpan + 1 : samplesPerSpan;
    for (let s = 0; s < steps; s++) {
      const t = s / samplesPerSpan;
      const x = catmullRom(n0.x, n1.x, n2.x, n3.x, t);
      const y = catmullRom(n0.y, n1.y, n2.y, n3.y, t);
      const halfWidth = lerp(n1.halfWidth, n2.halfWidth, t);
      const current = lerp(n1.current, n2.current, t);
      const crossCurrent = lerp(n1.crossCurrent ?? 0, n2.crossCurrent ?? 0, t);
      const leftHazard = t < 0.5 ? (n1.leftHazard ?? "normal") : (n2.leftHazard ?? "normal");
      const rightHazard = t < 0.5 ? (n1.rightHazard ?? "normal") : (n2.rightHazard ?? "normal");
      points.push({ x, y, halfWidth, current, crossCurrent, leftHazard, rightHazard });
    }
  }

  const cumLengths: number[] = [0];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    cumLengths.push(total);
  }
  return { points, cumLengths, totalLength: Math.max(1, total) };
}

export function pointAtProgress(
  points: readonly RiverWaypoint[],
  cumLengths: readonly number[],
  totalLength: number,
  progress: number,
  lateralFrac = 0,
): { x: number; y: number; tangentX: number; tangentY: number; normalX: number; normalY: number; heading: number; halfWidth: number } {
  const target = Math.max(0, Math.min(1, progress)) * totalLength;
  let idx = 0;
  while (idx < cumLengths.length - 2 && cumLengths[idx + 1] < target) idx++;
  const a = points[idx];
  const b = points[idx + 1];
  const span = Math.max(1e-5, cumLengths[idx + 1] - cumLengths[idx]);
  const t = Math.max(0, Math.min(1, (target - cumLengths[idx]) / span));
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.max(1e-5, Math.hypot(dx, dy));
  const tangentX = dx / len;
  const tangentY = dy / len;
  const normalX = -tangentY;
  const normalY = tangentX;
  const halfWidth = lerp(a.halfWidth, b.halfWidth, t);
  const cx = lerp(a.x, b.x, t);
  const cy = lerp(a.y, b.y, t);
  return {
    x: cx + normalX * lateralFrac * halfWidth,
    y: cy + normalY * lateralFrac * halfWidth,
    tangentX,
    tangentY,
    normalX,
    normalY,
    heading: Math.atan2(tangentY, tangentX),
    halfWidth,
  };
}

export function sampleRiver(course: CourseData, x: number, y: number): RiverSample {
  const { points, cumLengths, totalLength } = course;
  let bestDistSq = Infinity;
  let bestIdx = 0;
  let bestT = 0;
  let bestCx = points[0].x;
  let bestCy = points[0].y;
  let bestTx = 1;
  let bestTy = 0;

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const abLenSq = abx * abx + aby * aby;
    if (abLenSq < 1e-6) continue;
    const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (y - a.y) * aby) / abLenSq));
    const cx = a.x + abx * t;
    const cy = a.y + aby * t;
    const dx = x - cx;
    const dy = y - cy;
    const dSq = dx * dx + dy * dy;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestIdx = i;
      bestT = t;
      bestCx = cx;
      bestCy = cy;
      const len = Math.sqrt(abLenSq);
      bestTx = abx / len;
      bestTy = aby / len;
    }
  }

  const a = points[bestIdx];
  const b = points[bestIdx + 1];
  const normalX = -bestTy;
  const normalY = bestTx;
  const signedOffset = (x - bestCx) * normalX + (y - bestCy) * normalY;
  const distAlong = lerp(cumLengths[bestIdx], cumLengths[bestIdx + 1], bestT);

  return {
    centerX: bestCx,
    centerY: bestCy,
    tangentX: bestTx,
    tangentY: bestTy,
    normalX,
    normalY,
    signedOffset,
    distFromCenter: Math.abs(signedOffset),
    halfWidth: lerp(a.halfWidth, b.halfWidth, bestT),
    current: lerp(a.current, b.current, bestT),
    crossCurrent: lerp(a.crossCurrent ?? 0, b.crossCurrent ?? 0, bestT),
    leftHazard: bestT < 0.5 ? a.leftHazard : b.leftHazard,
    rightHazard: bestT < 0.5 ? a.rightHazard : b.rightHazard,
    progress: Math.max(0, Math.min(1, distAlong / totalLength)),
    distAlong,
    segmentIndex: bestIdx,
  };
}

export type RelativeBumper = { progress: number; lateral: number; radius: number; kind: BumperDef["kind"] };
export type RelativeWhirlpool = { progress: number; lateral: number; radius: number; spinDir: -1 | 1; strength: number };
export type RelativeGate = {
  progress: number;
  lateral: number;
  barHalfFraction: number;
  thickness: number;
  amplitudeFraction: number;
  period: number;
  phase: number;
  lethal: boolean;
};
export type RelativeWindmill = { progress: number; lateral: number; bladeLength: number; bladeRadius: number; speed: number; initialAngle?: number };
export type RelativeGeyser = {
  progress: number;
  lateral: number;
  radius: number;
  period: number;
  phase: number;
  activeDuration?: number;
  warnDuration?: number;
  lethal?: boolean;
};
export type RelativeChili = { progress: number; lateral: number };

export type CourseBlueprint = {
  id: CourseId;
  name: string;
  subtitle: string;
  difficultyLabel: string;
  lengthLabel: string;
  theme: CourseData["theme"];
  nodes: readonly ControlNode[];
  checkpointProgress: readonly number[];
  bumpers: readonly RelativeBumper[];
  whirlpools: readonly RelativeWhirlpool[];
  gates: readonly RelativeGate[];
  windmills: readonly RelativeWindmill[];
  geysers: readonly RelativeGeyser[];
  chilis: readonly RelativeChili[];
  crocZones: readonly CrocZoneDef[];
};

export function compileCourse(blueprint: CourseBlueprint): CourseData {
  const { points, cumLengths, totalLength } = buildPolylineFromNodes(blueprint.nodes, 8);
  const at = (progress: number, lateral = 0) => pointAtProgress(points, cumLengths, totalLength, progress, lateral);

  const checkpoints: CheckpointDef[] = [0.014, ...blueprint.checkpointProgress].map((progress, index) => {
    const p = at(progress, 0);
    return { index, progress, x: p.x, y: p.y, heading: p.heading, halfWidth: p.halfWidth };
  });

  const bumpers: BumperDef[] = blueprint.bumpers.map((b, i) => {
    const p = at(b.progress, b.lateral);
    return { id: `b-${i}`, x: p.x, y: p.y, radius: b.radius, kind: b.kind };
  });

  const whirlpools: WhirlpoolDef[] = blueprint.whirlpools.map((w, i) => {
    const p = at(w.progress, w.lateral);
    return { id: `w-${i}`, x: p.x, y: p.y, radius: w.radius, spinDir: w.spinDir, strength: w.strength };
  });

  const gates: GateDef[] = blueprint.gates.map((g, i) => {
    const p = at(g.progress, g.lateral);
    return {
      id: `g-${i}`,
      x: p.x,
      y: p.y,
      axisAngle: Math.atan2(p.normalY, p.normalX),
      barHalfLength: p.halfWidth * g.barHalfFraction,
      thickness: g.thickness,
      amplitude: p.halfWidth * g.amplitudeFraction,
      period: g.period,
      phase: g.phase,
      lethal: g.lethal,
    };
  });

  const windmills: WindmillDef[] = blueprint.windmills.map((m, i) => {
    const p = at(m.progress, m.lateral);
    return {
      id: `m-${i}`,
      x: p.x,
      y: p.y,
      bladeLength: m.bladeLength,
      bladeRadius: m.bladeRadius,
      speed: m.speed,
      initialAngle: m.initialAngle ?? 0,
    };
  });

  const geysers: GeyserDef[] = blueprint.geysers.map((gy, i) => {
    const p = at(gy.progress, gy.lateral);
    return {
      id: `gy-${i}`,
      x: p.x,
      y: p.y,
      radius: gy.radius,
      period: gy.period,
      phase: gy.phase,
      activeDuration: gy.activeDuration ?? 0.9,
      warnDuration: gy.warnDuration ?? 1.25,
      lethal: gy.lethal ?? false,
    };
  });

  const chilis: ChiliDef[] = blueprint.chilis.map((c, i) => {
    const p = at(c.progress, c.lateral);
    return { id: `c-${i}`, x: p.x, y: p.y, radius: 22 };
  });

  return {
    id: blueprint.id,
    name: blueprint.name,
    subtitle: blueprint.subtitle,
    difficultyLabel: blueprint.difficultyLabel,
    lengthLabel: blueprint.lengthLabel,
    theme: blueprint.theme,
    points,
    cumLengths,
    totalLength,
    checkpoints,
    bumpers,
    whirlpools,
    gates,
    windmills,
    geysers,
    chilis,
    crocZones: [...blueprint.crocZones],
  };
}
