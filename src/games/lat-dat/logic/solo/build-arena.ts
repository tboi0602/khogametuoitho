import { GRAVITY, RAPIER, worldGroups } from "../physics";
import { qYaw, v3, type Vec } from "../math";
import { armoryFrame, armoryStands } from "./maps/armory";
import type { Arena, Layout } from "./maps/arena";
import type { ArenaId } from "../mode";
import { ruins } from "./maps/sky-ruins";
import { construction } from "./maps/construction";
import { archipelago } from "./maps/archipelago";
import type { Bridge } from "./platforms";

export const layouts: Record<ArenaId, Layout> = {
  "sky-ruins": ruins,
  "floating-construction": construction,
  "sky-archipelago": archipelago,
};

/** Stretch the ground plan only. Heights, pickup reach and avatars stay in metres. */
export function arenaFor(id: ArenaId, players: number): Arena {
  const base = layouts[id];
  const factor = 3 + (players - 2) / 8;
  const expand = ([x, y, z]: Vec): Vec => [x * factor, y, z * factor];
  const starts = base.starts.slice(0, players).map(expand);
  return {
    ...base,
    starts,
    drops: armoryStands(),
    bushes: base.bushes.map(expand),
    pieces: base.pieces
      .map((p) => ({
        ...p,
        at: expand(p.at),
        size: p.kind === "pad" ? p.size : expand(p.size),
        ...(p.kind === "pad" ? { launchSpeed: 8.25 * factor } : {}),
      }))
      .concat(armoryFrame()),
  };
}

export function buildArena(arena: Layout, bridges: Bridge[] = []) {
  const world = new RAPIER.World(v3(0, GRAVITY, 0));
  world.integrationParameters.maxCcdSubsteps = 3;
  const ground = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  for (const piece of arena.pieces) {
    const {
      at,
      size: [w, h, d],
      yaw,
    } = piece;
    if (piece.kind === "bridge") {
      const body = world.createRigidBody(
        RAPIER.RigidBodyDesc.kinematicPositionBased()
          .setTranslation(...at)
          .setRotation(qYaw(yaw)),
      );
      world.createCollider(
        RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
          .setFriction(0.85)
          .setCollisionGroups(worldGroups),
        body,
      );
      bridges.push({ body, piece });
      continue;
    }
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
        .setTranslation(...at)
        .setRotation(qYaw(yaw))
        .setFriction(0.9)
        .setCollisionGroups(worldGroups),
      ground,
    );
  }
  return world;
}
