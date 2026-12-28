import { RAPIER, npcQueryGroups, type RigidBody } from "../../physics";
import { flatDist, inArtworkReach, type Point3 } from "../maps/museum";
import type { Fighter, Round } from "../round";
import { nearStation, withinGrab } from "./mission";
import { clearPath } from "./sight";
import type { MuseumArtworkState, MuseumState } from "./state";

export type Loot =
  | { kind: "held"; by: string }
  | { kind: "loose"; body: RigidBody; thrower: string; since: number }
  | { kind: "delivered" };

export const heldBag = (m: MuseumState, id: string) =>
  m.artworks.find(a => a.loot?.kind === "held" && a.loot.by === id);

export const deliveredCount = (m: MuseumState) =>
  m.artworks.filter(a => a.loot?.kind === "delivered").length;

function carrierPosition(r: Round, m: MuseumState, id: string) {
  const doll = r.fighters.find(f => f.person.id === id)?.doll ?? m.npcs.find(n => n.id === id)?.doll;
  return doll?.part("pelvis").translation();
}

export function releaseBag(r: Round, m: MuseumState, id: string, p: Point3, yaw?: number) {
  const art = heldBag(m, id);
  if (!art) return;
  const body = r.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
    .setTranslation(p.x, p.y + 0.55, p.z)
    .setCcdEnabled(true).setLinearDamping(0.35).setAngularDamping(3));
  // Keep the bag clear of ragdolls while it travels through a crowd.
  r.world.createCollider(RAPIER.ColliderDesc.cuboid(0.21, 0.25, 0.2)
    .setCollisionGroups(npcQueryGroups).setFriction(0.95).setRestitution(0.13), body);
  if (yaw !== undefined) {
    body.setLinvel({ x: Math.sin(yaw) * 9, y: 4, z: Math.cos(yaw) * 9 }, true);
  }
  art.loot = { kind: "loose", body, thrower: yaw === undefined ? "" : id, since: r.seconds };
}

function restore(art: MuseumArtworkState) {
  art.loot = null;
  art.fakePixels = "";
  art.similarity = 100;
  art.by = "";
  art.stolenAt = 0;
  art.detected = false;
}

function takeLoose(r: Round, art: MuseumArtworkState, id: string) {
  if (art.loot?.kind !== "loose") return;
  r.world.removeRigidBody(art.loot.body);
  art.loot = { kind: "held", by: id };
}

export function handleBag(r: Round, m: MuseumState, f: Fighter, index: number, snatch: boolean) {
  const id = f.person.id;
  const actor = m.roles.get(id)!;
  const art = m.artworks[index];
  const bag = art?.loot;
  if (!bag || actor.jailed || actor.heistStage !== "idle" || actor.seatId >= 0 ||
      m.carries.some(c => c.officerId === id || c.thiefId === id)) return;
  const p = f.doll.part("pelvis").translation();
  // A delayed pickup from the network must never take loot out of another player's hands.
  if (snatch !== (bag.kind === "held" && bag.by !== id)) return;
  if (bag.kind === "held" && bag.by === id) {
    if (actor.role === "police") {
      if (inArtworkReach(p, m.spec.artworks[index])) restore(art);
    } else if (m.stations.drops.some(d => nearStation(p, d))) {
      art.loot = { kind: "delivered" };
      actor.swappedCount++;
      if (deliveredCount(m) === m.goal) {
        m.event = { text: m.gateKey.found ? "Đã giao đủ · Đến cổng Nam mở khóa" : "Đã giao đủ · Tìm chìa cổng Nam", time: r.seconds, alert: false };
      }
    }
    return;
  }
  if (heldBag(m, id)) return;
  if (bag.kind === "loose") {
    const at = bag.body.translation();
    if (withinGrab(p, at) && clearPath(r.world, p, at)) takeLoose(r, art, id);
  } else if (bag.kind === "held" && actor.role === "thief" && m.roles.get(bag.by)?.role !== "thief") {
    const cop = carrierPosition(r, m, bag.by);
    if (!cop || !withinGrab(p, cop) || !clearPath(r.world, p, cop)) return;
    art.loot = { kind: "held", by: id };
    f.health.immuneUntil = Math.max(f.health.immuneUntil, r.seconds + 1);
  }
}

export function stepBags(r: Round, m: MuseumState) {
  for (const art of m.artworks) {
    const bag = art.loot;
    if (bag?.kind === "held") {
      const owner = r.fighters.find(f => f.person.id === bag.by);
      if (owner && (owner.out || owner.person.away || m.roles.get(bag.by)?.jailed)) {
        releaseBag(r, m, bag.by, owner.doll.part("pelvis").translation());
      }
    }
    if (bag?.kind !== "loose") continue;
    const p = bag.body.translation();
    if (p.y < -2) {
      r.world.removeRigidBody(bag.body);
      restore(art);
      continue;
    }
    // Only a teammate intercepts a thrown bag automatically. Ground loot requires E.
    if (!bag.thrower || r.seconds - bag.since > 1.7 || bag.body.isSleeping()) continue;
    const velocity = bag.body.linvel();
    if (Math.hypot(velocity.x, velocity.y, velocity.z) < 1) {
      bag.thrower = "";
      continue;
    }
    for (const f of r.fighters) {
      const id = f.person.id;
      const st = m.roles.get(id)!;
      if (id === bag.thrower || f.out || f.person.away || st.role !== "thief" ||
          st.jailed || st.heistStage !== "idle" || st.seatId >= 0 || heldBag(m, id) ||
          m.carries.some(c => c.thiefId === id)) continue;
      const to = f.doll.part("pelvis").translation();
      if (flatDist(p, to) < 1.1 && Math.abs(p.y - to.y - 0.4) < 1.05 && clearPath(r.world, to, p)) {
        takeLoose(r, art, id);
        break;
      }
    }
  }
}

/** Both the local dummy and additional officers follow the same physical recovery route. */
export function recoveryGoal(r: Round, m: MuseumState, id: string, p: Point3): Point3 | undefined {
  const held = heldBag(m, id);
  if (held) {
    const spec = m.spec.artworks[held.id];
    if (inArtworkReach(p, spec)) {
      restore(held);
      return;
    }
    const [x, y, z] = spec.viewAt;
    return { x, y, z };
  }
  let closest: Point3 | undefined;
  let range = 12;
  for (const art of m.artworks) {
    if (art.loot?.kind !== "loose") continue;
    const pos = art.loot.body.translation();
    if (Math.abs(pos.y - p.y) > 1.65) continue;
    const dist = flatDist(p, pos);
    if (withinGrab(p, pos) && clearPath(r.world, p, pos)) {
      takeLoose(r, art, id);
      return;
    }
    if (dist < range) {
      range = dist;
      closest = pos;
    }
  }
  return closest;
}

export function bagViews(m: MuseumState) {
  return m.artworks.flatMap(art => {
    const bag = art.loot;
    if (!bag || bag.kind === "delivered") return [];
    const p = bag.kind === "loose" ? bag.body.translation() : null;
    return [{
      art: art.id,
      carrier: bag.kind === "held" ? bag.by : "",
      at: p ? { x: p.x, y: p.y, z: p.z } : null,
    }];
  });
}
