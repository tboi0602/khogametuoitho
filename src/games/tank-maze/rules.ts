import type { Player, RealtimeGameRules } from "@/core/game/contracts";
import { circleHitsWall, createMaze } from "./maze";
import type { Tank, TankInput, TankMazeSettings, TankMazeState, TankMazeView } from "./types";

const TANK_RADIUS = 13;
const BULLET_RADIUS = 4;
const MOVE_SPEED = 105;
const TURN_SPEED = 2.35;
const BULLET_SPEED = 250;
const COOLDOWN = 0.34;
const BULLET_LIFETIME = 7;
const MAX_BULLETS = 5;
const NEUTRAL_INPUT: TankInput = { seq: 0, forward: false, backward: false, turnLeft: false, turnRight: false, fire: false };

function makeTanks(players: readonly Player[], seed: number): { maze: ReturnType<typeof createMaze>; tanks: Tank[] } {
  const maze = createMaze(seed);
  return {
    maze,
    tanks: players.map((player, index) => ({
      playerId: player.id, seat: player.seat, name: player.name,
      ...maze.spawns[index % maze.spawns.length], alive: true, cooldown: index * 0.05,
    })),
  };
}

function startNextRound(state: TankMazeState) {
  state.round += 1;
  const next = makeTanks(state.players, state.settings.seed + state.round * 7919);
  state.maze = next.maze;
  state.tanks = next.tanks;
  state.bullets = [];
  state.roundTime = state.settings.roundSeconds;
  state.phase = "playing";
  state.nextRoundIn = 0;
  for (const player of state.players) state.inputs[player.id] = { ...NEUTRAL_INPUT };
}

function endRound(state: TankMazeState, survivors: Tank[]) {
  if (state.phase !== "playing") return;
  if (survivors.length === 1) state.scores[survivors[0].playerId] += 1;
  const winner = state.players.find((player) => state.scores[player.id] >= state.settings.targetScore);
  if (winner) {
    state.phase = "finished";
    state.result = {
      matchId: state.matchId,
      outcome: "completed",
      standings: state.players.map((player) => ({
        playerId: player.id,
        rank: player.id === winner.id ? 1 : 2,
        score: state.scores[player.id],
        status: "finished",
      })),
    };
  } else {
    state.phase = "round-end";
    state.nextRoundIn = 1.7;
  }
}

export const tankMazeRules: RealtimeGameRules<TankMazeState, TankInput, TankMazeView, TankMazeSettings> = {
  mode: "realtime",
  create({ matchId, players, settings }) {
    if (players.length !== 2) throw new Error("Tank Maze cần đúng hai người chơi.");
    const { maze, tanks } = makeTanks(players, settings.seed);
    return {
      matchId, players, settings, maze, tanks, round: 1, phase: "playing", bullets: [],
      scores: Object.fromEntries(players.map((player) => [player.id, 0])),
      inputs: Object.fromEntries(players.map((player) => [player.id, { ...NEUTRAL_INPUT }])),
      roundTime: settings.roundSeconds, nextRoundIn: 0, nextBulletId: 1, result: null,
    };
  },
  parseAction(raw) {
    if (!raw || typeof raw !== "object") return null;
    const value = raw as Record<string, unknown>;
    const keys = ["forward", "backward", "turnLeft", "turnRight", "fire"] as const;
    if (!Number.isInteger(value.seq) || (value.seq as number) < 0 || !keys.every((key) => typeof value[key] === "boolean")) return null;
    return value as TankInput;
  },
  apply(state, playerId, action) {
    if (state.phase !== "playing" || !state.inputs[playerId] || action.seq <= state.inputs[playerId].seq) return false;
    state.inputs[playerId] = action;
    return true;
  },
  step(state, dt) {
    if (state.phase === "round-end") {
      state.nextRoundIn -= dt;
      if (state.nextRoundIn <= 0) startNextRound(state);
      return;
    }
    if (state.phase !== "playing") return;

    state.roundTime = Math.max(0, state.roundTime - dt);
    for (const tank of state.tanks) {
      if (!tank.alive) continue;
      const input = state.inputs[tank.playerId] ?? NEUTRAL_INPUT;
      tank.angle += ((input.turnRight ? 1 : 0) - (input.turnLeft ? 1 : 0)) * TURN_SPEED * dt;
      const direction = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
      const nextX = tank.x + Math.cos(tank.angle) * MOVE_SPEED * direction * dt;
      const nextY = tank.y + Math.sin(tank.angle) * MOVE_SPEED * direction * dt;
      if (!circleHitsWall(nextX, tank.y, TANK_RADIUS, state.maze.walls)) tank.x = nextX;
      if (!circleHitsWall(tank.x, nextY, TANK_RADIUS, state.maze.walls)) tank.y = nextY;
      tank.cooldown = Math.max(0, tank.cooldown - dt);
      const activeBullets = state.bullets.filter((bullet) => bullet.ownerId === tank.playerId).length;
      if (input.fire && tank.cooldown <= 0 && activeBullets < MAX_BULLETS) {
        const muzzle = TANK_RADIUS + 7;
        const x = tank.x + Math.cos(tank.angle) * muzzle;
        const y = tank.y + Math.sin(tank.angle) * muzzle;
        if (!circleHitsWall(x, y, BULLET_RADIUS, state.maze.walls)) {
          state.bullets.push({ id: state.nextBulletId++, ownerId: tank.playerId, x, y, vx: Math.cos(tank.angle) * BULLET_SPEED, vy: Math.sin(tank.angle) * BULLET_SPEED, age: 0 });
          tank.cooldown = COOLDOWN;
        }
      }
    }

    for (const bullet of state.bullets) {
      bullet.age += dt;
      const nextX = bullet.x + bullet.vx * dt;
      const nextY = bullet.y + bullet.vy * dt;
      const hitX = circleHitsWall(nextX, bullet.y, BULLET_RADIUS, state.maze.walls);
      const hitY = circleHitsWall(bullet.x, nextY, BULLET_RADIUS, state.maze.walls);
      if (hitX) bullet.vx *= -1;
      else bullet.x = nextX;
      if (hitY) bullet.vy *= -1;
      else bullet.y = nextY;
      if (hitX && hitY) { bullet.vx *= .998; bullet.vy *= .998; }
    }

    // Resolve every hit before scoring so simultaneous eliminations become a draw.
    const eliminated = new Set<string>();
    for (const bullet of state.bullets) {
      if (bullet.age < .12) continue;
      for (const tank of state.tanks) {
        if (!tank.alive) continue;
        const dx = bullet.x - tank.x;
        const dy = bullet.y - tank.y;
        if (dx * dx + dy * dy <= (TANK_RADIUS + BULLET_RADIUS) ** 2) eliminated.add(tank.playerId);
      }
    }
    state.tanks.forEach((tank) => { if (eliminated.has(tank.playerId)) tank.alive = false; });
    state.bullets = state.bullets.filter((bullet) => bullet.age < BULLET_LIFETIME && !state.tanks.some((tank) => eliminated.has(tank.playerId) && Math.hypot(bullet.x - tank.x, bullet.y - tank.y) < TANK_RADIUS + BULLET_RADIUS));

    const survivors = state.tanks.filter((tank) => tank.alive);
    if (survivors.length <= 1 || state.roundTime <= 0) endRound(state, state.roundTime <= 0 ? [] : survivors);
  },
  getPlayerView(state) {
    return {
      matchId: state.matchId, maze: state.maze, round: state.round, phase: state.phase,
      tanks: state.tanks, bullets: state.bullets, scores: state.scores, roundTime: state.roundTime, result: state.result,
    };
  },
  getResult(state) { return state.result; },
};
