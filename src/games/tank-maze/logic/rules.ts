import type { Player, RealtimeGameRules } from "@/core/game/contracts";
import { getGame } from "@/games/catalog";
import { circleHitsWall, createMaze, seededRandom } from "./maze";
import { DEATH_RAY_FLASH_SECONDS, LASER_FLASH_SECONDS } from "./laser";
import { explode, stepMines } from "./explosives";
import { fireSpecial, tankLocked } from "./special-weapons";
import { WEAPON_AMMO, WEAPON_KINDS } from "./weapons";
import { homingTarget, steerHoming } from "./homing";
import { stepFragment } from "./fragments";
import { eliminate } from "./eliminations";
import { barrelClear, hullFits, muzzlePosition } from "./physics";
import { stepNuclearStrikes } from "./nuclear-strikes";
import type { Tank, TankInput, TankMazeSettings, TankMazeState, TankMazeView } from "./types";

export const MAX_PLAYERS = getGame("tank-maze")!.maxPlayers;
const TANK_RADIUS = 10;
const BULLET_RADIUS = 4;
const MOVE_SPEED = 105;
const TURN_SPEED = 4.5;
const BULLET_SPEED = 155;
const COOLDOWN = 0.34;
const BULLET_LIFETIME = 7;
const MAX_BULLETS = 5;
const HOMING_DELAY = 1.5;
const HOMING_TURN = 3.2; // rad/s
const NEUTRAL_INPUT: TankInput = { seq: 0, forward: false, backward: false, turnLeft: false, turnRight: false, fire: false, skill: false };
const SKILL_COOLDOWN = 20;
const SKILL_DURATION = 6;
const SKILL_BULLET_SPEED = 1.65;
// Match the outer radius of the rendered crescent blade so its visible edge
// and collision edge stay consistent.
const CRESCENT_RADIUS = 11;
const GEAR2_SPEED = 1.55;
function hasSkill(tank: Tank) {
  return !tank.character || tank.character === "green" || tank.character === "red" || tank.character === "luffy" || tank.character === "zoro" || tank.character === "sanji";
}

function hasBulletSkill(tank: Tank) {
  return !tank.character || tank.character === "green" || tank.character === "red";
}

function hasGear2Skill(tank: Tank) {
  return tank.character === "luffy";
}

function hasZoroSkill(tank: Tank) {
  return tank.character === "zoro";
}

function hasSanjiSkill(tank: Tank) {
  return tank.character === "sanji";
}

function projectileRadius(bullet: TankMazeState["bullets"][number]) {
  return bullet.fragment ? 2 : bullet.crescent ? CRESCENT_RADIUS : BULLET_RADIUS;
}

function makeTanks(players: readonly Player[], seed: number): { maze: ReturnType<typeof createMaze>; tanks: Tank[] } {
  const maze = createMaze(seed, undefined, undefined, 80, Math.max(3, players.length));
  return {
    maze,
    tanks: players.map((player, index) => ({
      playerId: player.id, seat: player.seat, name: player.name, character: player.character,
      ...maze.spawns[index % maze.spawns.length], alive: true, cooldown: index * 0.05, weapon: null, ammo: 0, triggerHeld: false, charge: 0, skillCooldown: 0, skillTime: 0, skillTriggerHeld: false, flameKickUsed: false,
    })),
  };
}

function steerRicochet(state: TankMazeState, bullet: TankMazeState["bullets"][number]) {
  const target = state.tanks
    .filter((tank) => tank.alive && tank.playerId !== bullet.ownerId)
    .sort((a, b) => Math.hypot(a.x - bullet.x, a.y - bullet.y) - Math.hypot(b.x - bullet.x, b.y - bullet.y))[0];
  if (!target) return;
  const speed = Math.hypot(bullet.vx, bullet.vy) || BULLET_SPEED;
  const desired = Math.atan2(target.y - bullet.y, target.x - bullet.x);
  const current = Math.atan2(bullet.vy, bullet.vx);
  // Bounded look-ahead: this is evaluated only after a wall hit. The chosen
  // angle is then fixed until the next collision, so it never becomes homing.
  const offsets = [0, .18, -.18, .36, -.36, .58, -.58, .82, -.82, 1.15, -1.15, Math.PI / 2, -Math.PI / 2];
  const candidates = offsets.map((offset) => desired + offset);
  const clearAhead = (angle: number) => {
    for (let distance = 8; distance <= 84; distance += 8) {
      if (circleHitsWall(bullet.x + Math.cos(angle) * distance, bullet.y + Math.sin(angle) * distance, BULLET_RADIUS, state.maze.walls)) return false;
    }
    return true;
  };
  const angle = candidates.find(clearAhead) ?? current + Math.PI / 2;
  bullet.vx = Math.cos(angle) * speed;
  bullet.vy = Math.sin(angle) * speed;
}

function startNextRound(state: TankMazeState) {
  state.round += 1;
  state.eliminations = []; state.roundWinnerId = undefined;
  const next = makeTanks(state.players, state.settings.seed + state.round * 7919);
  state.maze = next.maze;
  state.tanks = next.tanks;
  state.bullets = [];
  state.lasers = [];
  state.pickups = [];
  state.mines = [];
  state.blasts = [];
  state.nuclearStrikes = [];
  state.pickupTimer = state.settings.pickupSeconds ?? 1;
  state.roundTime = state.settings.roundSeconds;
  state.phase = "playing";
  state.nextRoundIn = 0;
  for (const player of state.players) state.inputs[player.id] = { ...NEUTRAL_INPUT };
}

function endRound(state: TankMazeState, survivors: Tank[]) {
  if (state.phase !== "playing") return;
  state.roundWinnerId = survivors.length === 1 ? survivors[0].playerId : null;
  if (survivors.length === 1) state.scores[survivors[0].playerId] += 1;
  const target = state.settings.winningScore ?? 0;
  if (target > 0 && survivors.length === 1 && state.scores[survivors[0].playerId] >= target) {
    state.phase = "finished";
    state.result = {
      matchId: state.matchId, outcome: "completed",
      standings: state.players.map((player) => ({ playerId: player.id, score: state.scores[player.id], rank: 1 + state.players.filter((other) => state.scores[other.id] > state.scores[player.id]).length, status: "finished" })),
    };
    return;
  }
  state.phase = "round-end";
  state.nextRoundIn = 1.2;
}

export const tankMazeRules: RealtimeGameRules<TankMazeState, TankInput, TankMazeView, TankMazeSettings> = {
  mode: "realtime",
  create({ matchId, players, settings }) {
    if (players.length < 2 || players.length > MAX_PLAYERS) throw new Error(`Tank Maze hỗ trợ 2 đến ${MAX_PLAYERS} người chơi.`);
    const { maze, tanks } = makeTanks(players, settings.seed);
    return {
      matchId, players, settings, maze, tanks, round: 1, phase: "playing", bullets: [], lasers: [], mines: [], blasts: [], nuclearStrikes: [],
      scores: Object.fromEntries(players.map((player) => [player.id, 0])),
      inputs: Object.fromEntries(players.map((player) => [player.id, { ...NEUTRAL_INPUT }])),
      roundTime: settings.roundSeconds, nextRoundIn: 0, nextBulletId: 1, result: null,
      pickups: [], pickupTimer: settings.pickupSeconds ?? 1, nextPickupId: 1, eliminations: [],
    };
  },
  parseAction(raw) {
    if (!raw || typeof raw !== "object") return null;
    const value = raw as Record<string, unknown>;
    const keys = ["forward", "backward", "turnLeft", "turnRight", "fire"] as const;
    if (!Number.isInteger(value.seq) || (value.seq as number) < 0 || !keys.every((key) => typeof value[key] === "boolean") || (value.skill !== undefined && typeof value.skill !== "boolean")) return null;
    if (value.aimAngle !== undefined && (typeof value.aimAngle !== "number" || !Number.isFinite(value.aimAngle))) return null;
    return { ...(value as TankInput), skill: Boolean(value.skill) };
  },
  apply(state, playerId, action) {
    if (state.phase !== "playing" || !state.inputs[playerId] || action.seq <= state.inputs[playerId].seq) return false;
    state.inputs[playerId] = action;
    return true;
  },
  step(state, dt) {
    state.lasers = state.lasers.map((beam) => ({ ...beam, age: beam.age + dt })).filter((beam) => beam.age < (beam.kind === "deathray" ? DEATH_RAY_FLASH_SECONDS : LASER_FLASH_SECONDS));
    state.blasts = state.blasts.map((blast) => ({ ...blast, age: blast.age + dt })).filter((blast) => blast.age < .6);
    if (state.phase === "round-end") {
      state.nextRoundIn -= dt;
      if (state.nextRoundIn <= 0) startNextRound(state);
      return;
    }
    if (state.phase !== "playing") return;

    if (state.settings.timedRounds) {
      state.roundTime = Math.max(0, state.roundTime - dt);
      if (state.roundTime === 0) { endRound(state, state.tanks.filter((tank) => tank.alive)); return; }
    }
    const weapons = (state.settings.weapons ?? WEAPON_KINDS).filter((kind) => kind !== "deathray");
    state.pickupTimer -= dt;
    if (weapons.length && state.pickupTimer <= 0 && state.pickups.length < 9) {
      const random = seededRandom(state.settings.seed + state.round * 7919 + state.nextPickupId * 101);
      for (let attempt = 0; attempt < 80; attempt += 1) {
        const x = 35 + random() * (state.maze.width - 70);
        const y = 35 + random() * (state.maze.height - 70);
        if (circleHitsWall(x, y, 22, state.maze.walls) || state.pickups.some((p) => Math.hypot(p.x - x, p.y - y) < 45)) continue;
        state.pickups.push({ id: state.nextPickupId++, x, y, kind: weapons[Math.floor(random() * weapons.length)] });
        break;
      }
      state.pickupTimer = state.settings.pickupSeconds ?? 2.8;
    }

    const eliminated = new Set<string>();
    for (const tank of state.tanks) {
      if (!tank.alive) continue;
      const input = state.inputs[tank.playerId] ?? NEUTRAL_INPUT;
      const pressed = input.fire && !tank.triggerHeld;
      tank.triggerHeld = input.fire;
      const locked = tankLocked(tank);
      if (tank.skillTime > 0) {
        tank.skillTime = Math.max(0, tank.skillTime - dt);
        if (tank.skillTime === 0) tank.skillCooldown = SKILL_COOLDOWN;
      } else tank.skillCooldown = Math.max(0, tank.skillCooldown - dt);
      const skillPressed = Boolean(input.skill) && !tank.skillTriggerHeld;
      tank.skillTriggerHeld = Boolean(input.skill);
      if (skillPressed && hasSkill(tank) && tank.skillTime <= 0 && tank.skillCooldown <= 0) {
        tank.skillTime = SKILL_DURATION;
        tank.skillCooldown = 0;
        tank.flameKickUsed = false;
      }
      const skillActive = tank.skillTime > 0;
      const movementScale = skillActive && hasGear2Skill(tank) ? GEAR2_SPEED : 1;
      const nextAngle = input.aimAngle === undefined
        ? tank.angle + ((input.turnRight ? 1 : 0) - (input.turnLeft ? 1 : 0)) * (state.settings.turnSpeed ?? TURN_SPEED) * movementScale * dt
        : input.aimAngle;
      const turnLimit = (state.settings.turnSpeed ?? TURN_SPEED) * movementScale * dt;
      const aimDelta = input.aimAngle === undefined ? 0 : Math.atan2(Math.sin(input.aimAngle - tank.angle), Math.cos(input.aimAngle - tank.angle));
      const resolvedAngle = input.aimAngle === undefined ? nextAngle : tank.angle + Math.max(-turnLimit, Math.min(turnLimit, aimDelta));
      // Turning should follow the hull, not the swept barrel. A nearby wall
      // may block a shot, but it should never make the tank feel stuck while
      // the body itself still has room to rotate.
      if (!locked && hullFits(state.maze, tank.x, tank.y)) tank.angle = resolvedAngle;
      const direction = locked ? 0 : (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
      const nextX = tank.x + Math.cos(tank.angle) * (state.settings.moveSpeed ?? MOVE_SPEED) * movementScale * direction * dt;
      const nextY = tank.y + Math.sin(tank.angle) * (state.settings.moveSpeed ?? MOVE_SPEED) * movementScale * direction * dt;
      if (hullFits(state.maze, nextX, tank.y)) tank.x = nextX;
      if (hullFits(state.maze, tank.x, nextY)) tank.y = nextY;
      tank.cooldown = Math.max(0, tank.cooldown - dt);
      const busy = tank.charge > 0 || state.bullets.some((bullet) => bullet.ownerId === tank.playerId && bullet.kind === "frag" && !bullet.fragment);
      // A tank can carry one weapon type at a time. Pickups remain on the map
      // until the current weapon is fully spent.
      const pickup = busy || tank.weapon ? undefined : state.pickups.find((item) => Math.hypot(item.x - tank.x, item.y - tank.y) < 29);
      if (pickup) {
        tank.weapon = pickup.kind;
        tank.ammo = WEAPON_AMMO[pickup.kind];
        tank.charge = 0;
        state.pickups = state.pickups.filter((item) => item.id !== pickup.id);
      }
      if (hasSanjiSkill(tank) && tank.skillTime > 0) {
        if (input.fire && tank.cooldown <= 0) {
          const origin = { x: tank.x, y: tank.y };
          const angle = tank.angle;
          state.bullets.push({ id: state.nextBulletId++, ownerId: tank.playerId, x: tank.x, y: tank.y, vx: 0, vy: 0, age: 0, flameKick: true, flameKickOrigin: origin, flameKickAngle: angle });
          tank.flameKickUsed = true;
          tank.cooldown = .22;
        }
        // While Quỷ cước is active, holding fire repeats the kick and never
        // leaks normal rounds.
        continue;
      }
      const activeBullets = state.bullets.filter((bullet) => bullet.ownerId === tank.playerId && !bullet.fragment).length;
      const kind = tank.weapon;
      if (fireSpecial(state, tank, input, pressed, dt, eliminated)) continue;
      if (kind === "gatling") {
        if (!input.fire) { if (tank.charge === -1) { tank.weapon = null; tank.ammo = 0; } tank.charge = 0; continue; }
        if (tank.charge === 0) tank.charge = 1;
        if (tank.charge > 0) {
          tank.charge -= dt;
          if (tank.charge > 0) continue;
          tank.charge = -1;
        }
      }
      const limit = kind === "gatling" ? 30 : kind === "shotgun" ? 60 : MAX_BULLETS;
      if (input.fire && tank.cooldown <= 0 && activeBullets < limit) {
        if (kind === "teleport") {
          const target = muzzlePosition(tank, state.maze, BULLET_RADIUS) ?? { x: tank.x, y: tank.y };
          const teleportBullet = tank.teleportBulletId === undefined ? undefined : state.bullets.find((bullet) => bullet.id === tank.teleportBulletId);
          if (!teleportBullet) {
            const id = state.nextBulletId++;
            const speedScale = tank.skillTime > 0 && hasBulletSkill(tank) ? SKILL_BULLET_SPEED : 1;
            state.bullets.push({ id, ownerId: tank.playerId, x: target.x, y: target.y, vx: Math.cos(tank.angle) * BULLET_SPEED * speedScale, vy: Math.sin(tank.angle) * BULLET_SPEED * speedScale, age: 0, kind: "teleport", speedScale });
            tank.teleportBulletId = id;
          } else if (hullFits(state.maze, teleportBullet.x, teleportBullet.y)) {
            tank.x = teleportBullet.x; tank.y = teleportBullet.y; tank.teleportAnchor = undefined; tank.teleportBulletId = undefined; tank.weapon = null; tank.ammo = 0;
            state.bullets = state.bullets.filter((bullet) => bullet.id !== teleportBullet.id);
          }
          tank.cooldown = .5;
          continue;
        }
        const angles = kind === "shotgun" ? Array.from({ length: 20 }, (_, index) => -.3 + index * .6 / 19) : [kind === "gatling" ? (seededRandom(state.nextBulletId * 31 + state.settings.seed)() - .5) * .14 : 0];
        let fired = false;
        for (const offset of angles) {
          const angle = tank.angle + offset;
          const clearBarrel = barrelClear(state.maze, tank.x, tank.y, angle, BULLET_RADIUS);
          const muzzle = clearBarrel ? muzzlePosition({ ...tank, angle }, state.maze, BULLET_RADIUS) : { x: tank.x, y: tank.y };
          if (!muzzle) continue;
          const { x, y } = muzzle;
          const speed = kind === "gatling" ? 210 : kind === "shotgun" ? 230 : kind === "homing" ? 135 : kind === "cloaked" ? 165 : BULLET_SPEED;
          const speedScale = tank.skillTime > 0 && hasBulletSkill(tank) ? SKILL_BULLET_SPEED : 1;
          state.bullets.push({ id: state.nextBulletId++, ownerId: tank.playerId, x, y, vx: Math.cos(angle) * speed * speedScale, vy: Math.sin(angle) * speed * speedScale, age: 0, kind: kind ?? undefined, speedScale, crescent: tank.skillTime > 0 && hasZoroSkill(tank) && !kind });
          fired = true;
        }
        if (fired) {
          tank.cooldown = kind === "gatling" ? .09 : kind === "shotgun" ? .65 : kind ? .6 : COOLDOWN;
          if (kind && --tank.ammo <= 0) { tank.weapon = null; tank.charge = 0; }
        }
      }
    }

    stepMines(state, dt);
    stepNuclearStrikes(state, dt, eliminated);
    const spent = new Set<number>();
    const detonations: Array<{ id: number; ownerId: string; x: number; y: number; speedScale?: number }> = [];
    for (const bullet of state.bullets) {
      bullet.age += dt;
      if (bullet.flameKick) {
        // Sweep a close-range arc from the tank's right to left. It clears
        // projectiles only; it is intentionally harmless to tanks and walls.
        const origin = bullet.flameKickOrigin ?? { x: bullet.x, y: bullet.y };
        const baseAngle = bullet.flameKickAngle ?? 0;
        const duration = .38;
        const progress = Math.min(1, bullet.age / duration);
        const sweep = -1.18 + progress * 2.36;
        const radius = 28;
        const localX = 22 + Math.cos(sweep) * 9;
        const localY = Math.sin(sweep) * radius;
        bullet.x = origin.x + Math.cos(baseAngle) * localX - Math.sin(baseAngle) * localY;
        bullet.y = origin.y + Math.sin(baseAngle) * localX + Math.cos(baseAngle) * localY;
        if (bullet.age > duration) { spent.add(bullet.id); continue; }
        for (const other of state.bullets) {
          if (other.id === bullet.id || other.flameKick || spent.has(other.id)) continue;
          if (Math.hypot(other.x - bullet.x, other.y - bullet.y) <= 16) spent.add(other.id);
        }
        continue;
      }
      if (bullet.kind === "frag" && !bullet.fragment && bullet.age >= 4) {
        spent.add(bullet.id); detonations.push(bullet); continue;
      }
      if (bullet.kind === "homing" && bullet.age >= BULLET_LIFETIME) {
        spent.add(bullet.id); explode(state, bullet.ownerId, bullet.x, bullet.y, false); continue;
      }
      if (bullet.fragment) {
        stepFragment(bullet, state.maze, state.tanks, dt);
        if (bullet.x < 0 || bullet.y < 0 || bullet.x > state.maze.width || bullet.y > state.maze.height) spent.add(bullet.id);
        continue;
      }
      if (bullet.kind === "homing" && bullet.age > HOMING_DELAY) {
        const target = homingTarget(state, bullet);
        if (target) {
          bullet.targetSeat = target.seat;
          steerHoming(state, bullet, target, dt, 135, HOMING_TURN);
        } else bullet.targetSeat = undefined;
      }
      // Substeps keep projectiles from skipping thin walls or tanks.
      const steps = Math.max(1, Math.ceil(Math.hypot(bullet.vx, bullet.vy) * dt / 4));
      for (let step = 0; step < steps; step += 1) {
        const nextX = bullet.x + bullet.vx * dt / steps;
        const nextY = bullet.y + bullet.vy * dt / steps;
        const radius = projectileRadius(bullet);
        const hitX = circleHitsWall(nextX, bullet.y, radius, state.maze.walls);
        const hitY = circleHitsWall(bullet.x, nextY, radius, state.maze.walls);
        if (bullet.fragment && (hitX || hitY)) { bullet.vx = 0; bullet.vy = 0; bullet.stopped = true; break; }
        if (hitX) {
          if (bullet.kind === "ricochet") steerRicochet(state, bullet);
          else if (bullet.kind === "homing" && bullet.age > HOMING_DELAY) { bullet.homingBounced = true; bullet.x += bullet.vx > 0 ? -2 : 2; const target = homingTarget(state, bullet); if (target) steerHoming(state, bullet, target, dt, 135 * (bullet.speedScale ?? 1), HOMING_TURN, true); else bullet.vx *= -1; }
          else if (bullet.kind === "homing") bullet.vx *= -1;
          else bullet.vx *= -1;
        }
        else bullet.x = nextX;
        if (hitY) {
          if (bullet.kind === "ricochet") steerRicochet(state, bullet);
          else if (bullet.kind === "homing" && bullet.age > HOMING_DELAY) { bullet.homingBounced = true; bullet.y += bullet.vy > 0 ? -2 : 2; const target = homingTarget(state, bullet); if (target) steerHoming(state, bullet, target, dt, 135 * (bullet.speedScale ?? 1), HOMING_TURN, true); else bullet.vy *= -1; }
          else if (bullet.kind === "homing") bullet.vy *= -1;
          else bullet.vy *= -1;
        }
        else bullet.y = nextY;
        const hit = state.tanks.some((tank) => tank.alive && (tank.playerId !== bullet.ownerId || bullet.age > .12) && Math.hypot(tank.x - bullet.x, tank.y - bullet.y) <= TANK_RADIUS + projectileRadius(bullet));
        if (hit) break;
      }
    }

    // Resolve every hit before scoring so simultaneous eliminations become a draw.
    for (const bullet of state.bullets) {
      if (bullet.flameKick || spent.has(bullet.id) || bullet.stopped) continue;
      for (const tank of state.tanks) {
        if (!tank.alive || (!bullet.fragment && bullet.ownerId === tank.playerId && bullet.age < .12)) continue;
        const dx = bullet.x - tank.x;
        const dy = bullet.y - tank.y;
        if (dx * dx + dy * dy <= (TANK_RADIUS + projectileRadius(bullet)) ** 2) {
          eliminate(state, eliminated, tank.playerId, bullet.ownerId, bullet.sourceWeapon ?? bullet.kind); spent.add(bullet.id);
          if (bullet.kind === "frag" && !bullet.fragment && !detonations.some((bomb) => bomb.id === bullet.id)) detonations.push(bullet);
          if (bullet.kind === "homing") explode(state, bullet.ownerId, bullet.x, bullet.y, false);
        }
      }
    }
    state.tanks.forEach((tank) => { if (eliminated.has(tank.playerId)) tank.alive = false; });
    state.bullets = state.bullets.filter((bullet) => !spent.has(bullet.id) && (bullet.fragment || bullet.age < (bullet.kind === "shotgun" ? 2.5 : BULLET_LIFETIME)) && !state.tanks.some((tank) => eliminated.has(tank.playerId) && Math.hypot(bullet.x - tank.x, bullet.y - tank.y) < TANK_RADIUS + projectileRadius(bullet)));
    for (const tank of state.tanks) if (tank.teleportBulletId !== undefined && !state.bullets.some((bullet) => bullet.id === tank.teleportBulletId)) { tank.teleportBulletId = undefined; tank.weapon = null; tank.ammo = 0; }

    detonations.forEach((bomb) => explode(state, bomb.ownerId, bomb.x, bomb.y, true, bomb.speedScale ?? 1));
    const survivors = state.tanks.filter((tank) => tank.alive);
    if (survivors.length <= 1) endRound(state, survivors);
  },
  getPlayerView(state) {
    return {
      matchId: state.matchId, maze: state.maze, round: state.round, phase: state.phase,
      tanks: state.tanks, bullets: state.bullets, lasers: state.lasers, mines: state.mines, blasts: state.blasts, nuclearStrikes: state.nuclearStrikes, pickups: state.pickups, scores: state.scores, roundTime: state.roundTime, result: state.result, eliminations: state.eliminations, roundWinnerId: state.roundWinnerId,
    };
  },
  getResult(state) { return state.result; },
};
