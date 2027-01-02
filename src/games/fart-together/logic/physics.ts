import { pointAtProgress, sampleRiver } from "./course";
import type { FartTogetherState, GateDef, GeyserDef, HippoState, TransientEvent, WindmillDef } from "./types";

export const RAFT_RADIUS = 54;
export const RAFT_MASS = 1.0;
export const HIPPO_MASS = 0.24;

export function raftRadiusForPlayers(count: number): number {
  if (count >= 7) return 66;
  if (count >= 5) return 60;
  return RAFT_RADIUS;
}

export const RIM_WALK_SPEED = 3.55; // rad/s around raft perimeter
export const BASE_THRUST = 445; // continuous fart propulsion force (scaled by player count)
export const BURST_IMPULSE = 115; // crisp initial kick when starting a fart
export const WALK_YAW_OFFSET = 0.36; // radians tangential offset when farting while walking along rim

// Tuned so players can sustain a hilarious ~3-second continuous ripper on a full gas tank!
export const GAS_MAX = 100;
export const GAS_BURST_COST = 4;
export const GAS_DRAIN_PER_SEC = 31;
export const GAS_REGEN_PER_SEC = 28;
export const POOP_STRAIN_SECONDS = 0.45;

export const SYNC_WINDOW_SECONDS = 0.26;
export const SYNC_ANGLE_COS = 0.52;
export const SYNC_BONUS_MULT = 1.28;

export const SLAP_REACH_RAD = 1.38;
export const SLAP_COOLDOWN = 1.0;
export const SLAP_KNOCK_RAD = 0.55;

export const LINEAR_DRAG = 1.42;
export const QUAD_DRAG = 0.002;
export const ANGULAR_DRAG = 2.75;
export const MAX_OMEGA = 5.1;
export const MAX_SPEED = 560;

export const FINISH_PROGRESS = 0.968;

export function wrapAngle(a: number): number {
  let r = (a + Math.PI) % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r - Math.PI;
}

export function shortestAngleDelta(from: number, to: number): number {
  return wrapAngle(to - from);
}

export function pushEvent(state: FartTogetherState, event: Omit<TransientEvent, "id">): void {
  state.events.push({ ...event, id: state.nextEventId++ });
  if (state.events.length > 24) state.events.shift();
}

export function gateEndpoints(gate: GateDef, elapsed: number): {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  cx: number;
  cy: number;
  warning: number;
} {
  const wave = Math.sin((elapsed * Math.PI * 2) / gate.period + gate.phase);
  const offset = wave * gate.amplitude;
  const ux = Math.cos(gate.axisAngle);
  const uy = Math.sin(gate.axisAngle);
  const cx = gate.x + ux * offset;
  const cy = gate.y + uy * offset;
  const warning = Math.max(0, 1 - Math.abs(wave));
  return {
    ax: cx - ux * gate.barHalfLength,
    ay: cy - uy * gate.barHalfLength,
    bx: cx + ux * gate.barHalfLength,
    by: cy + uy * gate.barHalfLength,
    cx,
    cy,
    warning,
  };
}

export function windmillAngle(mill: WindmillDef, elapsed: number): number {
  return mill.initialAngle + elapsed * mill.speed;
}

export function geyserPhaseState(geyser: GeyserDef, elapsed: number): {
  state: "idle" | "warning" | "erupting";
  intensity: number;
} {
  const t = (((elapsed + geyser.phase) % geyser.period) + geyser.period) % geyser.period;
  if (t < geyser.activeDuration) {
    const frac = t / geyser.activeDuration;
    return { state: "erupting", intensity: Math.sin(frac * Math.PI) };
  }
  const warnStart = Math.max(geyser.activeDuration, geyser.period - geyser.warnDuration);
  if (t >= warnStart) {
    return { state: "warning", intensity: (t - warnStart) / Math.max(0.01, geyser.period - warnStart) };
  }
  return { state: "idle", intensity: 0 };
}

function closestPointOnSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): { x: number; y: number } {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-6) return { x: ax, y: ay };
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  return { x: ax + abx * t, y: ay + aby * t };
}

function applyRaftDamage(
  state: FartTogetherState,
  knockX: number,
  knockY: number,
  spin: number,
  kind: "damage" | "croc-bite" | "geyser" = "damage",
): void {
  const { raft } = state;
  if (raft.invuln > 0) return;
  raft.hp = Math.max(0, raft.hp - 1);
  raft.invuln = 1.15;
  raft.vx += knockX;
  raft.vy += knockY;
  raft.omega = Math.max(-MAX_OMEGA, Math.min(MAX_OMEGA, raft.omega + spin));
  raft.squash = 0.34;
  raft.squashAngle = Math.atan2(knockY, knockX);
  pushEvent(state, { kind, x: raft.x, y: raft.y, intensity: 1 });
  if (raft.hp <= 0) {
    state.deaths += 1;
    state.phase = "respawning";
    state.respawnTimer = 1.2;
    pushEvent(state, { kind: "sink", x: raft.x, y: raft.y, intensity: 1 });
  }
}

export function respawnAtCheckpoint(state: FartTogetherState): void {
  const idx = state.settings.difficulty === "nightmare" ? 0 : state.checkpointIndex;
  const cp = state.course.checkpoints[idx] ?? state.course.checkpoints[0];
  if (state.settings.difficulty === "nightmare") {
    state.checkpointIndex = 0;
    state.bestProgress = 0;
  }
  const { raft } = state;
  raft.x = cp.x;
  raft.y = cp.y;
  raft.vx = 0;
  raft.vy = 0;
  raft.angle = cp.heading;
  raft.omega = 0;
  raft.hp = raft.maxHp;
  raft.invuln = 1.4;
  raft.squash = 0;
  raft.poopSlow = 0;
  raft.turboTime = 0;
  state.poops = [];
  state.takenChilis = [];
  state.croc.active = false;
  state.croc.biteCooldown = 0;
  state.geyserCooldown = 0;
  state.progress = cp.progress;

  const count = Math.max(1, state.hippos.length);
  const arcSpan = Math.min(Math.PI * 1.65, 0.52 * (count - 1));
  state.hippos.forEach((h, i) => {
    const spread = count === 1 ? 0 : ((i / (count - 1)) - 0.5) * arcSpan;
    h.localAngle = Math.PI + spread;
    h.worldAngle = wrapAngle(raft.angle + h.localAngle);
    h.gas = GAS_MAX;
    h.strain = 0;
    h.farting = false;
    h.fartPower = 0;
    h.stun = 0;
    h.poopAnim = 0;
  });
}

function handleSlap(state: FartTogetherState, attacker: HippoState): void {
  if (!state.settings.slapEnabled || attacker.slapCooldown > 0 || attacker.stun > 0) return;
  attacker.slapCooldown = SLAP_COOLDOWN;
  attacker.slapAnim = 0.28;

  let victim: HippoState | null = null;
  let bestDelta = SLAP_REACH_RAD;
  let signedDelta = 0;
  for (const other of state.hippos) {
    if (other.playerId === attacker.playerId) continue;
    const delta = shortestAngleDelta(attacker.localAngle, other.localAngle);
    const abs = Math.abs(delta);
    if (abs < bestDelta) {
      bestDelta = abs;
      victim = other;
      signedDelta = delta >= 0 ? 1 : -1;
    }
  }

  if (victim) {
    victim.localAngle = wrapAngle(victim.localAngle + signedDelta * SLAP_KNOCK_RAD);
    victim.stun = Math.max(victim.stun, 0.44);
    victim.farting = false;
    victim.fartPower = 0;
    attacker.slaps += 1;
    state.raft.omega = Math.max(-MAX_OMEGA, Math.min(MAX_OMEGA, state.raft.omega + signedDelta * 0.72));
    const vx = state.raft.x + Math.cos(victim.worldAngle) * state.raft.radius;
    const vy = state.raft.y + Math.sin(victim.worldAngle) * state.raft.radius;
    pushEvent(state, { kind: "slap", x: vx, y: vy, playerId: attacker.playerId, intensity: 1 });
  }
}

/**
 * Comedic multiplayer jostling: when 2+ chubby hippos crowd the same spot on the rim,
 * they gently shove each other apart so a crowd of 4-8 friends creates hilarious scrambling!
 */
function resolveRimJostling(hippos: HippoState[], raftRadius: number, dt: number): void {
  if (hippos.length < 2) return;
  const minSep = Math.min(0.46, (Math.PI * 1.75) / hippos.length);
  const pushStrength = (54 / raftRadius) * 6.5;
  for (let i = 0; i < hippos.length; i++) {
    for (let j = i + 1; j < hippos.length; j++) {
      const a = hippos[i];
      const b = hippos[j];
      const delta = shortestAngleDelta(a.localAngle, b.localAngle);
      const abs = Math.abs(delta);
      if (abs < minSep) {
        const dir = abs < 1e-4 ? (i % 2 === 0 ? 1 : -1) : Math.sign(delta);
        const shift = (minSep - abs) * Math.min(0.45, dt * pushStrength);
        a.localAngle = wrapAngle(a.localAngle - dir * shift * 0.5);
        b.localAngle = wrapAngle(b.localAngle + dir * shift * 0.5);
      }
    }
  }
}

export function stepPhysics(state: FartTogetherState, dt: number): void {
  if (state.events.length > 14) {
    state.events = state.events.slice(-14);
  }

  if (state.phase === "countdown") {
    state.countdown -= dt;
    if (state.countdown <= 0) {
      state.countdown = 0;
      state.phase = "playing";
    }
    return;
  }

  if (state.phase === "respawning") {
    state.respawnTimer -= dt;
    if (state.respawnTimer <= 0) {
      respawnAtCheckpoint(state);
      state.phase = "playing";
    }
    return;
  }

  if (state.phase === "finished") return;

  state.elapsed += dt;
  const { raft, hippos, course } = state;
  const diffSpeedMult = state.settings.difficulty === "normal" ? 1 : state.settings.difficulty === "hard" ? 1.18 : 1.26;

  raft.invuln = Math.max(0, raft.invuln - dt);
  raft.squash = Math.max(0, raft.squash - dt * 2.2);
  raft.poopSlow = Math.max(0, raft.poopSlow - dt);
  raft.turboTime = Math.max(0, raft.turboTime - dt);
  state.geyserCooldown = Math.max(0, state.geyserCooldown - dt);

  state.poops = state.poops
    .map((p) => ({ ...p, ttl: p.ttl - dt }))
    .filter((p) => p.ttl > 0);

  // 1. Update hippos along rim + compute shifted Center of Mass
  const playerCount = Math.max(1, hippos.length);
  const scaleByPlayers = 1 / Math.pow(playerCount, 0.58);
  const totalMass = RAFT_MASS + playerCount * HIPPO_MASS;
  const inertia = 0.5 * RAFT_MASS * raft.radius * raft.radius + playerCount * HIPPO_MASS * raft.radius * raft.radius * 0.85;

  const newlyBursting: HippoState[] = [];

  for (const h of hippos) {
    const input = state.inputs[h.playerId] ?? { move: 0, fart: false, slap: false, seq: 0 };
    const prevFart = state.prevFart[h.playerId] ?? false;
    const prevSlap = state.prevSlap[h.playerId] ?? false;

    h.stun = Math.max(0, h.stun - dt);
    h.slapCooldown = Math.max(0, h.slapCooldown - dt);
    h.slapAnim = Math.max(0, h.slapAnim - dt);
    h.poopAnim = Math.max(0, h.poopAnim - dt);

    if (input.slap && !prevSlap) {
      handleSlap(state, h);
    }

    if (h.stun <= 0) {
      h.moveDir = input.move;
      h.localAngle = wrapAngle(h.localAngle + input.move * RIM_WALK_SPEED * dt);
    } else {
      h.moveDir = 0;
    }

    const wantsFart = input.fart && h.stun <= 0;
    const turbo = raft.turboTime > 0;

    if (wantsFart) {
      if (turbo || h.gas > 0.5) {
        const isBurstStart = !prevFart;
        h.farting = true;
        h.strain = 0;
        h.fartPower = Math.min(1, h.fartPower + dt * 7);
        if (!turbo) {
          const drain = (isBurstStart ? GAS_BURST_COST : 0) + GAS_DRAIN_PER_SEC * dt;
          h.gas = Math.max(0, h.gas - drain);
        }
        if (isBurstStart) {
          h.farts += 1;
          h.lastBurstAt = state.elapsed;
          newlyBursting.push(h);
          const wa = wrapAngle(raft.angle + h.localAngle);
          pushEvent(state, {
            kind: "fart",
            x: raft.x + Math.cos(wa) * raft.radius,
            y: raft.y + Math.sin(wa) * raft.radius,
            angle: wa,
            playerId: h.playerId,
            intensity: turbo ? 1.35 : 1,
          });
        }
      } else {
        h.farting = false;
        h.fartPower = Math.max(0, h.fartPower - dt * 5);
        h.strain += dt;
        if (h.strain >= POOP_STRAIN_SECONDS) {
          h.strain = 0;
          h.stun = 0.88;
          h.poopAnim = 1.65;
          h.gas = 36;
          h.poops += 1;
          raft.poopSlow = Math.max(raft.poopSlow, 2.3);
          state.poops.push({
            id: state.nextPoopId++,
            localAngle: h.localAngle,
            radialFraction: 0.45 + ((h.poops * 19) % 28) / 100,
            ttl: 5.5,
          });
          if (state.poops.length > 6) state.poops.shift();
          const wa = wrapAngle(raft.angle + h.localAngle);
          pushEvent(state, {
            kind: "poop",
            x: raft.x + Math.cos(wa) * raft.radius * 0.7,
            y: raft.y + Math.sin(wa) * raft.radius * 0.7,
            playerId: h.playerId,
            intensity: 1,
          });
        }
      }
    } else {
      h.farting = false;
      h.strain = Math.max(0, h.strain - dt * 2.2);
      h.fartPower = Math.max(0, h.fartPower - dt * 5.5);
      h.gas = Math.min(GAS_MAX, h.gas + GAS_REGEN_PER_SEC * dt);
    }

    state.prevFart[h.playerId] = input.fart;
    state.prevSlap[h.playerId] = input.slap;
  }

  // Apply gentle comedic rim jostling between crowded hippos
  resolveRimJostling(hippos, raft.radius, dt);

  let comX = 0;
  let comY = 0;
  for (const h of hippos) {
    h.worldAngle = wrapAngle(raft.angle + h.localAngle);
    comX += Math.cos(h.worldAngle) * raft.radius * HIPPO_MASS;
    comY += Math.sin(h.worldAngle) * raft.radius * HIPPO_MASS;
  }
  comX /= totalMass;
  comY /= totalMass;

  // 2. Detect Co-op Sync Bonus
  let syncTriggered = false;
  if (state.settings.syncBonus && newlyBursting.length > 0 && hippos.length >= 2 && state.elapsed - state.lastSyncAt > 0.35) {
    for (const starter of newlyBursting) {
      const partner = hippos.find(
        (other) =>
          other.playerId !== starter.playerId &&
          other.lastBurstAt > 0 &&
          Math.abs(state.elapsed - other.lastBurstAt) <= SYNC_WINDOW_SECONDS &&
          Math.cos(shortestAngleDelta(starter.worldAngle, other.worldAngle)) >= SYNC_ANGLE_COS,
      );
      if (partner) {
        syncTriggered = true;
        state.syncCount += 1;
        state.lastSyncAt = state.elapsed;
        starter.syncs += 1;
        partner.syncs += 1;
        pushEvent(state, { kind: "sync", x: raft.x, y: raft.y, intensity: 1.25 });
        break;
      }
    }
  }

  // 3. Accumulate resultant linear force F_net & angular torque tau_net
  let fx = 0;
  let fy = 0;
  let torque = 0;
  const turboMult = raft.turboTime > 0 ? 1.38 : 1.0;
  const poopMult = raft.poopSlow > 0 ? 0.72 : 1.0;
  const syncMult = syncTriggered ? SYNC_BONUS_MULT : 1.0;

  for (const h of hippos) {
    if (!h.farting) continue;
    const isFreshBurst = newlyBursting.includes(h);
    const thrustAngle = h.worldAngle + Math.PI + h.moveDir * WALK_YAW_OFFSET;
    const continuousMag = BASE_THRUST * scaleByPlayers * turboMult * poopMult * syncMult;
    const burstMag = isFreshBurst ? (BURST_IMPULSE * scaleByPlayers * turboMult * syncMult) / Math.max(dt, 1 / 60) : 0;
    const mag = continuousMag + burstMag;

    const pfx = Math.cos(thrustAngle) * mag;
    const pfy = Math.sin(thrustAngle) * mag;
    fx += pfx;
    fy += pfy;

    const rpx = Math.cos(h.worldAngle) * raft.radius - comX;
    const rpy = Math.sin(h.worldAngle) * raft.radius - comY;
    torque += (rpx * pfy - rpy * pfx) * 0.55;
  }

  state.netForceX = fx;
  state.netForceY = fy;
  state.netTorque = torque;

  // 4. River water current + cross-current + hydrodynamic drag
  const sample = sampleRiver(course, raft.x, raft.y);
  state.progress = sample.progress;
  if (sample.progress > state.bestProgress) state.bestProgress = sample.progress;

  const waterVx = (sample.tangentX * sample.current + sample.normalX * sample.crossCurrent) * diffSpeedMult;
  const waterVy = (sample.tangentY * sample.current + sample.normalY * sample.crossCurrent) * diffSpeedMult;

  const relVx = raft.vx - waterVx;
  const relVy = raft.vy - waterVy;
  const relSpeed = Math.hypot(relVx, relVy);
  const dragCoeff = LINEAR_DRAG + QUAD_DRAG * relSpeed;
  fx -= relVx * dragCoeff * totalMass;
  fy -= relVy * dragCoeff * totalMass;

  // 5. Whirlpool vortex forces & rotational torque
  for (const w of course.whirlpools) {
    const dx = w.x - raft.x;
    const dy = w.y - raft.y;
    const dist = Math.hypot(dx, dy);
    if (dist < w.radius + raft.radius && dist > 1) {
      const influence = 1 - dist / (w.radius + raft.radius);
      const nx = dx / dist;
      const ny = dy / dist;
      const tx = -ny * w.spinDir;
      const ty = nx * w.spinDir;
      fx += (nx * 0.54 + tx * 0.88) * w.strength * influence * 1.48;
      fy += (ny * 0.54 + ty * 0.88) * w.strength * influence * 1.48;
      torque += w.spinDir * w.strength * influence * raft.radius * 0.78;
    }
  }

  // Integrate linear & angular motion
  raft.vx += (fx / totalMass) * dt;
  raft.vy += (fy / totalMass) * dt;
  const speed = Math.hypot(raft.vx, raft.vy);
  if (speed > MAX_SPEED) {
    raft.vx = (raft.vx / speed) * MAX_SPEED;
    raft.vy = (raft.vy / speed) * MAX_SPEED;
  }

  raft.omega += (torque / inertia - ANGULAR_DRAG * raft.omega) * dt;
  raft.omega = Math.max(-MAX_OMEGA, Math.min(MAX_OMEGA, raft.omega));

  raft.x += raft.vx * dt;
  raft.y += raft.vy * dt;
  raft.angle = wrapAngle(raft.angle + raft.omega * dt);

  for (const h of hippos) {
    h.worldAngle = wrapAngle(raft.angle + h.localAngle);
  }

  // 6. Smooth riverbank collision
  const postSample = sampleRiver(course, raft.x, raft.y);
  const maxOffset = Math.max(20, postSample.halfWidth - raft.radius);
  if (postSample.distFromCenter > maxOffset) {
    const side = postSample.signedOffset >= 0 ? 1 : -1;
    const nx = -postSample.normalX * side;
    const ny = -postSample.normalY * side;
    const pen = postSample.distFromCenter - maxOffset;
    raft.x += nx * pen;
    raft.y += ny * pen;

    const vn = raft.vx * nx + raft.vy * ny;
    if (vn < 0) {
      const restitution = 0.56;
      raft.vx -= (1 + restitution) * vn * nx;
      raft.vy -= (1 + restitution) * vn * ny;
      const vt = raft.vx * postSample.tangentX + raft.vy * postSample.tangentY;
      raft.omega = Math.max(-MAX_OMEGA, Math.min(MAX_OMEGA, raft.omega - side * vt * 0.0085));
      raft.squash = Math.min(0.32, Math.abs(vn) / 480);
      raft.squashAngle = Math.atan2(ny, nx);
      if (Math.abs(vn) > 65) {
        pushEvent(state, { kind: "bounce", x: raft.x - nx * raft.radius, y: raft.y - ny * raft.radius, intensity: Math.min(1, Math.abs(vn) / 280) });
      }
    }

    const bankHazard = side > 0 ? postSample.leftHazard : postSample.rightHazard;
    if (bankHazard === "spikes" || bankHazard === "lava") {
      applyRaftDamage(state, nx * 225, ny * 225, side * 2.6);
    }
  }

  // 7. Bumper collisions
  for (const b of course.bumpers) {
    const dx = raft.x - b.x;
    const dy = raft.y - b.y;
    const minDist = raft.radius + b.radius;
    const dist = Math.hypot(dx, dy);
    if (dist < minDist && dist > 1e-4) {
      const nx = dx / dist;
      const ny = dy / dist;
      raft.x += nx * (minDist - dist);
      raft.y += ny * (minDist - dist);

      const vn = raft.vx * nx + raft.vy * ny;
      const bounce = b.kind === "mushroom" ? 1.18 : 0.8;
      if (vn < 0) {
        raft.vx -= (1 + bounce) * vn * nx;
        raft.vy -= (1 + bounce) * vn * ny;
      }
      if (b.kind === "mushroom") {
        raft.vx += nx * 145;
        raft.vy += ny * 145;
      }
      const cross = -nx * raft.vy + ny * raft.vx;
      raft.omega = Math.max(-MAX_OMEGA, Math.min(MAX_OMEGA, raft.omega + cross * 0.0085));
      raft.squash = 0.28;
      raft.squashAngle = Math.atan2(ny, nx);

      if (b.kind === "spike-rock") {
        applyRaftDamage(state, nx * 210, ny * 210, (cross >= 0 ? 1 : -1) * 2.5);
      } else {
        pushEvent(state, { kind: "bounce", x: b.x + nx * b.radius, y: b.y + ny * b.radius, intensity: 1 });
      }
    }
  }

  // 8. Geyser Water / Steam Eruptions!
  for (const gy of course.geysers) {
    const gs = geyserPhaseState(gy, state.elapsed);
    if (gs.state !== "erupting") continue;
    const dx = raft.x - gy.x;
    const dy = raft.y - gy.y;
    const dist = Math.hypot(dx, dy);
    if (dist < raft.radius + gy.radius && state.geyserCooldown <= 0) {
      state.geyserCooldown = 0.65;
      const dirX = dist > 2 ? dx / dist : postSample.normalX;
      const dirY = dist > 2 ? dy / dist : postSample.normalY;
      const kick = 270;
      const spin = (dx >= 0 ? 1 : -1) * 3.8;
      if (gy.lethal) {
        applyRaftDamage(state, dirX * kick, dirY * kick, spin, "geyser");
      } else {
        raft.vx += dirX * kick;
        raft.vy += dirY * kick;
        raft.omega = Math.max(-MAX_OMEGA, Math.min(MAX_OMEGA, raft.omega + spin));
        raft.squash = 0.34;
        raft.squashAngle = Math.atan2(dirY, dirX);
        pushEvent(state, { kind: "geyser", x: gy.x, y: gy.y, intensity: 1.15 });
      }
    }
  }

  // 9. Oscillating Gate collisions
  for (const g of course.gates) {
    const { ax, ay, bx, by } = gateEndpoints(g, state.elapsed);
    const pt = closestPointOnSegment(raft.x, raft.y, ax, ay, bx, by);
    const dx = raft.x - pt.x;
    const dy = raft.y - pt.y;
    const minDist = raft.radius + g.thickness;
    const dist = Math.hypot(dx, dy);
    if (dist < minDist && dist > 1e-4) {
      const nx = dx / dist;
      const ny = dy / dist;
      raft.x += nx * (minDist - dist);
      raft.y += ny * (minDist - dist);
      const vn = raft.vx * nx + raft.vy * ny;
      if (vn < 0) {
        raft.vx -= 1.68 * vn * nx;
        raft.vy -= 1.68 * vn * ny;
      }
      raft.omega = Math.max(-MAX_OMEGA, Math.min(MAX_OMEGA, raft.omega + (dx * raft.vy - dy * raft.vx) * 0.00028));
      if (g.lethal) {
        applyRaftDamage(state, nx * 225, ny * 225, 2.7);
      } else {
        raft.squash = 0.25;
        raft.squashAngle = Math.atan2(ny, nx);
        pushEvent(state, { kind: "bounce", x: pt.x, y: pt.y, intensity: 0.9 });
      }
    }
  }

  // 10. Rotating Windmill Paddle collisions
  for (const m of course.windmills) {
    const baseAngle = windmillAngle(m, state.elapsed);
    for (let k = 0; k < 2; k++) {
      const a = baseAngle + k * (Math.PI / 2);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const ax = m.x - ca * m.bladeLength;
      const ay = m.y - sa * m.bladeLength;
      const bx = m.x + ca * m.bladeLength;
      const by = m.y + sa * m.bladeLength;
      const pt = closestPointOnSegment(raft.x, raft.y, ax, ay, bx, by);
      const dx = raft.x - pt.x;
      const dy = raft.y - pt.y;
      const minDist = raft.radius + m.bladeRadius;
      const dist = Math.hypot(dx, dy);
      if (dist < minDist && dist > 1e-4) {
        const nx = dx / dist;
        const ny = dy / dist;
        raft.x += nx * (minDist - dist);
        raft.y += ny * (minDist - dist);
        const relX = pt.x - m.x;
        const relY = pt.y - m.y;
        const bladeVx = -m.speed * relY;
        const bladeVy = m.speed * relX;
        raft.vx = raft.vx * 0.45 + bladeVx * 1.2 + nx * 145;
        raft.vy = raft.vy * 0.45 + bladeVy * 1.2 + ny * 145;
        raft.omega = Math.max(-MAX_OMEGA, Math.min(MAX_OMEGA, raft.omega + Math.sign(m.speed) * 3.1));
        raft.squash = 0.28;
        raft.squashAngle = Math.atan2(ny, nx);
        pushEvent(state, { kind: "bounce", x: pt.x, y: pt.y, intensity: 1 });
      }
    }
  }

  // 11. Chili Turbo Pickups
  for (const c of course.chilis) {
    if (state.takenChilis.includes(c.id)) continue;
    if (Math.hypot(raft.x - c.x, raft.y - c.y) <= raft.radius + c.radius) {
      state.takenChilis.push(c.id);
      raft.turboTime = 3.8;
      for (const h of hippos) {
        h.gas = GAS_MAX;
        h.strain = 0;
      }
      pushEvent(state, { kind: "chili", x: c.x, y: c.y, intensity: 1.2 });
    }
  }

  // 12. Crocodile Chase Zones
  const activeZone = course.crocZones.find((z) => state.progress >= z.startProgress && state.progress <= z.endProgress);
  state.croc.biteCooldown = Math.max(0, state.croc.biteCooldown - dt);
  state.croc.snapAnim = Math.max(0, state.croc.snapAnim - dt);
  state.croc.tailPhase += dt * 8.2;

  if (activeZone) {
    if (!state.croc.active || state.croc.zoneId !== activeZone.id) {
      const spawn = pointAtProgress(course.points, course.cumLengths, course.totalLength, Math.max(0, state.progress - 0.025), 0);
      state.croc.active = true;
      state.croc.zoneId = activeZone.id;
      state.croc.x = spawn.x;
      state.croc.y = spawn.y;
      state.croc.angle = spawn.heading;
    }
    const dx = raft.x - state.croc.x;
    const dy = raft.y - state.croc.y;
    const dist = Math.hypot(dx, dy);
    const targetAngle = Math.atan2(dy, dx);
    state.croc.angle = wrapAngle(state.croc.angle + shortestAngleDelta(state.croc.angle, targetAngle) * Math.min(1, dt * 6.5));
    const lungeBoost = dist < raft.radius + 110 ? 1.18 : 1;
    const crocSpeed = activeZone.speed * diffSpeedMult * lungeBoost * (state.croc.biteCooldown > 0 ? 0.5 : 1);
    if (dist > 1) {
      state.croc.x += Math.cos(state.croc.angle) * crocSpeed * dt;
      state.croc.y += Math.sin(state.croc.angle) * crocSpeed * dt;
    }
    if (dist < raft.radius + 38 && state.croc.biteCooldown <= 0) {
      state.croc.biteCooldown = 2.2;
      state.croc.snapAnim = 0.46;
      state.crocBites += 1;
      const pushDir = dist > 1 ? { x: dx / dist, y: dy / dist } : { x: postSample.tangentX, y: postSample.tangentY };
      applyRaftDamage(state, pushDir.x * 275, pushDir.y * 275, 3.5, "croc-bite");
    }
  } else {
    state.croc.active = false;
  }

  // 13. Checkpoints & Finish Line
  if (state.settings.difficulty !== "nightmare") {
    for (const cp of course.checkpoints) {
      if (cp.index > state.checkpointIndex && state.progress >= cp.progress) {
        state.checkpointIndex = cp.index;
        if (raft.hp < raft.maxHp) raft.hp += 1;
        pushEvent(state, { kind: "checkpoint", x: cp.x, y: cp.y, intensity: 1 });
      }
    }
  }

  if (state.progress >= FINISH_PROGRESS && state.phase === "playing") {
    state.phase = "finished";
    state.finishTime = state.elapsed;
    pushEvent(state, { kind: "win", x: raft.x, y: raft.y, intensity: 1.5 });
  }
}
