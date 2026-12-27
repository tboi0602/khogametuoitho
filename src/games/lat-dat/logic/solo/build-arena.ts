import { GRAVITY, RAPIER, worldGroups } from "../physics";
import { qMul, qPitch, qYaw, v3, type Vec } from "../math";
import { buildAscent } from "./maps/ascent";
import { cragVertices } from "./maps/crag";
import { rockVertices, roofVertices } from "./maps/roof";
import { mapProps, propColliders } from "./maps/props";
import { starterStands } from "./maps/armory";
import type { Arena, Layout } from "./maps/arena";
import type { ArenaId, MuseumSize } from "../mode";
import { ruins } from "./maps/sky-ruins";
import { construction } from "./maps/construction";
import { archipelago } from "./maps/archipelago";
import { train } from "./maps/train";
import { orchard, orchardArena } from "./maps/orchard";
import { museum, museumArenaLayout } from "./maps/museum";
import type { Bridge } from "./platforms";

export const layouts: Record<ArenaId, Layout> = {
  "sky-ruins": ruins,
  "floating-construction": construction,
  "sky-archipelago": archipelago,
  "coal-express": train,
  "mango-orchard": orchard,
  "museum-heist": museum,
};

/** Stretch the ground plan only. Heights, pickup reach and avatars stay in metres. */
export function arenaFor(
  id: ArenaId,
  players: number,
  settings?: import("./orchard/settings").GardenSettings,
  museumSize?: MuseumSize,
): Arena {
  if (id === "coal-express") return { ...train, starts: train.starts.slice(0, players) };
  if (id === "mango-orchard") return orchardArena(settings, players);
  if (id === "museum-heist") return museumArenaLayout(museumSize ?? "medium", players);
  const base = layouts[id];
  const factor = 3 + (players - 2) / 8;
  const expand = ([x, y, z]: Vec): Vec => [x * factor, y, z * factor];
  const starts = base.starts.map(expand);
  const ascents = base.ascents.map((a) => ({ ...a, entry: expand(a.entry) }));
  const overlooks = base.overlooks.map(expand);
  const trails = ascents.map((a) => buildAscent(a, id));
  return {
    ...base,
    starts: starts.slice(0, players),
    ascents,
    overlooks,
    props: mapProps(id, factor),
    drops: starterStands(starts).concat(
      overlooks.map((at) => ({ at, tier: "advanced", locked: false })),
      trails.flatMap((t) => t.drops),
    ),
    bushes: base.bushes.map(expand),
    pieces: base.pieces
      .map((p) => ({
        ...p,
        at: expand(p.at),
        size: p.kind === "pad" ? p.size : expand(p.size),
        ...(p.kind === "pad" ? { launchSpeed: 8.25 * factor } : {}),
      }))
      .concat(trails.flatMap((t) => t.pieces)),
  };
}

export function buildArena(arena: Layout | Arena, bridges: Bridge[] = []) {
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
    const shape =
      piece.kind === "crag"
        ? RAPIER.ColliderDesc.convexHull(new Float32Array(cragVertices(piece.size).flat()))!
        : piece.kind === "roof"
          ? RAPIER.ColliderDesc.convexHull(new Float32Array(roofVertices(piece.size).flat()))!
          : piece.kind === "rock"
            ? RAPIER.ColliderDesc.convexHull(new Float32Array(rockVertices(piece.size).flat()))!
            : RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2);
    world.createCollider(
      shape
        .setTranslation(...at)
        .setRotation(piece.pitch ? qMul(qYaw(yaw), qPitch(piece.pitch)) : qYaw(yaw))
        .setFriction(0.9)
        .setCollisionGroups(worldGroups),
      ground,
    );
  }
  if ("props" in arena && arena.props.length) {
    for (const box of propColliders(arena.props)) {
      const [w, h, d] = box.size;
      world.createCollider(
        RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
          .setTranslation(...box.at)
          .setRotation(qYaw(box.yaw))
          .setFriction(0.85)
          .setCollisionGroups(worldGroups),
        ground,
      );
    }
  }
  return world;
}
