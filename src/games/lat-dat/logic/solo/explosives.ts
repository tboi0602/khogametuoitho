import { length, scale, sub, v3, type V3 } from "../math";
import { propGroups } from "../physics";
import { detach, releaseAll } from "../ragdoll/grab";
import { idleInput } from "../ragdoll/pilot";
import type { beforeContact } from "./combat";
import { damage, pushed } from "./health";
import { hands, type Weapon } from "./handling";
import { explosiveSpecs, items } from "./items";
import type { Round } from "./round";

const MIN_DETONATE_DROP = 3.2;

function hasAnyContact(r: Round, w: Weapon) {
  let hit = false;
  for (let i = 0; i < w.body.numColliders(); i++) {
    const col = w.body.collider(i);
    r.world.contactPairsWith(col, (other) => {
      const part = other.parent();
      const playerId = (part?.userData as { player?: string } | undefined)?.player;
      // Don't instantly detonate on the thrower's own hand on the launch tick.
      if (playerId && playerId === w.source && r.seconds < w.thrownUntil - 2.25) return;
      r.world.contactPair(col, other, (m) => {
        for (let k = 0; k < m.numSolverContacts(); k++) {
          if (m.solverContactDist(k) <= 0.04) hit = true;
        }
      });
    });
  }
  return hit;
}

/** Trigger a radial knockback shockwave that launches nearby fighters and shatters nearby glass cases. */
export function detonateWeapon(r: Round, w: Weapon) {
  const spec = explosiveSpecs[w.kind];
  if (!spec) return;
  const center = w.body.translation();
  const radius = spec.radius;
  let hitSomeone = false;

  // Shatter any glass display cases caught in the shockwave.
  for (const slot of r.racks) {
    if (!slot.glass) continue;
    const d = length(sub(slot.glass.translation(), center));
    if (d <= radius * 0.95) {
      r.world.removeRigidBody(slot.glass);
      slot.glass = null;
    }
  }

  // Launch nearby loose props outward for chaotic physics.
  for (const other of r.weapons) {
    if (other === w || other.owner) continue;
    const delta = sub(other.body.translation(), center);
    const dist = length(delta);
    if (dist < 0.05 || dist > radius) continue;
    const fall = Math.max(0.25, 1 - dist / radius);
    const impulse = scale(delta, (other.body.mass() * 11 * fall) / dist);
    impulse.y += other.body.mass() * 3.5 * fall;
    other.body.applyImpulse(impulse, true);
  }

  // Blast every fighter inside the shockwave radially outward & upward (ring-out knockback!).
  for (const f of r.fighters) {
    if (f.out) continue;
    const pelvis = f.doll.part("pelvis");
    const pos = pelvis.translation();
    const delta = sub(pos, center);
    const dist = length(delta);
    if (dist > radius) continue;

    const fall = Math.max(0.35, 1 - dist / radius);
    const flat = Math.hypot(delta.x, delta.z);
    let ax = flat > 0.12 ? delta.x / flat : 0;
    let az = flat > 0.12 ? delta.z / flat : 0;
    if (w.thrust) {
      const tf = Math.hypot(w.thrust.x, w.thrust.z);
      if (tf > 0.1) {
        const fx = w.thrust.x / tf;
        const fz = w.thrust.z / tf;
        // Rockets impart strong forward launch along flight path when detonating close to a target.
        const bias = dist < 2.4 ? 0.65 : 0.25;
        ax = ax * (1 - bias) + fx * bias;
        az = az * (1 - bias) + fz * bias;
      }
    }
    const norm = Math.hypot(ax, az);
    const axis: V3 = norm > 0.05 ? v3(ax / norm, 0, az / norm) : v3(0, 0, 1);

    const kick = spec.kick * fall;
    const lift = spec.lift * fall;
    const dv = v3(axis.x * kick, lift, axis.z * kick);

    // Release grips & briefly stun so targets genuinely fly backward off ledges.
    f.health.stunnedUntil = Math.max(f.health.stunnedUntil, r.seconds + Math.min(0.62, 0.34 + kick / 45));
    detach(
      r.world,
      r.fighters.map((o) => o.pilot),
      f.doll.bodies,
    );
    for (const hand of hands) if (f.pilot.grips[hand]) f.pilot.blocked[hand] = true;
    releaseAll(r.world, f.pilot);
    f.pilot.input = idleInput(f.pilot.facing);

    for (const body of f.doll.bodies) body.applyImpulse(scale(dv, body.mass()), true);

    const dmg = Math.max(1, Math.round(spec.damage * fall));
    const dealt = damage(f.health, dmg, r.seconds);
    if (w.source && w.source !== f.person.id) pushed(f.health, w.source, r.seconds);
    if (!f.health.hp) f.fatal = { cause: "damage", by: w.source, weapon: items[w.kind].name };

    r.hits.push({
      key: ++r.hitId,
      time: r.seconds,
      target: f.person.id,
      point: center,
      amount: dealt,
      kick,
      blast: hitSomeone ? undefined : radius,
    });
    hitSomeone = true;
  }

  // Always emit a visual explosion blast ring even if nobody was inside the radius.
  if (!hitSomeone) {
    r.hits.push({
      key: ++r.hitId,
      time: r.seconds,
      target: "",
      point: center,
      amount: 0,
      kick: spec.kick,
      blast: radius,
    });
  }

  r.world.removeRigidBody(w.body);
  const idx = r.weapons.indexOf(w);
  if (idx >= 0) r.weapons.splice(idx, 1);
}

/** Advance rocket thrust, check impact/fuse detonations, and trigger blast shockwaves. */
export function stepExplosives(r: Round, before: ReturnType<typeof beforeContact>) {
  const triggered: Weapon[] = [];
  for (const w of r.weapons) {
    if (w.owner || w.fuseAt === undefined) continue;
    const spec = explosiveSpecs[w.kind];
    if (!spec) continue;

    // Re-enable full prop collisions once clear of the thrower's arm (~0.2s after launch).
    const age = r.seconds - (w.thrownUntil - 2.5);
    if (age > 0.2) {
      for (let i = 0; i < w.body.numColliders(); i++) w.body.collider(i).setCollisionGroups(propGroups);
    }

    // Keep powered rockets zooming straight along their launch vector.
    if (w.thrust) {
      w.body.setLinvel(w.thrust, true);
      w.body.setAngvel(v3(), true);
    }

    const prior = before.get(w.body.handle);
    const speedDrop = prior ? length(sub(prior.v, w.body.linvel())) : 0;
    const touched = spec.impactTrigger && hasAnyContact(r, w);
    const fuseDone = r.seconds >= w.fuseAt;
    if (fuseDone || touched || (spec.impactTrigger && age > 0.06 && speedDrop >= MIN_DETONATE_DROP)) {
      triggered.push(w);
    }
  }
  for (const w of triggered) detonateWeapon(r, w);
}
