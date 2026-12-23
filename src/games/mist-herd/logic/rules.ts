import { moveCharacter } from "./character";
import {
  beginChange,
  advanceChange,
  phaseAt,
  type ChangeEvent,
} from "./transformation";
import { strike, inReach } from "./wendigo";
import {
  BARRICADE_MAX_HP,
  applyBarricade,
  canBarricade,
} from "./barricade";
import {
  buildSummary,
  emptyStats,
  type MatchSummary,
  type SeriesCarry,
} from "./scoring";
import { settings as normalize, type Config } from "./settings";
import type { Mark } from "./contacts";
import type { MapId } from "./maps";
import { advanceSpell, type Flight } from "./spell";
import type { CreateContext, RealtimeGameRules } from "@/core/game/contracts";
import {
  bearing,
  distance,
  free,
  forage,
  inBounds,
  nearDoor,
  doorway,
  hunterSeat,
  inside,
} from "./forest";

type Input = {
  yaw: number;
  pitch?: number;
  vote?: boolean;
  jump?: boolean;
  aim?: boolean;
  draw?: boolean;
  door?: boolean;
  dash?: boolean;
  forward: number;
  side: number;
  run: boolean;
  use: boolean;
  call: boolean;
};
const idle: Input = {
  yaw: 0,
  forward: 0,
  side: 0,
  run: false,
  use: false,
  call: false,
};
type Settings = {
  config?: Config;
  soloDeer: boolean;
  map?: MapId;
  hunterId?: string;
  series?: SeriesCarry;
  connected?: () => readonly { id: string }[];
};
type Winner = "hunter" | "herd" | null;
function create({
  players,
  matchId,
  random,
  settings,
}: CreateContext<Settings>) {
  const config = normalize(settings.config);
  const map = settings.map ?? config.map;
  const edge = config.mapSize / 2;
  const spawn = edge - 3;
  const solo = players.length === 1;
  const size = solo ? config.practice : players.length;
  const { hunters, npc } = config.rows[size - 2];
  const ids = players.map((p) => p.id);
  const owners: (string | null)[] = Array(hunters).fill(null);
  if (!solo || !settings.soloDeer) {
    for (let i = 0; i < hunters && ids.length; i++) {
      const chosen = i === 0 ? ids.indexOf(settings.hunterId ?? "") : -1;
      owners[i] = ids.splice(
        chosen >= 0 ? chosen : Math.floor(random() * ids.length),
        1,
      )[0];
    }
  }
  const herd: (string | null)[] = Array.from(
    { length: size - hunters },
    (_, i) => ids[i] ?? null,
  );
  const actors = Array.from({ length: size + npc }, (_, i) => {
    const hunter = i < hunters;
    let p = { ...hunterSeat };
    if (hunter && i) {
      p.x = (i % 2 ? 1 : -1) * (1 + Math.floor((i - 1) / 4));
      p.z += Math.floor((i - 1) / 2) % 2 ? 1 : -1;
    }
    if (!hunter) {
      for (let n = 0; n < 80; n++) {
        p = { x: random() * (2 * spawn) - spawn, z: random() * (2 * spawn) - spawn };
        if (!inside(p, 1) && free(p, false, map)) break;
      }
      if (inside(p, 1) || !free(p, false, map)) p = { x: 0, z: 0 };
    }
    return {
      ...p,
      hunter,
      owner: owners[i] ?? null,
      flight: null as Flight | null,
      casting: 0,
      doorAction: 0,
      prepared: 0,
      target: false,
      alive: true,
      food: 100,
      cool: 0,
      call: 0,
      think: 0,
      age: 0,
      leap: 0,
      gas: 0,
      boostYaw: 0,
      glideX: 0,
      glideZ: 0,
      input: { ...idle, yaw: hunter ? Math.PI : random() * 6.28 },
      facing: hunter ? Math.PI : random() * 6.28,
      moving: false,
      eating: false,
      barricaded: false,
      stats: emptyStats(),
    };
  });
  const slots = actors.slice(hunters);
  for (const owner of herd) {
    const a = slots.splice(Math.floor(random() * slots.length), 1)[0];
    a.owner = owner;
    a.target = true;
  }
  return {
    actors,
    hunters,
    timers: config.timers,
    features: {
      barricade: config.barricade,
    },
    barricadeHp: 0,
    barricadeUsed: false,
    barricadeHit: 0,
    tick: 0,
    votes: new Set<string>(),
    participants: players.map((p) => p.id),
    names: Object.fromEntries(players.map((p) => [p.id, p.name])) as Record<
      string,
      string
    >,
    connected: settings.connected,
    seated: true,
    edge,
    map,
    random,
    matchId,
    time: config.timers.day,
    hide: config.timers.hide,
    open: false,
    latch: 0,
    shot: 0,
    hit: 0,
    get flight() {
      return actors[0].flight;
    },
    marks: [] as Mark[],
    night: false,
    change: null as ChangeEvent | null,
    sanity: 3,
    winner: null as Winner,
    series: settings.series ?? null,
    summary: null as MatchSummary | null,
    summaryWinner: null as Winner,
    flash: 0,
    feedback: "",
    // Keep bush indices stable. Out-of-bounds berries never ripen.
    berries: forage[map].map((p) => inBounds(p, edge) ? 0 : Infinity),
  };
}
export type State = ReturnType<typeof create>;
type Actor = State["actors"][number];
function closestHunter(s: State, a: Actor) {
  let h = s.actors[0];
  for (let i = 1; i < s.hunters; i++) {
    const p = s.actors[i];
    if (p.alive && (!h.alive || distance(a, p) < distance(a, h))) h = p;
  }
  return h;
}
function automate(s: State, a: Actor, dt: number) {
  a.think -= dt;
  if (a.think > 0) return;
  const h = closestHunter(s, a),
    r = s.random;
  a.think = 0.7 + r() * 2;
  a.input = { ...idle, yaw: r() * Math.PI * 2, forward: r() < 0.7 ? 1 : 0 };
  const u = a.input;
  if (a.hunter) {
    // Walk the practice hunter out through the same door as a human.
    if (inside(a) || (nearDoor(a) && a.z > doorway.z - 0.7)) {
      u.yaw = bearing(a, { x: doorway.x, z: doorway.z - 1 });
      u.forward = 1;
      u.door = !s.open && nearDoor(a);
      a.think = 0.1;
      return;
    }
    if (a.prepared > 0) {
      u.yaw = a.boostYaw;
      u.forward = 0;
      u.use = !s.night;
      a.prepared = 0;
      a.think = 1.1;
      return;
    }
    const target = s.actors.find((d) => d.target && d.alive);
    if (!target) return;
    // The practice scout follows conspicuous movement but can be fooled by grazing.
    const suspicious = target.input.run || target.call > s.timers.call - 2;
    const follows =
      s.night || suspicious || r() < (target.eating ? 0.08 : 0.32);
    if (follows) u.yaw = bearing(a, target) + (s.night ? Math.PI : 0);
    u.forward = 1;
    u.run = follows;
    u.use =
      !s.night && distance(a, target) < 14 && r() < (suspicious ? 0.85 : 0.24);
    a.think = 1.6;
    if (u.use) {
      u.use = false;
      u.draw = true;
      a.prepared = 1;
      a.boostYaw = u.yaw;
      a.think = 0.68;
    } else if (!s.night && r() < 0.25) {
      u.aim = true;
      u.forward = 0;
    }
  } else if (a.target && (s.night || distance(a, h) < 8)) {
    if (s.night && inside(h) && !inside(a) && !nearDoor(a)) {
      u.yaw = bearing(a, doorway);
      u.run = true;
      u.forward = 1;
      a.think = 0.25;
      return;
    }
    if (s.night && inside(h) && !s.open && s.barricadeHp > 0 && nearDoor(a)) {
      u.yaw = bearing(a, doorway);
      u.forward = 0;
      u.use = true;
      a.think = 0.45;
      return;
    }
    u.door = s.night && inside(h) && !s.open && nearDoor(a);
    u.use = s.night && distance(a, h) < 2.25;
    u.yaw = bearing(a, h) + (s.night ? 0 : Math.PI);
    u.forward = 1;
    u.run = true;
    a.think = 0.35;
  } else if (a.target && a.food < 65) {
    const bush = forage[s.map]
      .filter((_, i) => !s.berries[i])
      .sort((b, c) => distance(a, b) - distance(a, c))[0];
    if (bush) {
      u.yaw = bearing(a, bush);
      u.forward = 1;
      u.use = true;
      a.think = 0.35;
    }
  } else u.use = !u.forward;
  if (
    !free({ x: a.x + Math.sin(u.yaw), z: a.z - Math.cos(u.yaw) }, s.open, s.map, s.edge)
  )
    u.yaw += 1.8;
}
function view(s: State, id: string) {
  const me = s.actors.findIndex((a) => a.owner === id);
  const hunter = me < s.hunters;
  const focus = hunter ? s.actors[me] : closestHunter(s, s.actors[me]);
  const connected = s.winner ? s.connected?.() : undefined;
  const voters = connected
    ? s.participants.filter((id) => connected.some((p) => p.id === id))
    : s.participants;
  const count = voters.filter((id) => s.votes.has(id)).length;
  const focusIdx = s.actors.indexOf(focus);
  const meActor = s.actors[me];
  const roster = s.actors
    .filter((a) => a.owner !== null)
    .map((a) => ({
      id: a.owner!,
      name: s.names[a.owner!] || (a.hunter ? "Thợ săn" : "Hươu"),
      hunter: a.hunter,
      alive: a.alive,
      spirit: !a.hunter && s.night && a.alive,
      me: a.owner === id,
    }));
  const markers: {
    actor: number;
    name: string;
    tone: "ally" | "enemy";
    clamp: boolean;
  }[] = [];
  for (let idx = 0; idx < s.actors.length; idx++) {
    const a = s.actors[idx];
    if (idx === me || !a.alive) continue;
    if (a.owner !== null && a.hunter === hunter) {
      markers.push({
        actor: idx,
        name: s.names[a.owner] || (a.hunter ? "Thợ săn" : "Hươu"),
        tone: "ally",
        clamp: false,
      });
    } else if (!hunter && !s.night && meActor?.alive && a.hunter) {
      markers.push({
        actor: idx,
        name: a.owner ? s.names[a.owner] || "Thợ săn" : "Thợ săn",
        tone: "enemy",
        clamp: idx === focusIdx,
      });
    } else if (hunter && s.night && a.target) {
      markers.push({
        actor: idx,
        name: a.owner ? s.names[a.owner] || "Quỷ hươu" : "Quỷ hươu",
        tone: "enemy",
        clamp: false,
      });
    }
  }
  return {
    me,
    hunter,
    hunters: s.hunters,
    focus: focusIdx,
    roster,
    markers,
    tick: s.tick,
    change: s.change
      ? {
          tick: s.change.tick,
          age: s.change.age,
          spot: hunter ? s.change.spots[me] : null,
          phase: phaseAt(s.change.age),
        }
      : null,
    attackCooldown: hunter ? 0 : s.actors[me].cool,
    inReach:
      !hunter &&
      s.night &&
      !s.change &&
      !s.winner &&
      s.actors[me].alive &&
      !!inReach(s, s.actors[me]),
    seated: s.seated,
    matchId: s.matchId,
    rematch: {
      voted: s.votes.has(id),
      count,
      total: voters.length,
      unanimous:
        !!s.winner &&
        count === voters.length &&
        count > 0 &&
        (connected?.length ?? voters.length) >= (s.participants.length === 1 ? 1 : 2),
    },
    map: s.map,
    edge: s.edge,
    dayDuration: s.timers.day,
    features: s.features,
    barricade: {
      hp: s.barricadeHp,
      max: BARRICADE_MAX_HP,
      used: s.barricadeUsed,
      hit: s.barricadeHit,
      canSet: !!meActor && canBarricade(s, meActor),
    },
    time: Math.ceil(s.time),
    open: s.open,
    shot: s.shot,
    hit: s.hit,
    marks: s.marks.slice(),
    flight: focus.flight ? { ...focus.flight } : null,
    flights: s.actors
      .slice(0, s.hunters)
      .flatMap((a) => (a.flight ? [{ ...a.flight }] : [])),
    aim: !s.night && !!focus.input.aim,
    draw:
      !s.night && !s.hide && !focus.cool && !focus.flight && !!focus.input.draw,
    cooldown: Math.ceil(s.actors[me]?.gas ?? 0),
    dashMax: s.timers.dash,
    callCooldown: Math.ceil(s.actors[me]?.call ?? 0),
    callMax: s.timers.call,
    bowCooldown:
      hunter && meActor ? +Math.min(1, Math.max(0, meActor.cool / 1.15)).toFixed(2) : 0,
    hide: Math.ceil(s.hide),
    night: s.night,
    sanity: s.sanity,
    winner: s.winner,
    summary: s.winner
      ? s.summary && s.summaryWinner === s.winner
        ? s.summary
        : ((s.summaryWinner = s.winner), (s.summary = buildSummary(s)))
      : null,
    starved:
      s.actors.some((a) => a.target) &&
      s.actors.every((a) => !a.target || (!a.alive && a.food <= 0)),
    berries: s.berries.map((t) => !t),
    remaining: s.actors.filter((a) => a.target && a.alive).length,
    food: Math.ceil(s.actors[me]?.food ?? 0),
    flash: s.flash,
    feedback: s.feedback,
    ready: !s.actors[me]?.cool && !focus.flight,
    actors: (hunter && s.hide ? s.actors.slice(0, s.hunters) : s.actors).map(
      (a) => ({
        ...(a.hunter
          ? {
              action: !a.alive
                ? "idle"
                : a.doorAction > 0
                  ? "door"
                  : s.night
                    ? "idle"
                    : a.casting > 0
                      ? "release"
                      : a.input.aim
                        ? "look"
                        : !s.hide && !a.cool && !a.flight && a.input.draw
                          ? "draw"
                          : "idle",
              pitch: a.input.pitch ?? 0,
            }
          : {}),
        x: +a.x.toFixed(2),
        z: +a.z.toFixed(2),
        yaw: +a.facing.toFixed(3),
        pitch: +(a.input.pitch ?? 0).toFixed(2),
        alive: a.alive,
        eating: a.eating,
        hungry:
          !a.hunter &&
          a.target &&
          a.alive &&
          !s.night &&
          !s.hide &&
          a.food < 30 &&
          !!meActor &&
          distance(a, meActor) <= 14,
        moving: a.moving,
        running: a.moving && a.input.run,
        jump: Math.max(0, 1 - (0.95 - a.leap) / 0.7),
        strike: s.night && a.cool > 0.46,
        calling: a.call > s.timers.call - 2,
        boost: Math.max(0, a.gas - s.timers.dash + 0.9),
        spirit: s.night && a.target && a.alive,
      }),
    ),
  };
}
export type View = ReturnType<typeof view>;
export const rules: RealtimeGameRules<State, Input, View, Settings> = {
  mode: "realtime",
  create,
  getPlayerView: view,
  parseAction(raw) {
    if (!raw || typeof raw !== "object") return null;
    const {
      yaw,
      pitch = -0.045,
      vote,
      jump = false,
      aim = false,
      draw = false,
      dash = false,
      door = false,
      forward,
      side,
      run,
      use,
      call,
    } = raw as Input;
    if (
      (vote !== undefined && typeof vote !== "boolean") ||
      !Number.isFinite(pitch) ||
      Math.abs(pitch) > 1.3 ||
      typeof jump !== "boolean" ||
      !Number.isFinite(yaw) ||
      Math.abs(yaw) > 100 ||
      ![forward, side].every((v) => Number.isFinite(v) && Math.abs(v) <= 1) ||
      ![run, use, call, aim, draw, dash, door].every(
        (v) => typeof v === "boolean",
      )
    )
      return null;
    return {
      yaw,
      pitch,
      vote,
      jump,
      aim,
      draw,
      dash,
      door,
      forward,
      side,
      run,
      use,
      call,
    };
  },
  apply(s, id, input) {
    const a = s.actors.find((p) => p.owner === id);
    if (!a) return false;
    if (input.vote !== undefined) {
      if (!s.winner) return false;
      if (input.vote) s.votes.add(id);
      else s.votes.delete(id);
      return true;
    }
    if (!a.alive || s.change) return false;
    a.input = input;
    a.age = 0;
    return true;
  },
  step(s, dt) {
    s.tick++;
    if (s.change) {
      advanceChange(s, dt);
      for (const a of s.actors) a.leap = Math.max(0, a.leap - dt);
      return;
    }
    const hiding = s.hide > 0;
    if (hiding) s.hide = s.hide - dt < 1e-8 ? 0 : s.hide - dt;
    else if (!s.winner) s.time = Math.max(0, s.time - dt);
    s.latch = Math.max(0, s.latch - dt);
    s.flash = Math.max(0, s.flash - dt);
    s.berries = s.berries.map((t) => Math.max(0, t - dt));
    for (const a of s.actors) {
      if (!a.alive || (hiding && a.hunter && a.owner === null)) continue;
      a.casting = Math.max(0, a.casting - dt);
      a.doorAction = Math.max(0, a.doorAction - dt);
      a.cool = Math.max(0, a.cool - dt);
      a.call = Math.max(0, a.call - dt);
      if (a.owner === null) automate(s, a, dt);
      else if ((a.age += dt) > 0.6) a.input = { ...idle, yaw: a.input.yaw };
      const u = a.input;
      if (
        u.door &&
        !hiding &&
        (a.hunter || (a.target && s.night)) &&
        !s.latch &&
        nearDoor(a)
      ) {
        if (s.barricadeHp > 0) {
          if (a.hunter && inside(a)) {
            a.doorAction = 0.55;
            s.barricadeHp = 0;
            s.open = true;
            s.latch = 1.15;
            s.flash = 0.9;
            s.feedback = "Đã tháo chốt mở cửa";
          } else if (a.target && s.night) {
            s.flash = 0.85;
            s.feedback = `Cửa đã chốt · Vồ để phá (${s.barricadeHp}/${BARRICADE_MAX_HP})`;
          }
        } else if (
          !s.open ||
          !s.actors.some(
            (p) =>
              p.alive &&
              Math.abs(p.z - doorway.z) < 0.46 &&
              Math.abs(p.x) < 1.1,
          )
        ) {
          a.doorAction = 0.55;
          s.open = !s.open;
          s.latch = 1.15;
        }
      }
      u.door = false;
      if (!hiding && !s.winner && (a.owner !== null || a.hunter || a.target))
        a.stats.survivedSec += dt;
      moveCharacter(s, a, dt, hiding);
      if (a.hunter) {
        if (!hiding && !s.night && !s.winner) advanceSpell(s, dt, a);
        else if (s.night && !s.change && !s.winner && u.use)
          applyBarricade(s, a);
        u.use = false;
        continue;
      }
      if (!a.target) continue;
      if (s.night) {
        if (u.use) strike(s, a);
        continue;
      }
      if (u.call && !a.call) a.call = s.timers.call;
      if (hiding || s.winner) continue;
      a.food = Math.max(0, a.food - dt * (u.run && a.moving ? 3 : 1.65));
      if (a.eating) {
        const fruit = forage[s.map];
        const i = fruit.findIndex(
          (p, i) => !s.berries[i] && distance(p, a) < 2,
        );
        if (i >= 0) {
          s.berries[i] = s.timers.respawn;
          a.food = Math.min(100, a.food + fruit[i].nutrition);
          a.stats.berries++;
        }
      }
      if (!a.food) {
        a.alive = false;
        a.stats.cause = "starved";
      }
    }
    if (!s.hide) s.seated = false;
    if (s.winner) return;
    if (!s.actors.some((a) => a.alive && a.target)) {
      s.winner = "hunter";
      for (const a of s.actors) a.flight = null;
      s.summaryWinner = s.winner;
      s.summary = buildSummary(s);
    } else if (!s.night && (s.time <= 0 || !s.sanity)) {
      s.night = true;
      s.change = beginChange(s);
      for (const a of s.actors)
        a.input = { ...idle, yaw: a.input.yaw, pitch: a.input.pitch };
      s.time = s.timers.night;
    } else if (s.night && s.time <= 0 && !s.winner) {
      s.winner = "hunter";
      s.summaryWinner = s.winner;
      s.summary = buildSummary(s);
    }
    if (s.winner && s.summaryWinner !== s.winner) {
      s.summaryWinner = s.winner;
      s.summary = buildSummary(s);
    }
  },
  getResult(s) {
    if (!s.winner) return null;
    return {
      matchId: s.matchId,
      outcome: "completed",
      standings: s.actors.flatMap((a) =>
        a.owner
          ? [
              {
                playerId: a.owner,
                rank: a.target === (s.winner === "herd") ? 1 : 2,
                status: "finished" as const,
              },
            ]
          : [],
      ),
    };
  },
};
