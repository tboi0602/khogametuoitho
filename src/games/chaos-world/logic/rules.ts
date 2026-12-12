import type { GameResult, RealtimeGameRules } from "@/core/game/contracts";
import { arenaCenter, height, mainFloor, width } from "./arena";
import { arenaIds, getArena } from "./arenas";
import { drop } from "./actions";
import { moveFighter } from "./fighter-motion";
import { effect, separateFighters, updateFields } from "./forces";
import { stepItems } from "./items";
import { pick, stockOpeningWeapons, trySupplyWeapon } from "./loot";
import { resolveMelee, turnGrip } from "./melee";
import { idle, type Fighter, type Input, type World } from "./model";
import { practiceInput } from "./practice";
import { stepProjectiles } from "./projectiles";
import { makeBody, stepBody } from "./ragdoll";
import type { Settings } from "./settings";

const buttons = ["jump", "attack", "special", "use", "toss"] as const;
const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));
const supplyInterval = 20;
const rematchDelay = 5;

function parseAction(raw: unknown): Input | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as Record<string, unknown>;
  const { move, aimX, aimY } = data;
  if (typeof move !== "number" || !Number.isFinite(move) || typeof aimX !== "number" || !Number.isFinite(aimX) ||
      typeof aimY !== "number" || !Number.isFinite(aimY)) return null;
  const length = Math.hypot(clamp(aimX, 1), clamp(aimY, 1)) || 1;
  return { move: clamp(move, 1), aimX: clamp(aimX, 1) / length, aimY: clamp(aimY, 1) / length,
    jump: data.jump === true, attack: data.attack === true, special: data.special === true,
    use: data.use === true, toss: data.toss === true, brace: data.brace === true };
}

function setInput(fighter: Fighter, input: Input) {
  for (const key of buttons) if (input[key] && !fighter.input[key]) fighter.presses[key] = true;
  fighter.input = input;
  fighter.timeout = 0.65;
}

function finish(world: World) {
  if (world.ended) return;
  const alive = world.fighters.filter(fighter => fighter.hp > 0);
  if (alive.length > 1 && world.time > 0) return;
  const ranked = [...alive].sort((a, b) => b.hp - a.hp);
  world.ended = true;
  world.winner = ranked[0] && ranked[0].hp !== ranked[1]?.hp ? ranked[0].player.id : null;
  world.rematchIn = rematchDelay;
  world.hitStop = 0;
}

export const rules: RealtimeGameRules<World, Input, World, Settings> = {
  mode: "realtime",
  create({ matchId, players, settings, random }) {
    const seed = { randomState: Math.floor(random() * 0x1_0000_0000) >>> 0 };
    const arenaId = pick(seed, arenaIds);
    const practice = players.length === 1;
    const roster = practice ? [...players, { id: "chaos-bot", name: "Robot công trường", seat: 1 }] : players;
    const fighters = roster.map((player, index): Fighter => {
      const margin = 90;
      const x = roster.length === 2 ? arenaCenter - 165 + index * 330
        : mainFloor.x + margin + index * (mainFloor.w - 2 * margin) / (roster.length - 1);
      const y = roster.length === 2 ? 598 : 588 - (index % 3) * 111;
      return { player, x, y, vx: 0, vy: 0, lock: 0, hp: 100, energy: 100,
        weapon: null, points: makeBody(x, y),
        input: { ...idle }, presses: { ...idle }, cooldown: 0, timeout: 0,
        grounded: false, gravityX: 0, gravityY: 1, gravityTime: 0, stun: 0, grab: null,
        skillCooldown: 0, swing: 0,
        stride: 0, facing: index % 2 ? -1 : 1, coyote: 0, jumpBuffer: 0,
        lean: 0, spin: 0, windup: null, guard: 0, chill: 0, stagger: 0, meleeRecovery: 0,
        grip: { angle: index % 2 ? Math.PI : 0, speed: 0, last: null, weapon: null, contacts: [] } };
    });
    const world: World = { matchId, arenaId, randomState: seed.randomState, fighters, settings, practice, items: [],
      time: settings.time, nextItem: 0, nextEffect: 0, nextProjectile: 0, supply: supplyInterval, crane: 0, ended: false,
      winner: null, rematchIn: 0, rematchBlocked: false, projectiles: [], vortices: [], ropes: [], gates: [], flashes: [], hitStop: 0 };
    stockOpeningWeapons(world);
    return world;
  },
  parseAction,
  apply(world, id, input) {
    const fighter = world.fighters.find(candidate => candidate.player.id === id);
    if (!fighter) return false;
    setInput(fighter, input);
    return true;
  },
  step(world, dt) {
    if (world.ended) {
      world.rematchIn = Math.max(0, world.rematchIn - dt);
      if (world.rematchIn < 1e-9) world.rematchIn = 0;
    } else if (world.hitStop > 0) {
      world.hitStop = Math.max(0, world.hitStop - dt);
      return;
    } else {
      world.time = Math.max(0, world.time - dt);
    }
    world.crane = Math.max(0, world.crane - dt);
    world.supply -= dt;
    if (world.supply <= 1e-9) {
      trySupplyWeapon(world);
      world.supply = supplyInterval;
    }
    if (world.practice) setInput(world.fighters[1], practiceInput(world));
    updateFields(world, dt);
    for (const fighter of world.fighters) {
      fighter.timeout -= dt;
      if (fighter.timeout <= 0) fighter.input = { ...idle, aimX: fighter.input.aimX, aimY: fighter.input.aimY };
      moveFighter(world, fighter, dt);
      if (fighter.hp && (fighter.y > height + 35 || fighter.y < -160 || fighter.x < -110 || fighter.x > width + 110)) {
        fighter.hp = 0;
        effect(world, Math.max(35, Math.min(width - 35, fighter.x)), Math.max(40, Math.min(height - 65, fighter.y)),
          "#ff6e74", { kind: "ko", strong: true });
      }
      if (!fighter.hp && fighter.weapon) drop(world, fighter, false);
      fighter.presses = { ...idle };
    }
    separateFighters(world);
    const platforms = getArena(world.arenaId).platforms;
    for (const fighter of world.fighters) {
      if (fighter.hp) {
        turnGrip(fighter, dt);
        stepBody(fighter, platforms);
      }
    }
    for (const fighter of world.fighters) resolveMelee(world, fighter, dt);
    stepProjectiles(world, dt);
    stepItems(world, dt);
    for (const fighter of world.fighters) if (!fighter.hp && fighter.weapon) drop(world, fighter, false);
    for (const flash of world.flashes) flash.life -= dt;
    world.flashes = world.flashes.filter(flash => flash.life > 0);
    finish(world);
  },
  getPlayerView: world => world,
  getResult(world): GameResult | null {
    if (!world.ended) return null;
    return { matchId: world.matchId, outcome: world.winner ? "completed" : "draw",
      standings: world.fighters.map(fighter => ({ playerId: fighter.player.id,
        rank: fighter.player.id === world.winner ? 1 : null, status: "finished" })) };
  },
};
