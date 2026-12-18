import { mapInfo, type MapId } from "./maps/catalog";
import { areaHint, practiceSpots } from "./maps/locations";
import {
  chooseHunter,
  moveInLobby,
  lobbySeats,
  lobbySeconds,
  portalSeconds,
} from "./lobby";
import type { RealtimeGameRules, Player } from "@/core/game/contracts";
import { parseAction, type Action } from "./actions";
import { blank, uniform } from "./paint/skin";
import { fits, poses } from "./doll";
import { movePlayer, spawnMotion, type Motion } from "./movement";
import { visible, target, type Eye } from "./sight";
import type { settings } from "./settings";
type Config = Omit<ReturnType<typeof settings>, "map"> & {
  map?: MapId;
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
    eye: {
      ...spawnMotion(mapId),
      third: true,
      x: 0,
      z: -1.48,
      yaw: 0,
      pitch: -0.13,
    },
    shots: 0,
    hits: 0,
    cool: 0,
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
  const { phase, time, eye, seeker, solo, shots, hits, cool, hint, reason } = s;
  const atGate = phase === "lobby" || phase === "portal";
  const preparing = phase === "hide" || atGate;
  const results = phase === "reveal" || phase === "end";
  const update = preparing ? undefined : waiting(s, id);
  return {
    phase,
    time,
    matchId: s.matchId,
    lobby: atGate ? s.lobby.map((p) => ({ ...p })) : [],
    eye: { ...eye },
    seeker,
    solo,
    shots,
    hits,
    cool,
    hint,
    reason,
    ready: [...s.ready],
    again: [...s.again],
    loungeRequested: s.loungeRequested,
    update: update && { id: update.id, seq: update.seq, skin: update.skin },
    dolls: s.dolls
      .filter(() => !atGate && (!preparing || id !== seeker || solo))
      .map((d) => ({
        id: d.id,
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
        caught: d.caught,
        mark: d.mark,
        running: d.running,
        points: results || id === d.id ? Math.floor(d.points) : 0,
        closest: results && Number.isFinite(d.closest) ? d.closest : null,
        peek: results ? d.peek : null,
      })),
  };
}
export type View = ReturnType<typeof view>;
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
      s.seeker = chooseHunter(s.lobby, s.config.round, s.random);
      s.dolls = s.lobby
        .filter((p) => s.solo || p.id !== s.seeker)
        .map((p, i) => doll(s.eye.mapId, p.id, [-0.5, 1, 3, -3, -5][i], -4.21));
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
            movePlayer(d, undefined, s.dolls, s.eye, 1 / 60);
        }
      }
      if (s.solo) practice(s);
      change(s, "sync", 12);
      break;
    case "sync":
      end(s, "Không đồng bộ được màu vẽ.");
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
  if (!ids.has(s.seeker)) return end(s, "Người tìm đã rời phòng.");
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
    const seeking = s.phase === "seek" && s.seeker === id;
    const choosing = s.phase === "lobby" && s.lobby.some((p) => p.id === id);
    if (a.type === "move" && (choosing || hiding || seeking)) {
      s.motion.set(id, {
        dx: a.dx,
        dz: a.dz,
        ttl: 0.26,
        run: !!a.run,
        prone: seeking && !!a.prone,
        jump: !!a.jump,
        crouch: !!a.crouch,
      });
      if (seeking) {
        s.eye.third = !!a.third;
        s.eye.yaw = a.yaw;
        s.eye.pitch = a.pitch;
      }
      return true;
    }
    if (a.type === "fire" && seeking && s.cool <= 0 && s.time > 0) {
      s.eye.third = !!a.third;
      s.eye.yaw = a.yaw;
      s.eye.pitch = a.pitch;
      const hit = target(
        s.eye,
        s.dolls.filter((d) => !d.caught),
      );
      s.shots++;
      s.cool = hit ? 0.6 : 2;
      if (hit) {
        hit.caught = true;
        hit.mark = { ...s.eye };
        s.hits++;
        if (s.dolls.every((d) => d.caught)) reveal(s);
      }
      return true;
    }
    if (!hiding || !p) return false;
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
        moveInLobby(p, s.motion.get(p.id), Math.min(s.time, dt));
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
          movePlayer(d, s.motion.get(d.id), s.dolls, s.eye, dt);
    } else if (s.phase === "seek")
      movePlayer(s.eye, s.motion.get(s.seeker), s.dolls, s.eye, dt);
    if (s.phase !== "seek") return;
    s.cool = Math.max(0, s.cool - dt);
    s.tick += dt;
    if (s.tick < 0.2) return;
    s.tick = 0;
    const alive = s.dolls.filter((d) => !d.caught);
    if (s.time <= 30 && !s.hint && alive.length) {
      const d = alive[0];
      s.hint = areaHint(s.eye.mapId, d.x, d.z);
    }
    for (const d of alive)
      if (visible(s.eye, d, alive)) {
        const distance = Math.hypot(d.x - s.eye.x, d.z - s.eye.z);
        d.points += distance < 4 ? 0.4 : 0.2;
        if (distance < d.closest) {
          d.closest = distance;
          d.peek = { ...s.eye };
        }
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
        rank: s.reason ? null : (p.id === s.seeker) === found ? 1 : 2,
      })),
    };
  },
};
