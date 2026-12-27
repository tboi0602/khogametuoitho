import type { RigidBody } from "../physics";
import { add, scale, sub, v3, type V3 } from "../math";
import { detach, releaseAll } from "../ragdoll/grab";
import { idleInput } from "../ragdoll/pilot";
import { quarryStrike } from "./bomb/throwables";
import { trainStrike } from "./train-combat";
import { damage, pushed } from "./health";
import { hands, type Weapon } from "./handling";
import { items, type ItemKind } from "./items";
import type { Fighter, Round } from "./round";

export const minImpactVelocity = 3.2;
export function impact(kind: ItemKind, speed: number) {
  if (speed < minImpactVelocity) return null;
  const spec = items[kind],
    momentum = speed * spec.mass;
  return {
    amount: Math.min(spec.maxDamage, Math.round(spec.baseDamage + momentum * spec.momentumMultiplier)),
    kick: Math.min(12, spec.knockbackForce * (0.45 + momentum / 20)),
  };
}

function motion(b: RigidBody) {
  return { centre: b.worldCom(), v: b.linvel(), spin: b.angvel() };
}
function atPoint(m: ReturnType<typeof motion>, point: V3) {
  const d = sub(point, m.centre),
    a = m.spin;
  return add(m.v, v3(a.y * d.z - a.z * d.y, a.z * d.x - a.x * d.z, a.x * d.y - a.y * d.x));
}
const dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z;

// The solver has already slowed the two bodies by the time it reports a contact.
export function beforeContact(r: Round) {
  const before = new Map<number, ReturnType<typeof motion>>();
  for (const w of r.weapons) {
    if (r.bombTag && (!w.launched || w.owner)) continue;
    if (w.owner || r.seconds < w.thrownUntil) before.set(w.body.handle, motion(w.body));
  }
  if (before.size)
    for (const f of r.fighters) if (!f.out) for (const b of f.doll.bodies) before.set(b.handle, motion(b));
  return before;
}

type Strike = { w: Weapon; speed: number; point: V3; direction: V3 };
export type HitEffect = {
  key: number;
  time: number;
  target: string;
  amount: number;
  point: V3;
  kick: number;
  blast?: number;
};

export function resolveHits(r: Round, before: ReturnType<typeof beforeContact>) {
  const hits = new Map<Fighter, Strike>();
  for (const w of r.weapons) {
    if (r.train && w.kind === "coal" && (!w.launched || w.owner)) continue;
    const moving = before.get(w.body.handle);
    if (!moving) continue;
    const touching = new Set<string>();
    for (let j = 0; j < w.body.numColliders(); j++) {
      const collider = w.body.collider(j);
      r.world.contactPairsWith(collider, (other) => {
        const part = other.parent();
        const id = (part?.userData as { player?: string } | undefined)?.player;
        if (!part || !id || id === w.source) return;
        const target = r.fighters.find((f) => f.person.id === id && !f.out);
        const prior = before.get(part.handle);
        if (!target || !prior) return;
        r.world.contactPair(collider, other, (m, flipped) => {
          const n = scale(m.normal(), flipped ? -1 : 1);
          for (let i = 0; i < m.numSolverContacts(); i++) {
            // Rapier may stop a fast sphere just before contact. Require a
            // real impulse when accepting that small positive separation.
            if (m.solverContactDist(i) > 0.01 &&
              !((r.bombTag || w.kind === "coal") && m.numContacts() === 1 && m.contactImpulse(0) > 0)) continue;
            touching.add(id);
            if (w.touching.has(id)) continue;
            const point = m.solverContactPoint(i);
            if (!point) continue;
            const velocity = atPoint(moving, point);
            const speed = dot(sub(velocity, atPoint(prior, point)), n);
            if (speed < minImpactVelocity || dot(velocity, n) < 1.5 || speed <= (hits.get(target)?.speed ?? 0))
              continue;
            hits.set(target, { w, speed, point, direction: velocity });
          }
        });
      });
    }
    w.touching = touching;
  }
  // Select one contact per doll even when a hammer touches several limbs.
  for (const [f, { w, speed, point, direction }] of hits) {
    if (r.bombTag) {
      quarryStrike(r, f, w, point);
      continue;
    }
    if (r.train) {
      trainStrike(r, f, w, point);
      continue;
    }
    const hit = impact(w.kind, speed);
    if (!hit) continue;
    const amount = damage(f.health, hit.amount, r.seconds);
    if (!amount) continue;
    pushed(f.health, w.source, r.seconds);
    if (!f.health.hp) f.fatal = { cause: "damage", by: w.source, weapon: items[w.kind].name };
    const pelvis = f.doll.part("pelvis");
    const flat = Math.hypot(direction.x, direction.z);
    const axis = flat > 0.1 ? v3(direction.x / flat, 0, direction.z / flat) : v3();
    const transferred = sub(pelvis.linvel(), before.get(pelvis.handle)!.v);
    const dv = scale(axis, Math.max(0, hit.kick - Math.max(0, dot(axis, transferred))));
    dv.y = Math.max(0, Math.min(3.8, hit.kick * 0.35) - Math.max(0, transferred.y));
    if (hit.kick >= 6) {
      f.health.stunnedUntil = r.seconds + Math.min(0.45, 0.25 + (hit.kick - 6) / 30);
      detach(
        r.world,
        r.fighters.map((o) => o.pilot),
        f.doll.bodies,
      );
      for (const hand of hands) if (f.pilot.grips[hand]) f.pilot.blocked[hand] = true;
      releaseAll(r.world, f.pilot);
      f.pilot.input = idleInput(f.pilot.facing);
    }
    for (const body of f.doll.bodies) body.applyImpulse(scale(dv, body.mass()), true);
    r.hits.push({ key: ++r.hitId, time: r.seconds, target: f.person.id, point, amount, kick: hit.kick });
  }
  r.hits = r.hits.filter((hit) => r.seconds - hit.time < 0.65);
}
