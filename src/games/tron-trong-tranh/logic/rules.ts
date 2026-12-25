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
import { parseAction, whistleCooldown, type Action } from "./actions";
import { transfers } from "./paint/transfer";
import { blank, uniform } from "./paint/skin";
import { setStance } from "./stance";
import { crouchPose, fits, poses } from "./doll";
import { canStand, movePlayer, spawnMotion, type Motion } from "./movement";
import { exposure, target, type Eye } from "./sight";
import type { settings } from "./settings";
type Config = Omit<ReturnType<typeof settings>, "map" | "mode" | "seekers" | "size"> & {
  map?: MapId;
  mode?: "standard" | "oni" | "double";
  size?: "normal" | "petit";
  seekers?: number;
  round: number;
};
type Phase = "lobby" | "portal" | "hide" | "sync" | "seek" | "reveal" | "end";
function doll(
  mapId: MapId,
  id: string,
  x: number,
  z: number,
  skin = blank,
  scale = 1,
) {
  return {
    id,
    x,
    z,
    ...spawnMotion(mapId),
    pose: 0,
    turn: 0,
    scale,
    skin,
    seq: 0,
    caught: false,
    points: 0,
    whistle: null as null | { x: number; y: number; z: number; at: number },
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
    facing: yaw,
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
    fraction: 0,
    eye: hunterEye(mapId, ""),
    eyes: [] as Hunter[],
    shots: 0,
    hits: 0,
    ready: new Set<string>(),
    again: new Set<string>(),
    loungeRequested: false,
    paint: transfers(),
    motion: new Map<string, Motion>(),
    tick: 0,
    reason: "",
    hint: "",
    lastPaint: new Map<string, number>(),
  };
}
type State = ReturnType<typeof create>;
function change(s: State, phase: Phase, time: number) {
  if (phase === "portal") {
    s.paint.clear();
    s.lastPaint.clear();
  }
  s.phase = phase;
  s.time = time;
  s.fraction = 0;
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
  return s.paint.pending(id, s.dolls);
}
function view(s: State, id: string) {
  const { phase, time, solo, shots, hits, hint, reason } = s;
  const mine = s.eyes.find((e) => e.id === id);
  const lead = mine ?? s.eyes[0] ?? s.eye;
  const seeker = mine ? id : s.seeker;
  const atGate = phase === "lobby" || phase === "portal";
  const training = phase === "hide" && !!mine && !solo;
  const preparing = phase === "hide" || atGate;
  const results = phase === "reveal" || phase === "end";
  const update = preparing ? undefined : waiting(s, id);
  // Keep the two teams' paint separate until the hunt. Arena skins take
  // priority so the practice deck never delays the start of play.
  const artists = phase === "lobby" || training || (phase === "seek" && !update)
    ? s.lobby
    : phase === "hide" ? s.dolls : undefined;
  return {
    phase,
    time,
    matchId: s.matchId,
    lobby: atGate || training
      ? s.lobby.map((p) => ({ ...p, skin: p.skin.slice(0, 6) }))
      : [],
    upload: s.paint.progress(id),
    preview: artists && s.paint.pending(id, artists.filter((p) => p.seq > 0)),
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
    update,
    dolls: s.dolls
      .filter(() => !atGate && (!preparing || !mine || solo))
      .map((d) => ({
        id: d.id,
        name: s.players.find((p) => p.id === d.id)?.name ?? d.id,
        x: d.x,
        z: d.z,
        y: d.y,
        whistle:
          phase === "seek" && d.whistle && d.whistle.at - time < whistleCooldown
            ? d.whistle
            : undefined,
        climbing: d.climbing,
        ground: d.ground,
        steps: d.steps,
        crouch: d.crouch,
        vy: d.vy,
        pose: d.pose,
        turn: d.turn,
        scale: d.scale,
        seq: d.seq,
        skin: d.skin.slice(0, 6),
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
      spots.push([
        Math.cos((i * Math.PI) / 4) * r,
        Math.sin((i * Math.PI) / 4) * r,
      ]);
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
  const scale = s.config.size === "petit" ? 0.5 : 1;
  const candidates = practiceSpots(s.eye.mapId).map(
    ([id, x, z, shade, y = 0]) => ({
      ...doll(s.eye.mapId, id, x, z, uniform(shade), scale),
      y,
    }),
  );

  while (s.dolls.length < 3 && candidates.length) {
    const [p] = candidates.splice(
      Math.floor(s.random() * candidates.length),
      1,
    );
    if (p.id === "Gió") p.turn = 3;
    if (p.id === "Bi" || p.id === "Kem") p.pose = crouchPose;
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
            hunterCount(
              s.lobby.length,
              s.config.seekers ?? (s.config.mode === "double" ? 2 : 1),
            ),
          );
      s.seeker = ids[0];
      s.eye.id = ids[0];
      s.eyes = ids.map((id, i) => (i ? hunterEye(s.eye.mapId, id) : s.eye));
      const scale = s.config.size === "petit" ? 0.5 : 1;
      s.dolls = s.lobby
        .filter((p) => s.solo || !ids.includes(p.id))
        .map((p, i) =>
          doll(s.eye.mapId, p.id, hiderSpawnX[i], hiderSpawnZ, blank, scale),
        );
      change(s, "portal", portalSeconds);
      break;
    case "portal":
      // Only hunters stay on the practice deck. Keep their positions separate
      // from the arena spawn and remove invisible lobby collisions with hiders.
      s.lobby = s.lobby.filter((seat) => !s.solo && s.eyes.some((eye) => eye.id === seat.id));
      change(s, "hide", s.config.hide);
      break;
    case "hide":
      // Keep wall grips but resolve airborne positions before freezing the round.
      for (const d of s.dolls) {
        if (!d.climbing && !d.ground) {
          d.vy = 0;
          for (let i = 0; i < 80 && !d.ground; i++)
            movePlayer(d, undefined, s.dolls, [], 1 / 60);
        }
      }
      if (s.solo) practice(s);
      // If a hider hid right on the seeker's default spawn, nudge the seeker to a clear nearby spot.
      for (const eye of s.eyes) {
        const collidesHider = () =>
          s.dolls.some(
            (d) =>
              !d.caught &&
              Math.abs(d.y - eye.y) < 1.48 &&
              Math.hypot(d.x - eye.x, d.z - eye.z) < 0.86,
          );
        if (!collidesHider()) continue;
        const origX = eye.x,
          origZ = eye.z;
        let placed = false;
        for (const r of [0.95, 1.4, 1.9, 2.5]) {
          for (let i = 0; i < 12; i++) {
            const a = (i * Math.PI) / 6;
            eye.x = origX + Math.cos(a) * r;
            eye.z = origZ + Math.sin(a) * r;
            if (canStand(eye) && !collidesHider()) {
              placed = true;
              break;
            }
          }
          if (placed) break;
        }
        if (!placed) {
          eye.x = origX;
          eye.z = origZ;
        }
      }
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
  if (s.phase === "hide") s.lobby = s.lobby.filter((seat) => ids.has(seat.id));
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
    if (a.type === "received") {
      const owner = s.phase === "lobby"
        ? s.lobby.find((seat) => seat.id === a.id)
        : s.dolls.find((d) => d.id === a.id) ?? s.lobby.find((seat) => seat.id === a.id);
      if (owner?.seq !== a.seq) return false;
      return s.paint.received(id, owner, a.offset);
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
    const movingHider =
      s.phase === "seek" && p && !p.caught && !s.eyes.some((e) => e.id === id);
    if (a.type === "whistle") {
      if (
        !movingHider ||
        (p.whistle && p.whistle.at - s.time < whistleCooldown)
      )
        return false;
      p.whistle = { x: p.x, y: p.y + 0.6, z: p.z, at: s.time };
      return true;
    }
    const hunter =
      s.phase === "seek" ? s.eyes.find((e) => e.id === id) : undefined;
    const seeking = !!hunter;
    const seat = (s.phase === "lobby" || s.phase === "hide") && s.lobby.find((q) => q.id === id);
    if (a.type === "move" && (seat || hiding || movingHider || seeking)) {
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
      hunter.facing = a.yaw;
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
    if (a.type === "paint" || a.type === "paintPart") {
      const owner = seat || (hiding || movingHider ? p : undefined);
      if (
        !owner ||
        a.seq <= owner.seq ||
        now - (s.lastPaint.get(id) ?? -Infinity) < 80
      )
        return false;
      if (a.type === "paintPart") {
        if (!s.paint.accept(owner, a)) return false;
      } else s.paint.commit(owner, a.skin, a.seq);
      s.lastPaint.set(id, now);
      return true;
    }
    if (seat) {
      if (a.type === "face") {
        seat.turn = ((a.turn % 4) + 4) % 4;
        return true;
      }
      if (a.type === "stance") {
        seat.pose = Math.max(0, Math.min(poses.length - 1, Math.floor(a.pose)));
        return true;
      }
      if (a.type === "pose") {
        seat.pose = (seat.pose + 1) % poses.length;
        return true;
      }
      if (a.type === "rotate") {
        seat.turn = (seat.turn + 1) % 4;
        return true;
      }
    }
    if (!p || (s.phase !== "hide" && !movingHider)) return false;
    if (a.type === "face") return setStance(p, s.dolls, p.pose, a.turn);
    if (a.type === "stance") return setStance(p, s.dolls, a.pose);
    if (a.type === "pose" || a.type === "rotate") {
      const count = a.type === "pose" ? poses.length : 4;
      for (let i = 1; i < count; i++) {
        if (
          setStance(
            p,
            s.dolls,
            a.type === "pose" ? (p.pose + i) % count : p.pose,
            a.type === "rotate" ? (p.turn + i) % count : p.turn,
          )
        )
          return true;
      }
    }
    return false;
  },
  step(s, dt) {
    if (s.phase === "end") return;
    if (s.phase === "lobby" || s.phase === "hide")
      for (const p of s.lobby)
        moveInLobby(p, s.motion.get(p.id), Math.min(s.time, dt), s.lobby);
    // Keep sub-second ticks even for durations exceeding float frame precision.
    if (s.time > 2 ** 32) {
      s.fraction += dt;
      const elapsed = Math.floor(s.fraction);
      s.time -= elapsed;
      s.fraction -= elapsed;
    } else {
      s.time -= dt + s.fraction;
      s.fraction = 0;
    }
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
      // Seekers are still waiting in the lobby during hide phase, so they must not
      // act as an invisible solid cylinder blocking doorways at (0, -1.48).
      for (const d of s.dolls)
        if (!s.ready.has(d.id))
          movePlayer(d, s.motion.get(d.id), s.dolls, [], dt);
    } else if (s.phase === "seek") {
      for (const e of s.eyes) {
        movePlayer(e, s.motion.get(e.id), s.dolls, s.eyes, dt);
        e.cool = Math.max(0, e.cool - dt);
      }
      for (const d of s.dolls)
        if (!d.caught)
          movePlayer(
            d,
            s.solo ? undefined : s.motion.get(d.id),
            s.dolls,
            s.eyes,
            dt,
          );
    }
    if (s.phase !== "seek") return;
    s.tick += dt;
    if (s.tick < 0.2) return;
    s.tick = 0;
    const alive = s.dolls.filter((d) => !d.caught);
    // The whistle hint comes in the final third (at most the last 30 s).
    if (s.time <= Math.min(30, s.config.seek / 3) && !s.hint && alive.length) {
      const d = alive[0];
      s.hint = areaHint(s.eye.mapId, d.x, d.z, d.y);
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
