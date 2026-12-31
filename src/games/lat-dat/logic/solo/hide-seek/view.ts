import type { Look } from "../../look";
import { packBodies } from "../../snapshot";
import type { CeremonyRole } from "./ceremony";
import { insideClosed, nearFlagpole, SCHOOL_DOLL_SCALE, type Pose } from "./movement";
import { dollFeetY, type Person, type Phase, type SchoolState } from "./rules";
import {
  SCHOOL_PROP_SPECS,
  latestHeldProp,
  packSchoolProps,
  type PackedSchoolProp,
} from "./throwables";

/** Online starts immediately once the host is ready (no waiting for guests to confirm!). */
export const canStart = (s: SchoolState) => {
  const players = s.people.filter((p) => !p.away && !p.bot);
  const host = s.people[0];
  return (s.phase === "ready" || s.phase === "end") && players.length >= (s.solo ? 1 : 2) && !!host?.ready;
};

/** Hiders who are neither jailed at the Flagpole nor currently being carried there. */
export const stillFree = (s: SchoolState) =>
  s.people.filter((p) => p.id !== s.seeker && !p.away && !p.jailed && s.carry?.thiefId !== p.id);

/** Hiders not yet locked at the Flagpole (includes someone currently being carried — rescue is still possible!). */
export const stillHiding = (s: SchoolState) =>
  s.people.filter((p) => p.id !== s.seeker && !p.away && !p.jailed);

export type Avatar = Pose & {
  id: string;
  moving: boolean;
  /** Real packed Rapier3D ragdoll transforms (11 parts * BODY_STRIDE) matching SoloView 1:1. */
  b: number[];
  jailed: boolean;
  carried: boolean;
  blindfolded: boolean;
  stunned?: boolean;
};

export type CeremonyAvatar = {
  id: string;
  role: CeremonyRole;
  bigDrum?: boolean;
  look: Look;
  x: number;
  y: number;
  z: number;
  yaw: number;
  moving: boolean;
  sleeping?: boolean;
  b: number[];
};

export type TeacherPose = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  wheel: number;
  speed: number;
  lean: number;
};

type Score = {
  id: string;
  name: string;
  look: Look;
  jailed: boolean;
  carried: boolean;
  caught: boolean;
  away: boolean;
};

export type SchoolView = {
  phase: Phase;
  round: number;
  seconds: number;
  /** Childhood hide-and-seek count in multiples of 5: 5, 10, 15, 20, ..., 100 during `hide`. */
  count: number;
  seeker: string;
  seekerName: string;
  canStart: boolean;
  ready: number;
  total: number;
  found: number;
  /** True when the viewer is locked at the Flagpole waiting for a teammate to touch & rescue them. */
  jailed: boolean;
  /** True when the viewer is currently hoisted overhead by the Seeker! */
  carried: boolean;
  /** True when the viewer is currently sitting on a campus bench or chair. */
  sitting: boolean;
  /** Kept for compatibility (true if jailed at the flagpole). */
  caught: boolean;
  /** Name of the hider currently being carried by the Seeker (if any). */
  carryingName: string;
  /** True when the Seeker is carrying a hider and standing near the Flagpole deposit ring. */
  nearFlag: boolean;
  blind: boolean;
  watching: boolean;
  stunned: boolean;
  event?: { text: string; time: number };
  focus: Avatar;
  others: Avatar[];
  ceremony: CeremonyAvatar[];
  teacher?: TeacherPose;
  /** Scattered campus throwable objects (`ball`, `eraser`, `book`, `bottle`, `cone`, `slipper`, `stone`). */
  props: PackedSchoolProp[];
  /** Display label of the throwable prop currently held in the viewer's hand (empty when none). */
  holdingProp: string;
  /** Monotonic hit counter so clients trigger impact SFX on thrown-prop stuns. */
  propHitCount: number;
  scores: Score[];
  panels: [number, boolean, number][];
};

function packAvatar(s: SchoolState, p: Person): Avatar {
  const pelvis = p.doll ? p.doll.part("pelvis").translation() : { x: p.x, y: p.y + 0.67 * SCHOOL_DOLL_SCALE, z: p.z };
  const feetY = p.doll ? dollFeetY(p.doll) : p.y;
  return {
    id: p.id,
    x: pelvis.x,
    y: feetY,
    z: pelvis.z,
    yaw: p.yaw,
    pitch: p.pitch,
    moving: !!(p.input.mx || p.input.mz),
    b: p.doll ? packBodies(p.doll.bodies) : [],
    jailed: p.jailed,
    carried: s.carry?.thiefId === p.id,
    blindfolded: s.phase === "hide" && p.id === s.seeker,
    ...(s.elapsed < p.stunnedUntil ? { stunned: true } : {}),
  };
}

/** Computes exact 5, 10, 15, 20, ... -> 100 step during the hide phase. */
export function hideCountNumber(s: SchoolState): number {
  if (s.phase !== "hide") return 0;
  const total = Math.max(0.1, s.hideTotal);
  const progress = Math.max(0, Math.min(0.9999, (total - s.seconds) / total));
  return Math.min(100, Math.floor(progress * 20) * 5 + 5);
}

export function playerView(s: SchoolState, id: string): SchoolView {
  const { space } = s.settings;
  const me = s.people.find((p) => p.id === id) ?? s.people[0];
  const seeker = s.people.find((p) => p.id === s.seeker);
  const carriedPerson = s.carry ? s.people.find((p) => p.id === s.carry?.thiefId) : undefined;
  const blind = s.phase === "hide" && me === seeker;
  const total = s.people.filter((p) => !p.away && p !== seeker).length;
  const jailedCount = s.people.filter((p) => p !== seeker && !p.away && p.jailed).length;
  const focus = packAvatar(s, me);
  const activeEvent = s.event && s.elapsed - s.event.time < 3.6 ? s.event : undefined;
  const seekerPos = seeker?.doll ? seeker.doll.part("pelvis").translation() : { x: seeker?.x ?? 0, y: seeker?.y ?? 0, z: seeker?.z ?? 0 };

  const view: SchoolView = {
    phase: s.phase,
    round: s.round,
    seconds: s.seconds,
    count: hideCountNumber(s),
    seeker: s.seeker,
    seekerName: seeker?.name ?? "",
    canStart: canStart(s),
    ready: s.people.filter((p) => p.ready && !p.away).length,
    total: s.solo ? s.settings.friends : total,
    found: s.phase === "ready" ? 0 : jailedCount,
    jailed: me.jailed,
    carried: s.carry?.thiefId === me.id,
    sitting: !!me.seatPose && me.seatPose.phase !== "up",
    caught: me.jailed,
    carryingName: carriedPerson?.name ?? "",
    nearFlag: !!s.carry && me === seeker && nearFlagpole(seekerPos),
    blind,
    watching: false,
    stunned: s.elapsed < me.stunnedUntil,
    ...(activeEvent ? { event: activeEvent } : {}),
    focus,
    scores: s.people.map((p) => ({
      id: p.id,
      name: p.name,
      look: p.look,
      jailed: p.jailed,
      carried: s.carry?.thiefId === p.id,
      caught: p.jailed,
      away: p.away,
    })),
    others: [],
    ceremony: [],
    props: [],
    holdingProp: me.pilot ? (() => {
      const held = latestHeldProp(s.throwables, me.pilot);
      return held ? SCHOOL_PROP_SPECS[held.kind].label : "";
    })() : "",
    propHitCount: s.propHitCount,
    panels: [],
  };

  // During blindfold count, never leak hider positions or door changes to the Seeker.
  if (blind) return view;

  view.props = packSchoolProps(s.throwables);

  view.teacher = {
    x: s.teacher.x,
    y: s.teacher.y,
    z: s.teacher.z,
    yaw: s.teacher.yaw,
    wheel: s.teacher.wheel,
    speed: s.teacher.speed,
    lean: s.teacher.lean,
  };
  view.ceremony = s.ceremony.map((m) => ({
    id: m.id,
    role: m.role,
    ...(m.bigDrum ? { bigDrum: true } : {}),
    look: m.look,
    x: m.x,
    y: m.y,
    z: m.z,
    yaw: m.yaw,
    moving: !m.sleeping && !!(m.pilot.input.mx || m.pilot.input.mz),
    ...(m.sleeping ? { sleeping: true } : {}),
    b: m.sleeping && m.cachedBodies.length ? m.cachedBodies : packBodies(m.doll.bodies),
  }));

  space.panels.forEach((p, i) => {
    if (p.open !== s.original[i] || p.fraction !== Number(p.open)) view.panels.push([i, p.open, p.fraction]);
  });

  for (const p of s.people) {
    if (p === me || p.away) continue;
    const av = packAvatar(s, p);
    // Keep players hidden inside closed cupboards invisible to others!
    if (!av.jailed && !av.carried && insideClosed(space, av)) continue;
    view.others.push(av);
  }
  return view;
}
