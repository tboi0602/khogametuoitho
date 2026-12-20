import { mapInfo, type MapId } from "./maps/catalog";
import { areaHint, practiceSpots } from "./maps/locations";
import {
  chooseHunters,
  hunterCount,
  moveInLobby,
  lobbySeats,
  lobbySeconds,
  portalSeconds,
  hiderSpawnX,
  hiderSpawnZ,
} from "./lobby";
import type { RealtimeGameRules, Player } from "@/core/game/contracts";
import { parseAction, type Action } from "./actions";
import { blank, uniform } from "./paint/skin";
import { fits, poses } from "./doll";
import { canStand, movePlayer, spawnMotion, type Motion } from "./movement";
import { exposure, target, type Eye } from "./sight";
import type { settings } from "./settings";
type Config = Omit<ReturnType<typeof settings>, "map" | "mode" | "seekers"> & {
  map?: MapId;
  mode?: "standard" | "oni" | "double";
  seekers?: number;
  round: number;
};
type Phase = "lobby" | "portal" | "hide" | "sync" | "seek" | "reveal" | "end";
function doll(mapId: MapId, id: string, x: number, z: number, skin = blank) {
  return {
    id,
    x,
    z,
    ...spawnMotion(mapId),
    pose: 0,
    turn: 0,
    skin,
    seq: 0,
    caught: false,
    points: 0,
    closest: Infinity,
    mark: null as Eye | null,
    peek: null as Eye | null,
  };
}
export type Doll = ReturnType<typeof doll>;
function hunterEye(mapId: MapId, id: string, x = 0, z = -1.48, yaw = 0) {
  return {
    ...spawnMotion(mapId),
    id,
    third: true,
    x,
    z,
    yaw,
    pitch: -0.13,
    cool: 0,
  };
}
export type Hunter = ReturnType<typeof hunterEye>;
function create(
  players: readonly Player[],
  config: Config,
  random: () => number,
  matchId: string,
) {
  const mapId = mapInfo(config.map).value;
  const solo = players.length === 1;
  return {
    players,
    config,
    random,
    matchId,
    solo,
    lobby: lobbySeats(players),
    seeker: "",
    dolls: [] as Doll[],
    phase: "lobby" as Phase,
    time: lobbySeconds,
    eye: hunterEye(mapId, ""),
    eyes: [] as Hunter[],
    shots: 0,
    hits: 0,
    ready: new Set<string>(),
    again: new Set<string>(),
    loungeRequested: false,
    received: new Map<string, Set<string>>(),
    motion: new Map<string, Motion>(),
    tick: 0,
    reason: "",
    hint: "",
    lastPaint: new Map<string, number>(),
  };
}
type State = ReturnType<typeof create>;
function change(s: State, phase: Phase, time: number) {
  s.phase = phase;
  s.time = time;
  s.ready.clear();
  s.motion.clear();
  s.tick = 0;
}
function reveal(s: State) {
  change(s, "reveal", 20);
}
function end(s: State, reason = "") {
  change(s, "end", 0);
  s.reason = reason;
}
function waiting(s: State, id: string) {
  return s.dolls.find((d) => !s.received.get(id)?.has(d.id));
}
function view(s: State, id: string) {
  const { phase, time, solo, shots, hits, hint, reason } = s;
  const mine = s.eyes.find((e) => e.id === id);
  const lead = mine ?? s.eyes[0] ?? s.eye;
  const seeker = mine ? id : s.seeker;
  const atGate = phase === "lobby" || phase === "portal";
  const preparing = phase === "hide" || atGate;
  const results = phase === "reveal" || phase === "end";
  const update = preparing ? undefined : waiting(s, id);
  return {
    phase,
    time,
    matchId: s.matchId,
    lobby: atGate ? s.lobby.map((p) => ({ ...p })) : [],
    eye: { ...lead },
    seeker,
    seekers: s.eyes.map((e) => e.id),
    others: s.eyes
      .filter((e) => e !== lead)
      .map((e) => ({ id: e.id, eye: { ...e } })),
    mode: s.config.mode ?? "standard",
    solo,
    shots,
    hits,
    cool: lead.cool,
    hint,
    reason,
    ready: [...s.ready],
    again: [...s.again],
    loungeRequested: s.loungeRequested,
    update: update && { id: update.id, seq: update.seq, skin: update.skin },
    dolls: s.dolls
      .filter(() => !atGate && (!preparing || !mine || solo))
      .map((d) => ({
        id: d.id,
        name: s.players.find((p) => p.id === d.id)?.name ?? d.id,
        x: d.x,
        z: d.z,
        y: d.y,
        climbing: d.climbing,
        ground: d.ground,
        steps: d.steps,
        crouch: d.crouch,
        vy: d.vy,
        pose: d.pose,
        turn: d.turn,
        seq: d.seq,
        skin: d.skin,
        caught: d.caught,
        mark: d.mark,
        running: d.running,
        // Hiders share a live scoreboard; seekers only learn scores at the
        // reveal, so a ticking score can't tell them someone is in view.
        points:
          results || !s.eyes.some((e) => e.id === id)
            ? Math.floor(d.points)
            : 0,
        closest: results && Number.isFinite(d.closest) ? d.closest : null,
        peek: results ? d.peek : null,
      })),
  };
}
export type View = ReturnType<typeof view>;
// Increasing Oni: a caught hider continues as a seeker from where they fell.
function recruit(s: State, caught: Doll, by: Hunter) {
  const eye = hunterEye(s.eye.mapId, caught.id, caught.x, caught.z, by.yaw);
  eye.y = caught.y;
  eye.ground = false;
  const spots = [[0, 0]];
  for (const r of [0.3, 0.6, 0.9])
    for (let i = 0; i < 8; i++)
      spots.push([Math.cos((i * Math.PI) / 4) * r, Math.sin((i * Math.PI) / 4) * r]);
  const free = spots.find(([dx, dz]) => {
    eye.x = caught.x + dx;
    eye.z = caught.z + dz;
    return canStand(eye);
  });
  if (!free) {
    eye.x = caught.x;
    eye.z = caught.z;
  }
  eye.cool = 1;
  s.motion.delete(caught.id);
  s.eyes.push(eye);
}
function practice(s: State) {
  const candidates = practiceSpots(s.eye.mapId).map(([id, x, z, shade]) =>
    doll(s.eye.mapId, id, x, z, uniform(shade)),
  );

  while (s.dolls.length < 3 && candidates.length) {
    const [p] = candidates.splice(
      Math.floor(s.random() * candidates.length),
      1,
    );
    if (p.id === "Gió") p.turn = 3;
    if (p.id === "Bi" || p.id === "Kem") p.pose = 1;
    if (fits(p, s.dolls)) s.dolls.push(p);
  }
}
function advance(s: State) {
  switch (s.phase) {
    case "lobby":
      const ids = s.solo
        ? [s.lobby[0].id]
        : chooseHunters(
            s.lobby,
            s.config.round,
            s.random,
            hunterCount(s.lobby.length, s.config.seekers ?? (s.config.mode === "double" ? 2 : 1)),
          );
      s.seeker = ids[0];
      s.eye.id = ids[0];
      s.eyes = ids.map((id, i) => (i ? hunterEye(s.eye.mapId, id) : s.eye));
      s.dolls = s.lobby
        .filter((p) => s.solo || !ids.includes(p.id))
        .map((p, i) => doll(s.eye.mapId, p.id, hiderSpawnX[i], hiderSpawnZ));
      change(s, "portal", portalSeconds);
      break;
    case "portal":
      change(s, "hide", s.config.hide);
      break;
    case "hide":
      // Keep wall grips but resolve airborne positions before freezing the round.
      for (const d of s.dolls) {
        if (!d.climbing && !d.ground) {
          d.vy = 0;
          for (let i = 0; i < 80 && !d.ground; i++)
            movePlayer(d, undefined, s.dolls, s.eyes, 1 / 60);
        }
      }
      if (s.solo) practice(s);
      change(s, "sync", 12);
      break;
    case "sync":
      // A missing ACK must not abort a round. The host state remains
      // authoritative and the client can receive the pending skin update
      // while the seeker phase is already running.
      change(s, "seek", s.config.seek);
      break;
    case "seek":
      reveal(s);
      break;
    case "reveal":
      end(s);
      break;
  }
}
export function reconcile(s: State, players: Player[]) {
  if (s.phase === "end" || s.phase === "reveal") return;
  const ids = new Set(players.map((p) => p.id));
  if (s.phase === "lobby" || s.phase === "portal") {
    s.lobby = s.lobby.filter((p) => ids.has(p.id));
    s.players = s.players.filter((p) => ids.has(p.id));
    if (!s.solo && s.lobby.length < 2) return end(s, "Không đủ người chơi.");
    if (s.phase === "lobby") return;
  }
  s.eyes = s.eyes.filter((e) => ids.has(e.id));
  if (!s.eyes.length) return end(s, "Người tìm đã rời phòng.");
  if (!ids.has(s.seeker)) {
    s.eye = s.eyes[0];
    s.seeker = s.eye.id;
  }
  s.dolls = s.dolls.filter((d) => ids.has(d.id));
  s.players = s.players.filter((p) => ids.has(p.id));
  if (s.dolls.every((d) => d.caught)) end(s, "Người trốn cuối đã rời phòng.");
}
export const rules: RealtimeGameRules<State, Action, View, Config> = {
  mode: "realtime",
  parseAction,
  create: ({ players, settings, random, matchId }) =>
    create(players, settings, random, matchId),
  getPlayerView: view,
  apply(s, id, a, now) {
    if (!s.players.some((player) => player.id === id)) return false;
    const p = s.dolls.find((d) => d.id === id);
    if (a.type === "lounge" && s.phase === "end") {
      if (s.loungeRequested) return false;
      s.loungeRequested = true;
      return true;
    }
    if (a.type === "again" && s.phase === "end") {
      if (s.again.has(id) || s.loungeRequested) return false;
      s.again.add(id);
      return true;
    }
    if (
      a.type === "received" &&
      s.phase === "sync" &&
      s.dolls.some((d) => d.id === a.id && d.seq === a.seq)
    ) {
      if (!s.received.has(id)) s.received.set(id, new Set());
      s.received.get(id)!.add(a.id);
      return true;
    }
    if (
      a.type === "ready" &&
      ((s.phase === "hide" && p) || s.phase === "reveal")
    ) {
      s.ready.add(id);
      s.motion.delete(id);
      return true;
    }
    const hiding = s.phase === "hide" && p && !s.ready.has(id);
    const movingHider = s.phase === "seek" && p && !p.caught;
    const hunter = s.phase === "seek" ? s.eyes.find((e) => e.id === id) : undefined;
    const seeking = !!hunter;
    const choosing = s.phase === "lobby" && s.lobby.some((p) => p.id === id);
    if (a.type === "move" && (choosing || hiding || movingHider || seeking)) {
      s.motion.set(id, {
        dx: a.dx,
        dz: a.dz,
        ttl: 0.26,
        run: !!a.run,
        prone: seeking && !!a.prone,
        jump: !!a.jump,
        crouch: !!a.crouch,
      });
      if (hunter) {
        hunter.third = !!a.third;
        hunter.yaw = a.yaw;
        hunter.pitch = a.pitch;
      }
      return true;
    }
    if (a.type === "fire" && hunter && hunter.cool <= 0 && s.time > 0) {
      hunter.third = !!a.third;
      hunter.yaw = a.yaw;
      hunter.pitch = a.pitch;
      const hit = target(
        hunter,
        s.dolls.filter((d) => !d.caught),
      );
      s.shots++;
      hunter.cool = hit ? 0.6 : 2;
      if (hit) {
        hit.caught = true;
        hit.mark = { ...hunter };
        s.hits++;
        if (s.config.mode === "oni" && !s.solo) recruit(s, hit, hunter);
        if (s.dolls.every((d) => d.caught)) reveal(s);
      }
      return true;
    }
    // Everyone may practise painting while waiting in the lobby.
    const seat = s.phase === "lobby" && s.lobby.find((q) => q.id === id);
    if (seat && a.type === "paint") {
      if (a.seq <= seat.seq || now - (s.lastPaint.get(id) ?? -Infinity) < 80)
        return false;
      seat.skin = a.skin;
      seat.seq = a.seq;
      s.lastPaint.set(id, now);
      return true;
    }
    if (!p || (!hiding && !(movingHider && a.type === "paint"))) return false;
    if (
      a.type === "paint" &&
      a.seq > p.seq &&
      now - (s.lastPaint.get(id) ?? -Infinity) >= 80
    ) {
      p.skin = a.skin;
      p.seq = a.seq;
      s.lastPaint.set(id, now);
      return true;
    }
    if (a.type === "face") {
      if (
        !fits(
          { ...p, turn: a.turn },
          s.dolls.filter((d) => d !== p),
        )
      )
        return false;
      p.turn = a.turn;
      return true;
    }
    if (a.type === "stance") {
      if (
        !fits(
          { ...p, pose: a.pose },
          s.dolls.filter((d) => d !== p),
        )
      )
        return false;
      p.pose = a.pose;
      return true;
    }
    if (a.type === "pose" || a.type === "rotate") {
      const key = a.type === "pose" ? "pose" : "turn";
      const old = p[key];
      const count = key === "pose" ? poses.length : 4;
      for (let i = 1; i <= count; i++) {
        p[key] = (old + i) % count;
        if (fits(p, s.dolls)) break;
      }
      return p[key] !== old;
    }
    return false;
  },
  step(s, dt) {
    if (s.phase === "end") return;
    if (s.phase === "lobby")
      for (const p of s.lobby)
        moveInLobby(p, s.motion.get(p.id), Math.min(s.time, dt), s.lobby);
    s.time -= dt;
    if (s.phase === "sync" && s.players.every((p) => !waiting(s, p.id)))
      change(s, "seek", s.config.seek);
    if (
      s.time <= 1e-8 ||
      (s.phase === "hide" && s.dolls.every((p) => s.ready.has(p.id))) ||
      (s.phase === "reveal" && s.players.every((p) => s.ready.has(p.id)))
    ) {
      advance(s);
      return;
    }
    if (s.phase === "hide") {
      for (const d of s.dolls)
        if (!s.ready.has(d.id))
          movePlayer(d, s.motion.get(d.id), s.dolls, s.eyes, dt);
    } else if (s.phase === "seek") {
      for (const e of s.eyes) {
        movePlayer(e, s.motion.get(e.id), s.dolls, s.eyes, dt);
        e.cool = Math.max(0, e.cool - dt);
      }
      for (const d of s.dolls)
        if (!d.caught)
          movePlayer(d, s.motion.get(d.id), s.dolls, s.eyes, dt);
    }
    if (s.phase !== "seek") return;
    s.tick += dt;
    if (s.tick < 0.2) return;
    s.tick = 0;
    const alive = s.dolls.filter((d) => !d.caught);
    // The whistle hint comes in the final third (at most the last 30 s).
    if (s.time <= Math.min(30, s.config.seek / 3) && !s.hint && alive.length) {
      const d = alive[0];
      s.hint = areaHint(s.eye.mapId, d.x, d.z);
    }
    // A seeker who looks past an uncaught hider pays them in "nerve" points:
    // faster the more squarely and closely they were looked at.
    for (const d of alive) {
      let gain = 0;
      for (const e of s.eyes) {
        const distance = Math.hypot(d.x - e.x, d.z - e.z);
        if (distance > 14) continue;
        const centred = exposure(e, d, alive);
        if (!centred) continue;
        const near = distance < 2.5 ? 1.6 : distance < 5 ? 1 : 0.55;
        gain = Math.max(gain, (0.08 + 0.52 * centred * centred) * near);
        if (distance < d.closest) {
          d.closest = distance;
          d.peek = { ...e };
        }
      }
      d.points += gain;
    }
  },
  getResult(s) {
    if (s.phase !== "end") return null;
    const found = s.dolls.every((d) => d.caught);
    return {
      matchId: s.matchId,
      outcome: s.reason ? "aborted" : "completed",
      reason: s.reason,
      standings: s.players.map((p) => ({
        playerId: p.id,
        status: "finished",
        rank: s.reason
          ? null
          : s.eyes.some((e) => e.id === p.id) === found
            ? 1
            : 2,
      })),
    };
  },
};
