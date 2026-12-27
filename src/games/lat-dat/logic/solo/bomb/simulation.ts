import { botThrow } from "./bot-throw";
import { recoverThrowables } from "./throwables";
import { updateShrinkingWalls } from "./quarry-boundary";
import { RAPIER, solidQueryGroups } from "../../physics";
import { scale, sub, v3 } from "../../math";
import { detach, releaseAll } from "../../ragdoll/grab";
import { removeRagdoll } from "../../ragdoll/body";
import { pushed } from "../health";
import type { Fighter, Round } from "../round";
import {
  BOMB_BLAST_RADIUS,
  BOMB_PASS_IMMUNITY,
  BOMB_PASS_RADIUS,
  BOMB_RANDOM_MAX,
  BOMB_RANDOM_MIN,
  type BombRoundAward,
  type BombTagState,
} from "./state";

function distSq(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
}

function rollDuration(duration: number, random: () => number) {
  if (duration > 0) return duration;
  return BOMB_RANDOM_MIN + random() * (BOMB_RANDOM_MAX - BOMB_RANDOM_MIN);
}

/**
 * Per-fighter pre-physics step for Bomb Tag:
 * - Apply the room speed bonus only while carrying a bomb.
 * - Drives quarry bot AI for local dummy opponents (`dummy-*`), respecting shrinking bounds.
 */
export function prepareBombTag(r: Round, b: BombTagState, f: Fighter) {
  const holding = b.bombs.some((bomb) => bomb.holder === f.person.id);
  f.pilot.speedScale = holding ? b.holderSpeed : 1;

  if (!f.person.id.startsWith("dummy-")) return;
  const alive = r.fighters.filter((o) => !o.out && o !== f);
  if (!alive.length) return;
  const mePos = f.doll.part("pelvis").translation();

  let chase: Fighter | undefined;
  let tx = 0;
  let tz = 0;
  let sprint = true;

  if (holding) {
    let best: Fighter | null = null;
    let bestD = Infinity;
    for (const o of alive) {
      if (b.bombs.some((bomb) => bomb.holder === o.person.id)) continue;
      const d = distSq(mePos, o.doll.part("pelvis").translation());
      if (d < bestD) {
        bestD = d;
        best = o;
      }
    }
    chase = best ?? alive[0];
    const tp = chase.doll.part("pelvis").translation();
    tx = tp.x - mePos.x;
    tz = tp.z - mePos.z;
  } else {
    let threatPos: { x: number; z: number } | null = null;
    let threatD = Infinity;
    for (const bomb of b.bombs) {
      const holder = alive.find((o) => o.person.id === bomb.holder);
      if (!holder) continue;
      const hp = holder.doll.part("pelvis").translation();
      const d = distSq(mePos, hp);
      if (d < threatD) {
        threatD = d;
        threatPos = hp;
      }
    }
    const safeR = Math.max(4.5, b.currentHalf - 2.6);
    if (threatPos) {
      // Pick the best flee direction around the quarry that stays well inside the shrinking walls
      let bestDirX = mePos.x - threatPos.x;
      let bestDirZ = mePos.z - threatPos.z;
      let bestScore = -Infinity;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI * 2) / 8;
        const candX = Math.max(-safeR, Math.min(safeR, mePos.x + Math.sin(a) * 6));
        const candZ = Math.max(-safeR, Math.min(safeR, mePos.z + Math.cos(a) * 6));
        const dThreat = Math.hypot(candX - threatPos.x, candZ - threatPos.z);
        const wallMargin = Math.min(safeR - Math.abs(candX), safeR - Math.abs(candZ));
        const score = dThreat + wallMargin * 0.4;
        if (score > bestScore) {
          bestScore = score;
          bestDirX = candX - mePos.x;
          bestDirZ = candZ - mePos.z;
        }
      }
      tx = bestDirX;
      tz = bestDirZ;
    } else {
      tx = -mePos.z;
      tz = mePos.x;
      sprint = false;
    }
  }

  const len = Math.hypot(tx, tz) || 1;
  const yaw = Math.atan2(tx / len, tz / len);
  const jump = Math.sin(r.seconds * 1.9 + f.person.seat * 1.7) > 0.96;
  f.pilot.input = {
    mx: 0,
    mz: 1,
    yaw,
    pitch: -0.15,
    jump,
    left: holding && Math.hypot(tx, tz) < 2.2,
    right: holding && Math.hypot(tx, tz) < 2.2,
    sprint,
    crouch: false,
  };
  if (chase) botThrow(r, b, f, chase);
}

function eliminateByBomb(r: Round, b: BombTagState, active: Fighter[], f: Fighter, by: string) {
  f.out = { cause: "bomb", by, at: r.seconds };
  b.elimOrder.push(f.person.id);
  detach(
    r.world,
    active.map((o) => o.pilot),
    f.doll.bodies,
  );
  releaseAll(r.world, f.pilot);
  removeRagdoll(r.world, f.doll);
}

/**
 * Post-physics step for enclosed-mine Bomb Tag:
 * - No abyss / fall elimination (the quarry has a solid floor).
 * - Smoothly updates the 4 kinematic shrinking molten walls.
 * - Transfers bombs on touch / punch / push with 0.8s pass immunity.
 * - Detonates expired bombs, blasts nearby fighters, and shrinks the map every wave!
 * - Awards Top 1 (+3), Top 2 (+2, or +1 in 2P), Top 3 (+1) placement points with NO kills/deaths logic.
 */
export function stepBombTag(r: Round, b: BombTagState, dt: number, random: () => number) {
  if (r.phase !== "fight") return;
  const active = r.fighters.filter((f) => !f.out);
  updateShrinkingWalls(r.world, b, active, dt);
  recoverThrowables(r, b);

  if (active.length <= 1) {
    finishBombRound(r, b, active[0]);
    return;
  }

  // Assign bombs if fewer than desired
  const desired = Math.max(1, Math.min(b.count, active.length - 1));
  if (b.bombs.length < desired) {
    b.assignDelay = Math.max(0, b.assignDelay - dt);
    if (b.assignDelay <= 1e-6) {
      const candidates = active.filter((f) => !b.bombs.some((bomb) => bomb.holder === f.person.id));
      while (b.bombs.length < desired && candidates.length > 0) {
        const pick = Math.floor(random() * candidates.length);
        const chosen = candidates.splice(pick, 1)[0];
        const maxTimer = rollDuration(b.duration, random);
        b.bombs.push({
          id: b.nextBombId++,
          holder: chosen.person.id,
          timer: maxTimer,
          maxTimer,
          hidden: b.duration === 0,
          immuneUntil: r.seconds + BOMB_PASS_IMMUNITY,
          lastFrom: "",
        });
      }
    }
  }

  // Touch / punch / push bomb transfer
  const passR2 = BOMB_PASS_RADIUS * BOMB_PASS_RADIUS;
  for (const bomb of b.bombs) {
    if (r.seconds < bomb.immuneUntil) continue;
    const holder = active.find((f) => f.person.id === bomb.holder);
    if (!holder || holder.health.stunnedUntil > r.seconds) continue;
    const hp = holder.doll.part("pelvis").translation();

    let closest: Fighter | null = null;
    let closestD2 = passR2;
    for (const other of active) {
      if (other === holder) continue;
      if (b.bombs.some((otherBomb) => otherBomb.holder === other.person.id)) continue;
      const op = other.doll.part("pelvis").translation();
      const d2 = distSq(hp, op);
      if (d2 < closestD2) {
        // A short reach around a corner must not pass through a rock or bridge support.
        if (d2 > 1e-6 && r.world.castRay(new RAPIER.Ray(hp, sub(op, hp)), 1, true, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC, solidQueryGroups)) continue;
        closestD2 = d2;
        closest = other;
      }
    }
    if (closest) {
      const prevId = bomb.holder;
      bomb.holder = closest.person.id;
      bomb.lastFrom = prevId;
      bomb.immuneUntil = r.seconds + BOMB_PASS_IMMUNITY;
      pushed(closest.health, prevId, r.seconds);
      const op = closest.doll.part("pelvis").translation();
      const dir = sub(op, hp);
      const len = Math.hypot(dir.x, dir.z) || 1;
      const push = v3((dir.x / len) * 3.2, 1.4, (dir.z / len) * 3.2);
      for (const body of closest.doll.bodies) body.applyImpulse(scale(push, body.mass()), true);
    }
  }

  // Tick timers & detonate expired bombs
  const exploded: typeof b.bombs = [];
  for (const bomb of b.bombs) {
    bomb.timer -= dt;
    if (bomb.timer <= 0) exploded.push(bomb);
  }
  if (exploded.length > 0) {
    b.bombs = b.bombs.filter((bomb) => bomb.timer > 0);
    for (const bomb of exploded) {
      const holder = active.find((f) => f.person.id === bomb.holder && !f.out);
      if (!holder) continue;
      const pos = holder.doll.part("pelvis").translation();
      b.blasts.push({
        id: b.nextBlastId++,
        at: [pos.x, pos.y, pos.z],
        time: r.seconds,
        victim: holder.person.id,
      });
      eliminateByBomb(r, b, active, holder, bomb.lastFrom);

      // Blast knockback on all nearby alive fighters!
      for (const other of active) {
        if (other === holder || other.out) continue;
        const op = other.doll.part("pelvis").translation();
        const delta = sub(op, pos);
        const dist = Math.hypot(delta.x, delta.y, delta.z);
        if (dist < BOMB_BLAST_RADIUS) {
          const strength = (1 - dist / BOMB_BLAST_RADIUS) * 13 + 4;
          const horiz = Math.hypot(delta.x, delta.z) || 1;
          const impulse = v3((delta.x / horiz) * strength, Math.min(8.5, 4.2 + strength * 0.35), (delta.z / horiz) * strength);
          for (const body of other.doll.bodies) body.applyImpulse(scale(impulse, body.mass()), true);
          pushed(other.health, bomb.lastFrom || holder.person.id, r.seconds);
        }
      }
    }
    // Every bomb wave shrinks the quarry further inward!
    b.wave++;
    const shrinkStep = Math.max(2.2, (b.spec.half - b.spec.minHalf) * 0.24);
    b.targetHalf = Math.max(b.spec.minHalf, b.targetHalf - shrinkStep);
    b.assignDelay = 1.2;
  }

  b.blasts = b.blasts.filter((blast) => r.seconds - blast.time < 2.5);

  const alive = active.filter((f) => !f.out);
  if (alive.length <= 1) {
    finishBombRound(r, b, alive[0]);
  }
}

function finishBombRound(r: Round, b: BombTagState, survivor?: Fighter) {
  const podiumIds = [
    ...(survivor ? [survivor.person.id] : []),
    ...[...b.elimOrder].reverse(),
  ];
  const totalPlayers = r.fighters.length;
  const bonuses = totalPlayers <= 2 ? [3, 1] : [3, 2, 1];
  const awards: BombRoundAward[] = [];

  for (let i = 0; i < Math.min(bonuses.length, podiumIds.length); i++) {
    const id = podiumIds[i];
    const fighter = r.fighters.find((f) => f.person.id === id);
    if (!fighter) continue;
    const bonus = bonuses[i];
    fighter.person.points += bonus;
    awards.push({ id, place: (i + 1) as 1 | 2 | 3, bonus });
  }
  b.roundAwards = awards;

  const winner = survivor?.person;
  if (winner) winner.wins++;

  // Match completes after `r.target` total rounds; overall champion is highest podium points!
  const matchOver = r.number >= r.target;
  if (matchOver) {
    const ranked = [...r.fighters]
      .map((f) => f.person)
      .sort((a, c) => c.points - a.points || c.wins - a.wins);
    const champ = ranked[0];
    const tied = ranked.length > 1 && ranked[0].points === ranked[1].points;
    r.winner = tied ? "" : champ?.id ?? "";
    r.phase = "done";
  } else {
    r.winner = winner?.id ?? "";
    r.phase = "result";
  }
  r.remaining = 5;
}

export function bombTagSnapshot(b: BombTagState, seconds: number) {
  return {
    bombs: b.bombs.map((bomb) => ({
      id: bomb.id,
      holder: bomb.holder,
      urgency: Math.max(0, Math.min(1, 1 - bomb.timer / Math.max(1, bomb.maxTimer))),
      left: bomb.hidden ? -1 : Math.max(0, Math.ceil(bomb.timer)),
      hidden: bomb.hidden,
      immune: seconds < bomb.immuneUntil,
    })),
    blasts: b.blasts.map((blast) => ({ ...blast })),
    duration: b.duration,
    count: b.count,
    wave: b.wave,
    half: Math.round(b.currentHalf * 100) / 100,
    maxHalf: b.spec.half,
    shrinking: b.currentHalf - b.targetHalf > 0.15,
    awards: b.roundAwards,
  };
}
export type BombTagView = ReturnType<typeof bombTagSnapshot>;
