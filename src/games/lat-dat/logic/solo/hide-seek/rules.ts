import type { Player, RealtimeGameRules } from "@/core/game/contracts";
import { defaultLook, parseLook, type Look } from "../../look";
import { scale, sub, v3 } from "../../math";
import type { SchoolSettings } from "../../mode";
import { createRagdoll, removeRagdoll, setSeatPassThrough, type Ragdoll } from "../../ragdoll/body";
import { steer } from "../../ragdoll/control";
import { releaseAll } from "../../ragdoll/grab";
import { createPilot, idleInput, type Pilot } from "../../ragdoll/pilot";
import { SIT_DOWN_TIME, STAND_UP_TIME, type SitPhase } from "../../ragdoll/sit-pose";
import { dampTwist } from "../../ragdoll/twist";
import { advancePanel } from "../maps/school/panels";
import type { Fitting } from "../maps/school/fittings";
import type { Solid } from "../maps/school/structures";
import { detachCaptive, SCOOP_DURATION, seated, supportCaptive, type ActiveCarry } from "../museum/carry";
import {
  CARRY_RAM_RADIUS,
  FLAG_DEPOSIT_AUTO_RADIUS,
  FLAG_DEPOSIT_MANUAL_RADIUS,
  FLAGPOLE_CAPTIVE_SLOTS,
  FLAGPOLE_CENTER,
  flatDistance,
  idle,
  inReach,
  insideClosed,
  nearbyPanel,
  nearFlagpole,
  RESCUE_TOUCH_RADIUS,
  SCHOOL_DOLL_SCALE,
  SEEKER_COUNT_SPOT,
  type Campus,
  type Controls,
  type Pose,
} from "./movement";
import { createSchoolPhysics, syncSchoolPanels, syncTeacherBody, type SchoolPhysics } from "./physics-world";
import { driveCeremonyMember, removeCeremonyCrew, spawnCeremonyCrew, type CeremonyMember } from "./ceremony";
import { createTeacherPatrol, stepTeacherPatrol, type TeacherPatrolState } from "./teacher-patrol";
import { hidingPlaces } from "./places";
import { findNearestSeat } from "./seats";
import {
  SCHOOL_PROP_SPECS,
  acquireSchoolProp,
  isHoldingSchoolProp,
  prepareHeldSchoolProps,
  removeSchoolProps,
  resolveSchoolPropHits,
  spawnSchoolProps,
  throwSchoolProp,
  type SchoolProp,
} from "./throwables";
import { canStart, playerView, stillFree, stillHiding, type SchoolView } from "./view";

export type Phase = "ready" | "hide" | "seek" | "end";

export type ActiveSeat = {
  at: [number, number, number];
  seatTop: number;
  yaw: number;
  exit: [number, number, number];
  from: [number, number, number];
  fromYaw: number;
  waypoints: [number, number][];
  waypointIdx: number;
  phase: "approach" | SitPhase;
  startedAt: number;
};

export type Person = Player &
  Pose & {
    input: Controls;
    look: Look;
    ready: boolean;
    away: boolean;
    /** Locked at the Flagpole waiting for a free teammate to touch & rescue them. */
    jailed: boolean;
    captiveSlot: number;
    /** Brief protection after being rescued so they can sprint away cleanly. */
    immuneUntil: number;
    /** Brief stun on the Seeker when rammed/rescued mid-carry. */
    stunnedUntil: number;
    /** Active 3-phase smooth sit-down / hold / stand-up animation on a school bench or chair. */
    seatPose?: ActiveSeat;
    bot?: boolean;
    botHome?: Pose;
    doll?: Ragdoll;
    pilot?: Pilot;
  };

type Action =
  | { type: "ready"; look: Look }
  | { type: "start"; round: number }
  | { type: "move" | "use" | "tag" | "sit" | "throw"; round: number; input: Controls };

export type SchoolRuleSettings = SchoolSettings & {
  space: Campus;
  parts: Solid[];
  props: Fitting[];
};

export type SchoolState = {
  settings: SchoolRuleSettings;
  physics: SchoolPhysics;
  matchId: string;
  random: () => number;
  people: Person[];
  seeker: string;
  phase: Phase;
  seconds: number;
  hideTotal: number;
  elapsed: number;
  tickCount: number;
  round: number;
  original: boolean[];
  solo: boolean;
  /** 13 physical Đội Nghi Lễ NPCs (1 flag, 2 escorts, 5 drummers, 5 trumpeters) standing in the assembly yard. */
  ceremony: CeremonyMember[];
  /** Cô Giáo cycling smoothly around the paved campus courtyard loop. */
  teacher: TeacherPatrolState;
  /** Scattered campus objects players can grab with their hands and throw to stun others! */
  throwables: SchoolProp[];
  /** Increments on each thrown-prop stun impact so clients trigger crisp hit SFX. */
  propHitCount: number;
  /** Active Museum-style overhead carry (`arrest-scoop` -> `arrest-carry` / `caught-carry`). */
  carry: ActiveCarry | null;
  event?: { text: string; time: number };
};

const BOT_NAMES = ["Mít", "Bắp", "Na", "Bơ", "Cam", "Dâu"];
const SOLO_HIDE_CAP = 6; // Brisk 5 -> 100 blindfold count in 1-player solo mode so bots scatter & user experiences 5..100!
const RAM_STUN_SECONDS = 1.65;
const RESCUE_IMMUNE_SECONDS = 2.2;

function hiderSpawn(seat: number): Pose {
  const col = (seat % 5) - 2;
  const row = Math.floor(seat / 5);
  return { x: col * 1.35, y: 0.05, z: 3.8 + row * 1.4, yaw: 0, pitch: -0.14 };
}

function makePerson(player: Player, index: number): Person {
  const sp = hiderSpawn(index);
  return {
    ...player,
    ...sp,
    look: defaultLook(index),
    ready: false,
    away: false,
    jailed: false,
    captiveSlot: -1,
    immuneUntil: 0,
    stunnedUntil: 0,
    input: { ...idle },
  };
}

function announce(s: SchoolState, text: string) {
  s.event = { text, time: s.elapsed };
}

export function dollFeetY(doll: Ragdoll) {
  const shinL = doll.part("shinL").translation().y;
  const shinR = doll.part("shinR").translation().y;
  return Math.max(0, Math.min(shinL, shinR) - 0.15 * doll.scale);
}

function syncPoseFromDoll(p: Person) {
  if (!p.doll) return;
  const pelvis = p.doll.part("pelvis").translation();
  p.x = pelvis.x;
  p.y = dollFeetY(p.doll);
  p.z = pelvis.z;
}

function rebuildRagdolls(s: SchoolState) {
  const { world } = s.physics;
  if (s.carry) {
    detachCaptive(world, s.carry);
    s.carry = null;
  }
  for (const p of s.people) {
    if (p.doll) {
      if (p.pilot) releaseAll(world, p.pilot);
      removeRagdoll(world, p.doll);
      p.doll = undefined;
      p.pilot = undefined;
    }
  }
  removeCeremonyCrew(world, s.ceremony);
  s.ceremony = spawnCeremonyCrew(world);
  removeSchoolProps(world, s.throwables);
  s.throwables = spawnSchoolProps(world, s.settings.space);
  s.people.forEach((p, idx) => {
    if (p.away) return;
    p.doll = createRagdoll(
      world,
      p.seat ?? idx,
      v3(p.x, p.y + 0.04, p.z),
      p.yaw,
      { player: p.id },
      // Bots use lightweight ragdoll (no expensive CCD / fewer solver passes) for smooth FPS on low-end PCs!
      { scale: SCHOOL_DOLL_SCALE, lightweight: !!p.bot },
    );
    p.pilot = createPilot(p.yaw);
    p.pilot.input = idleInput(p.yaw);
  });
}

function startRound(s: SchoolState) {
  const { space, hide } = s.settings;
  space.panels.forEach((p, i) => {
    p.open = s.original[i];
    p.fraction = Number(p.open);
  });
  syncSchoolPanels(s.physics.panelBodies);

  const present = s.people.filter((p) => !p.away && !p.bot);
  if (s.solo) {
    const spots = hidingPlaces(space, s.settings.friends, s.random);
    const oldHost = s.people[0];
    s.people = [
      oldHost,
      ...spots.map((spot, i) => {
        const bot = makePerson(
          { id: "school-" + i, name: BOT_NAMES[i % BOT_NAMES.length], seat: i + 1 },
          i + 1,
        );
        // Place bots directly at their chosen campus hiding spots (some inside closed cupboards!)
        // so they either stay cleverly hidden or bolt when the seeker approaches.
        bot.x = spot.x;
        bot.y = spot.y;
        bot.z = spot.z;
        bot.yaw = spot.yaw;
        bot.pitch = spot.pitch;
        bot.bot = true;
        bot.botHome = spot;
        bot.ready = true;
        bot.look = { ...defaultLook(i + 1), style: i + 1, face: i % 3 };
        return bot;
      }),
    ];
  }

  const last = present.findIndex((p) => p.id === s.seeker);
  const next = last < 0 ? Math.floor(s.random() * present.length) : (last + 1) % present.length;
  s.seeker = present[next].id;

  let hiderIdx = 0;
  for (const p of s.people) {
    p.jailed = false;
    p.captiveSlot = -1;
    p.immuneUntil = 0;
    p.stunnedUntil = 0;
    p.seatPose = undefined;
    p.input = { ...idle };
    if (p.id === s.seeker) {
      Object.assign(p, SEEKER_COUNT_SPOT);
    } else if (!p.bot) {
      Object.assign(p, hiderSpawn(hiderIdx++));
    }
  }

  rebuildRagdolls(s);

  // Put Seeker into blindfold pose facing the Flagpole immediately!
  const seeker = s.people.find((p) => p.id === s.seeker);
  if (seeker?.pilot) {
    seeker.pilot.facing = SEEKER_COUNT_SPOT.yaw;
    seeker.pilot.pose = { kind: "blindfold" };
  }

  s.hideTotal = s.solo ? Math.min(hide, SOLO_HIDE_CAP) : hide;
  s.phase = "hide";
  s.seconds = s.hideTotal;
  s.round++;
  announce(s, `${seeker?.name ?? "Người đi tìm"} đang bịt mắt đếm 5 → 100 tại Cột Cờ!`);
}

function depositCarriedAtFlagpole(s: SchoolState) {
  if (!s.carry) return false;
  const seeker = s.people.find((p) => p.id === s.carry?.officerId);
  const victim = s.people.find((p) => p.id === s.carry?.thiefId);
  detachCaptive(s.physics.world, s.carry);
  s.carry = null;
  if (seeker?.pilot) seeker.pilot.pose = undefined;
  if (!victim) return false;

  // Assign an unused captive slot around the Flagpole base
  const used = new Set(s.people.filter((p) => p.jailed).map((p) => p.captiveSlot));
  let slotIdx = FLAGPOLE_CAPTIVE_SLOTS.findIndex((_, i) => !used.has(i));
  if (slotIdx < 0) slotIdx = 0;
  const slot = FLAGPOLE_CAPTIVE_SLOTS[slotIdx];

  victim.jailed = true;
  victim.captiveSlot = slotIdx;
  victim.x = slot.at[0];
  victim.y = slot.at[1];
  victim.z = slot.at[2];
  victim.yaw = slot.yaw;
  if (victim.doll && victim.pilot) {
    releaseAll(s.physics.world, victim.pilot);
    const cur = victim.doll.part("pelvis").translation();
    const dx = slot.at[0] - cur.x;
    const dy = slot.at[1] + 0.52 * SCHOOL_DOLL_SCALE - cur.y;
    const dz = slot.at[2] - cur.z;
    for (const body of victim.doll.bodies) {
      const bPos = body.translation();
      body.setTranslation(v3(bPos.x + dx, bPos.y + dy, bPos.z + dz), true);
      body.setLinvel(v3(), true);
      body.setAngvel(v3(), true);
    }
    victim.pilot.pose = { kind: "flag-captive", at: slot.at, yaw: slot.yaw };
  }

  announce(s, `${seeker?.name ?? "Người bắt"} đã đưa ${victim.name} về Cột Cờ!`);
  if (!stillHiding(s).length) {
    s.phase = "end";
  }
  return true;
}

function breakCarryRescue(s: SchoolState, rescuer: Person) {
  if (!s.carry) return false;
  const seeker = s.people.find((p) => p.id === s.carry?.officerId);
  const victim = s.people.find((p) => p.id === s.carry?.thiefId);
  detachCaptive(s.physics.world, s.carry);
  s.carry = null;

  if (seeker) {
    seeker.stunnedUntil = s.elapsed + RAM_STUN_SECONDS;
    if (seeker.pilot) {
      seeker.pilot.pose = undefined;
      releaseAll(s.physics.world, seeker.pilot);
    }
    if (seeker.doll && rescuer.doll) {
      const delta = sub(seeker.doll.part("pelvis").translation(), rescuer.doll.part("pelvis").translation());
      const hLen = Math.hypot(delta.x, delta.z) || 1;
      const push = v3((delta.x / hLen) * 5.2, 2.2, (delta.z / hLen) * 5.2);
      for (const body of seeker.doll.bodies) body.applyImpulse(scale(push, body.mass()), true);
    }
  }
  if (victim) {
    victim.immuneUntil = s.elapsed + RESCUE_IMMUNE_SECONDS;
    if (victim.pilot) victim.pilot.pose = undefined;
    if (victim.doll) {
      for (const body of victim.doll.bodies) body.applyImpulse(v3(0, 1.8 * body.mass(), 0), true);
    }
  }
  announce(s, `${rescuer.name} đã chạm ủi giải cứu ${victim?.name ?? "bạn"}!`);
  return true;
}

function driveBot(s: SchoolState, bot: Person) {
  if (!bot.doll || !bot.pilot || bot.jailed || s.carry?.thiefId === bot.id) return;
  const seeker = s.people.find((p) => p.id === s.seeker);
  const myPos = bot.doll.part("pelvis").translation();

  // If safely hiding inside a closed cupboard, stay quiet and crouched!
  if (insideClosed(s.settings.space, { x: myPos.x, y: dollFeetY(bot.doll), z: myPos.z })) {
    bot.pilot.input = { ...idleInput(bot.yaw), crouch: true };
    return;
  }

  // If Seeker is close and approaching during `seek`, bolt away!
  if (s.phase === "seek" && seeker?.doll) {
    const sp = seeker.doll.part("pelvis").translation();
    const dist = flatDistance(myPos, sp);
    if (dist < 8.5) {
      const awayX = myPos.x - sp.x;
      const awayZ = myPos.z - sp.z;
      const yaw = Math.atan2(awayX, awayZ);
      bot.yaw = yaw;
      bot.pilot.input = {
        mx: 0,
        mz: 1,
        yaw,
        pitch: -0.1,
        jump: Math.sin(s.elapsed * 2.2 + bot.seat) > 0.96,
        sprint: true,
        crouch: false,
        left: false,
        right: false,
      };
      return;
    }

    // If a teammate bot is jailed at the Flagpole and Seeker wandered far away (> 14m), sneak over to touch-rescue!
    const captive = s.people.find((p) => p.jailed && !p.away);
    if (captive && flatDistance(sp, FLAGPOLE_CENTER) > 14 && flatDistance(myPos, FLAGPOLE_CENTER) < 28) {
      const cp = captive.doll ? captive.doll.part("pelvis").translation() : { x: captive.x, z: captive.z };
      const yaw = Math.atan2(cp.x - myPos.x, cp.z - myPos.z);
      bot.yaw = yaw;
      bot.pilot.input = {
        mx: 0,
        mz: 1,
        yaw,
        pitch: -0.1,
        jump: false,
        sprint: true,
        crouch: false,
        left: false,
        right: false,
      };
      return;
    }
  }

  // Otherwise crouch calmly at hiding spot
  bot.pilot.input = { ...idleInput(bot.yaw), crouch: true };
}

export const canMove = (s: SchoolState, p: Person) =>
  !p.jailed &&
  !p.away &&
  s.carry?.thiefId !== p.id &&
  s.elapsed >= p.stunnedUntil &&
  (s.phase === "seek" || (s.phase === "hide" && p.id !== s.seeker));

export function markAway(s: SchoolState, connected?: string[]) {
  if (!connected || s.solo) return;
  for (const p of s.people) {
    p.away = !connected.includes(p.id);
    if (p.away) {
      p.input = { ...idle };
      if (p.pilot) p.pilot.input = idleInput(p.yaw);
    }
  }
}

export const schoolRules: RealtimeGameRules<SchoolState, Action, SchoolView, SchoolRuleSettings> = {
  mode: "realtime",
  create({ matchId, settings, players, random }) {
    const physics = createSchoolPhysics(settings.parts, settings.props, settings.space.panels);
    const people = players.map(makePerson);
    const state: SchoolState = {
      settings,
      physics,
      matchId,
      random,
      people,
      seeker: "",
      phase: "ready",
      seconds: settings.seek,
      hideTotal: settings.hide,
      elapsed: 0,
      tickCount: 0,
      round: 0,
      original: settings.space.panels.map((p) => p.open),
      solo: players.length === 1,
      ceremony: [],
      teacher: createTeacherPatrol(),
      throwables: [],
      propHitCount: 0,
      carry: null,
    };
    syncTeacherBody(physics.teacherBody, state.teacher);
    rebuildRagdolls(state);
    return state;
  },

  parseAction(raw) {
    const a = raw as Partial<Action> | null;
    if (!a || typeof a !== "object") return null;
    if (a.type === "ready") {
      const look = parseLook(a.look);
      return look ? { type: "ready", look } : null;
    }
    if (!("round" in a) || typeof a.round !== "number" || !Number.isSafeInteger(a.round)) return null;
    if (a.type === "start") return { type: "start", round: a.round };
    if (a.type !== "move" && a.type !== "use" && a.type !== "tag" && a.type !== "sit" && a.type !== "throw") return null;
    const v = a.input as Partial<Controls> | undefined;
    if (
      !v ||
      ![v.mx, v.mz, v.yaw, v.pitch].every(Number.isFinite) ||
      Math.abs(v.mx!) > 1 ||
      Math.abs(v.mz!) > 1 ||
      Math.abs(v.pitch!) > Math.PI / 2
    )
      return null;
    return {
      type: a.type,
      round: a.round,
      input: {
        mx: v.mx!,
        mz: v.mz!,
        yaw: v.yaw!,
        pitch: v.pitch!,
        jump: !!v.jump,
        sprint: !!v.sprint,
        crouch: !!v.crouch,
        left: !!v.left,
        right: !!v.right,
      },
    };
  },

  apply(s, id, a) {
    const p = s.people.find((item) => item.id === id);
    if (!p || p.away || p.bot) return false;
    if (a.type === "ready") {
      p.ready = true;
      p.look = a.look;
      return true;
    }
    if (a.round !== s.round) return false;
    if (a.type === "start") {
      if (p !== s.people[0] || !canStart(s)) return false;
      startRound(s);
      return true;
    }
    if (!canMove(s, p)) return false;
    p.input = a.input;
    p.yaw = a.input.yaw;
    p.pitch = a.input.pitch;
    if (p.pilot) p.pilot.input = a.input;

    const { space } = s.settings;
    syncPoseFromDoll(p);

    if (a.type === "sit") {
      if (s.carry?.officerId === p.id) return false;
      if (p.seatPose) {
        if (p.seatPose.phase === "up") return false;
        if (p.seatPose.phase === "approach") {
          p.seatPose = undefined;
          if (p.doll) setSeatPassThrough(p.doll, false);
          return true;
        }
        p.seatPose = {
          ...p.seatPose,
          phase: "up",
          startedAt: s.elapsed,
          from: p.seatPose.exit,
          fromYaw: p.seatPose.yaw,
        };
        return true;
      }
      const seat = findNearestSeat(s.settings.props, p, 2.25, space);
      if (!seat) return false;
      if (p.pilot) releaseAll(s.physics.world, p.pilot);
      const startApproach = seat.waypoints.length > 0;
      if (p.doll) setSeatPassThrough(p.doll, !startApproach);
      p.seatPose = {
        at: seat.at,
        seatTop: seat.seatTop,
        yaw: seat.yaw,
        exit: seat.exit,
        from: [p.x, p.y, p.z],
        fromYaw: p.pilot?.facing ?? p.yaw,
        waypoints: seat.waypoints,
        waypointIdx: 0,
        phase: startApproach ? "approach" : "down",
        startedAt: s.elapsed,
      };
      return true;
    }

    if (a.type === "use") {
      // Cannot open doors/cupboards while carrying someone overhead
      if (s.carry?.officerId === p.id) return false;
      const panel = nearbyPanel(space, p);
      if (!panel) return false;
      panel.open = !panel.open;
      return true;
    }

    if (
      a.type === "move" &&
      p.seatPose &&
      (a.input.jump || Math.abs(a.input.mx) > 0.5 || Math.abs(a.input.mz) > 0.5)
    ) {
      if (p.seatPose.phase === "approach") {
        // Jump cancels immediately; WASD cancels after a tiny grace so releasing W right after Q won't abort.
        if (a.input.jump || s.elapsed - p.seatPose.startedAt > 0.28) {
          p.seatPose = undefined;
          if (p.doll) setSeatPassThrough(p.doll, false);
          return true;
        }
        return false;
      }
      if (p.seatPose.phase === "hold") {
        // Smoothly stand up to the unobstructed exit spot when jumping or pushing WASD while seated!
        p.seatPose = {
          ...p.seatPose,
          phase: "up",
          startedAt: s.elapsed,
          from: p.seatPose.exit,
          fromYaw: p.seatPose.yaw,
        };
        return true;
      }
    }

    if (a.type === "throw" || (a.type === "tag" && isHoldingSchoolProp(s.throwables, p.id))) {
      if (s.carry?.officerId === p.id) return false;
      return !!throwSchoolProp(s.physics.world, s.throwables, p, s.elapsed);
    }

    if (a.type === "tag") {
      if (s.phase !== "seek") return false;
      if (id === s.seeker) {
        // If already carrying a hider and near Flagpole, deposit immediately!
        if (s.carry?.officerId === p.id) {
          if (nearFlagpole(p, FLAG_DEPOSIT_MANUAL_RADIUS)) return depositCarriedAtFlagpole(s);
          return false;
        }
        // Catch a free hider in reach and hoist them overhead (Museum Heist carry mechanism!)
        const target = stillFree(s).find((q) => {
          if (s.elapsed < q.immuneUntil) return false;
          syncPoseFromDoll(q);
          return inReach(space, p, q);
        });
        if (!target || !p.doll || !target.doll) return false;
        p.seatPose = undefined;
        target.seatPose = undefined;
        setSeatPassThrough(p.doll, false);
        setSeatPassThrough(target.doll, false);
        if (p.pilot) releaseAll(s.physics.world, p.pilot);
        if (target.pilot) releaseAll(s.physics.world, target.pilot);
        s.carry = { officerId: p.id, thiefId: target.id, startedAt: s.elapsed, grips: [] };
        announce(s, `${p.name} đã tóm được ${target.name}! Mau khiêng về Cột Cờ!`);
        return true;
      }

      // Free Hider pressing F right next to the Seeker carrying a teammate rescues them immediately!
      if (s.carry && s.carry.thiefId !== id) {
        const seeker = s.people.find((q) => q.id === s.carry?.officerId);
        if (seeker && flatDistance(p, seeker) <= 2.35 && Math.abs(p.y - seeker.y) < 1.5) {
          return breakCarryRescue(s, p);
        }
      }
      return false;
    }
    return true;
  },

  step(s, dt) {
    if (s.phase === "ready" || s.phase === "end") return;
    if (dt <= 0) return;

    if (s.people.find((p) => p.id === s.seeker)?.away || !stillHiding(s).length) {
      s.phase = "end";
      return;
    }

    const { space } = s.settings;
    const { world, panelBodies } = s.physics;
    const seeker = s.people.find((p) => p.id === s.seeker);

    // Substep Rapier3D safely (never feed dt > 1/45s into ragdoll spring-damper equations!)
    const MAX_SUBSTEP = 1 / 45;
    const substeps = Math.max(1, Math.ceil(dt / MAX_SUBSTEP));
    const subDt = dt / substeps;

    for (let stepIdx = 0; stepIdx < substeps; stepIdx++) {
      s.elapsed += subDt;
      s.tickCount++;

      // 1. Advance ONLY actively moving campus doors/windows/cupboards (skip 150+ idle panels for CPU FPS!)
      let activeCoords: { x: number; y: number; z: number }[] | null = null;
      let anyPanelMoved = false;
      for (const panel of space.panels) {
        if (panel.fraction === Number(panel.open)) continue;
        if (!activeCoords) activeCoords = s.people.filter((p) => !p.away).map((p) => ({ x: p.x, y: p.y, z: p.z }));
        if (advancePanel(panel, subDt, activeCoords)) anyPanelMoved = true;
      }
      if (anyPanelMoved) syncSchoolPanels(panelBodies);

      // 2. Prepare poses, speedScale, bots & Museum-style carry joints before physics step
      if (s.carry) {
        const officer = s.people.find((p) => p.id === s.carry?.officerId);
        const thief = s.people.find((p) => p.id === s.carry?.thiefId);
        if (!officer?.doll || !thief?.doll || officer.away || thief.away) {
          detachCaptive(world, s.carry);
          s.carry = null;
          if (officer?.pilot) officer.pilot.pose = undefined;
          if (thief?.pilot) thief.pilot.pose = undefined;
        } else {
          const scooping = s.elapsed - s.carry.startedAt < SCOOP_DURATION;
          if (!scooping) supportCaptive(world, s.carry, officer.doll, thief.doll, subDt);
          if (officer.pilot) {
            officer.pilot.pose = scooping
              ? { kind: "arrest-scoop", target: thief.doll }
              : { kind: "arrest-carry", target: thief.doll };
          }
          if (thief.pilot) {
            thief.pilot.facing = officer.pilot?.facing ?? officer.yaw;
            thief.pilot.input = idleInput(thief.pilot.facing);
            thief.pilot.pose = {
              kind: "caught-carry",
              officer: officer.doll,
              supported: seated(s.carry),
              scooping,
            };
          }
        }
      }

      const humans = s.people.filter((h) => !h.bot && !h.away);
      for (const p of s.people) {
        if (p.away || !p.doll || !p.pilot) continue;
        if (p.bot) {
          // Far-LOD optimization: stationary bots far from every human run steer at 1/4 rate (saves ~75% bot CPU!)
          const nearHuman = humans.some((h) => flatDistance(h, p) < 22);
          if (!nearHuman && !p.jailed && s.carry?.thiefId !== p.id && s.tickCount % 4 !== 0) {
            continue;
          }
          driveBot(s, p);
        }

        const isSeeker = p.id === s.seeker;
        if (s.phase === "hide" && isSeeker) {
          // Keep Seeker locked at Flagpole in blindfold pose while counting 5 -> 100
          p.pilot.input = idleInput(SEEKER_COUNT_SPOT.yaw);
          p.pilot.facing = SEEKER_COUNT_SPOT.yaw;
          p.pilot.pose = { kind: "blindfold" };
          p.pilot.speedScale = 0;
        } else if (p.jailed && p.captiveSlot >= 0) {
          const slot = FLAGPOLE_CAPTIVE_SLOTS[p.captiveSlot] ?? FLAGPOLE_CAPTIVE_SLOTS[0];
          p.pilot.input = idleInput(slot.yaw);
          p.pilot.pose = { kind: "flag-captive", at: slot.at, yaw: slot.yaw };
          p.pilot.speedScale = 0;
        } else if (s.elapsed < p.stunnedUntil) {
          dampTwist(p.doll, subDt);
          continue;
        } else if (p.seatPose && (!s.carry || (s.carry.officerId !== p.id && s.carry.thiefId !== p.id))) {
          const sp = p.seatPose;
          if (sp.phase === "approach") {
            // Physically walk AROUND the bench/chair to the open front/side entry spot BEFORE sitting!
            setSeatPassThrough(p.doll, false);
            const cur = p.doll.part("pelvis").translation();
            while (sp.waypointIdx < sp.waypoints.length) {
              const wp = sp.waypoints[sp.waypointIdx];
              const tol = sp.waypointIdx === sp.waypoints.length - 1 ? 0.36 : 0.42;
              if (Math.hypot(wp[0] - cur.x, wp[1] - cur.z) <= tol) sp.waypointIdx++;
              else break;
            }
            if (sp.waypointIdx >= sp.waypoints.length) {
              // Arrived cleanly in front of seat -> smoothly sit down onto cushion!
              sp.phase = "down";
              sp.startedAt = s.elapsed;
              sp.from = [cur.x, dollFeetY(p.doll), cur.z];
              sp.fromYaw = p.pilot.facing;
              setSeatPassThrough(p.doll, true);
            } else if (s.elapsed - sp.startedAt > 4.2) {
              // Safety timeout if another player/door blocked the wrap-around route
              p.seatPose = undefined;
              p.pilot.pose = undefined;
            } else {
              const wp = sp.waypoints[sp.waypointIdx];
              const dx = wp[0] - cur.x;
              const dz = wp[1] - cur.z;
              const dirYaw = Math.atan2(dx, dz);
              p.pilot.pose = undefined;
              p.pilot.speedScale = 1.08;
              p.pilot.input = {
                mx: 0,
                mz: 1,
                yaw: dirYaw,
                pitch: -0.08,
                jump: false,
                sprint: Math.hypot(dx, dz) > 1.25,
                crouch: false,
                left: false,
                right: false,
              };
            }
          }
          if (p.seatPose && p.seatPose.phase !== "approach") {
            // Advance smooth 3-phase sitting choreography (`down` -> `hold` -> `up`)
            setSeatPassThrough(p.doll, true);
            const dtSit = s.elapsed - sp.startedAt;
            if (sp.phase === "down" && dtSit >= SIT_DOWN_TIME) {
              sp.phase = "hold";
              sp.startedAt = s.elapsed;
            } else if (sp.phase === "up" && dtSit >= STAND_UP_TIME) {
              setSeatPassThrough(p.doll, false);
              p.seatPose = undefined;
              p.pilot.pose = undefined;
            }
            if (p.seatPose && p.seatPose.phase !== "approach") {
              const sitPhase = p.seatPose.phase;
              const prog =
                sitPhase === "down"
                  ? Math.min(1, (s.elapsed - p.seatPose.startedAt) / SIT_DOWN_TIME)
                  : sitPhase === "up"
                    ? Math.min(1, (s.elapsed - p.seatPose.startedAt) / STAND_UP_TIME)
                    : 1;
              p.pilot.input = idleInput(p.seatPose.yaw);
              p.pilot.pose = {
                kind: "sit",
                at: p.seatPose.at,
                seatTop: p.seatPose.seatTop,
                yaw: p.seatPose.yaw,
                phase: sitPhase,
                progress: prog,
                from: p.seatPose.from,
                fromYaw: p.seatPose.fromYaw,
              };
              p.pilot.speedScale = 0;
            }
          }
        } else {
          setSeatPassThrough(p.doll, false);
          if (!s.carry || (s.carry.officerId !== p.id && s.carry.thiefId !== p.id)) {
            p.pilot.pose = undefined;
          }
          const bonus = isSeeker ? 1 + s.settings.speedBonus / 100 : 1;
          p.pilot.speedScale = s.carry?.officerId === p.id ? Math.max(1.04, 1 + (s.settings.speedBonus * 0.7) / 100) : bonus;
          // Allow holding Left/Right click to pick up scattered campus props into either hand!
          if (!p.bot && s.carry?.officerId !== p.id && s.carry?.thiefId !== p.id) {
            acquireSchoolProp(world, s.throwables, p, "L", s.elapsed);
            acquireSchoolProp(world, s.throwables, p, "R", s.elapsed);
          }
        }

        steer(world, p.doll, p.pilot, subDt, s.elapsed);
      }

      // 2b. Drive all 13 physical Đội Nghi Lễ NPCs (sleep at 0ms CPU while settled & far; wake instantly on approach/bump/grab!)
      const activePeople = s.people.filter((p) => !p.away);
      const activePilots = activePeople.filter((p) => p.pilot).map((p) => p.pilot!);
      for (const member of s.ceremony) {
        if (driveCeremonyMember(member, activePilots, activePeople, space, subDt, s.elapsed)) {
          steer(world, member.doll, member.pilot, subDt, s.elapsed);
        }
      }

      // 2c. Advance Cô Giáo cycling around the schoolyard loop & sync her kinematic bike collider
      stepTeacherPatrol(s.teacher, activePeople, subDt);
      syncTeacherBody(s.physics.teacherBody, s.teacher);

      // 2d. Keep held throwable props aligned with player aim before stepping Rapier
      prepareHeldSchoolProps(world, s.throwables, activePeople, subDt, s.elapsed);

      // 3. Step real Rapier3D physics world!
      world.timestep = subDt;
      world.step();

      // 3b. Detect thrown-prop impacts -> stun victim & break Seeker's carry if they were carrying a teammate!
      for (const hit of resolveSchoolPropHits(world, s.throwables, activePeople, s.elapsed)) {
        s.propHitCount++;
        const thrower = s.people.find((item) => item.id === hit.throwerId);
        const victim = s.people.find((item) => item.id === hit.victimId);
        const propName = SCHOOL_PROP_SPECS[hit.kind].label.toLowerCase();
        if (s.carry && s.carry.officerId === hit.victimId) {
          const thief = s.people.find((item) => item.id === s.carry?.thiefId);
          detachCaptive(world, s.carry);
          s.carry = null;
          if (victim?.pilot) victim.pilot.pose = undefined;
          if (thief) {
            thief.immuneUntil = s.elapsed + RESCUE_IMMUNE_SECONDS;
            if (thief.pilot) thief.pilot.pose = undefined;
            if (thief.doll) {
              for (const body of thief.doll.bodies) body.applyImpulse(v3(0, 2.2 * body.mass(), 0), true);
            }
          }
          announce(
            s,
            `${thrower?.name ?? "Người chơi"} ném ${propName} làm choáng ${victim?.name ?? "người đi tìm"}, giải cứu ${thief?.name ?? "đồng đội"}!`,
          );
        } else {
          announce(s, `${thrower?.name ?? "Người chơi"} ném ${propName} làm choáng ${victim?.name ?? "người chơi"}!`);
        }
      }

      for (const p of s.people) {
        if (!p.away) syncPoseFromDoll(p);
      }
    }

    // 4. Auto-deposit carried Hider when Seeker reaches the Flagpole zone!
    if (s.phase === "seek" && s.carry && seeker) {
      if (nearFlagpole(seeker, FLAG_DEPOSIT_AUTO_RADIUS)) {
        depositCarriedAtFlagpole(s);
      }
    }

    // 5. Touch-Rescue checks!
    if (s.phase === "seek") {
      const freeHiders = stillFree(s);
      // (a) Free Hider touching ANY captured Hider sitting at the Flagpole -> instant release!
      const captives = s.people.filter((p) => p.jailed && !p.away);
      for (const hider of freeHiders) {
        for (const captive of captives) {
          if (!captive.jailed) continue;
          if (flatDistance(hider, captive) <= RESCUE_TOUCH_RADIUS && Math.abs(hider.y - captive.y) < 1.6) {
            captive.jailed = false;
            captive.captiveSlot = -1;
            captive.immuneUntil = s.elapsed + RESCUE_IMMUNE_SECONDS;
            if (captive.pilot) captive.pilot.pose = undefined;
            if (captive.doll) {
              for (const body of captive.doll.bodies) body.applyImpulse(v3(0, 2.2 * body.mass(), 0), true);
            }
            announce(s, `${hider.name} đã chạm giải cứu ${captive.name} ở Cột Cờ!`);
          }
        }
      }

      // (b) Free Hider touching / ramming the Seeker while carrying a teammate -> drops & rescues them!
      if (s.carry && seeker) {
        for (const hider of freeHiders) {
          if (flatDistance(hider, seeker) <= CARRY_RAM_RADIUS && Math.abs(hider.y - seeker.y) < 1.6) {
            breakCarryRescue(s, hider);
            break;
          }
        }
      }
    }

    // 6. Round phase timer (`hide` 5 -> 100 then `seek` -> `end`)
    s.seconds -= dt;
    if (s.seconds <= 0) {
      if (s.phase === "hide") {
        s.seconds = s.settings.seek;
        s.phase = "seek";
        if (seeker?.pilot) seeker.pilot.pose = undefined;
        announce(s, `100 rồi! ${seeker?.name ?? "Người đi tìm"} bắt đầu đi tìm!`);
      } else {
        s.seconds = 0;
        s.phase = "end";
      }
    }
  },

  getPlayerView: playerView,

  getResult(s) {
    if (s.phase !== "end") return null;
    const foundAll = !stillHiding(s).length;
    return {
      matchId: s.matchId,
      outcome: "completed",
      standings: s.people
        .filter((p) => !p.bot)
        .map((p) => ({
          playerId: p.id,
          rank: p.away ? null : (s.seeker === p.id) === foundAll ? 1 : 2,
          status: p.away ? "disconnected" : "finished",
        })),
    };
  },
};
