import { RAPIER, propGroups, worldGroups, type RigidBody, type World } from "../physics";
import { v3 } from "../math";
import type { Level } from "./cloud-isle";

export type Prop = { id: string; body: RigidBody };
export type LevelBodies = {
  ground: RigidBody;
  /** Snapshot order: level props, then the swing, then the door. */
  props: Prop[];
  door: RigidBody;
  swing: RigidBody;
};

/** Instantiates the static geometry, props and mechanisms of a level in a fresh world. */
export function buildLevel(world: World, level: Level): LevelBodies {
  const ground = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  for (const block of level.blocks) {
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(block.size[0] / 2, block.size[1] / 2, block.size[2] / 2)
        .setTranslation(...block.at)
        .setFriction(0.9)
        .setCollisionGroups(worldGroups),
      ground,
    );
  }
  // The plate is a thin raised pad so it can be seen and stood on.
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(level.plate.size[0] / 2, level.plate.size[1] / 2, level.plate.size[2] / 2)
      .setTranslation(...level.plate.at)
      .setCollisionGroups(worldGroups),
    ground,
  );

  const props = level.props.map((spec) => {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(...spec.at).setAngularDamping(0.4).setUserData({ prop: spec.id } as never));
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(spec.size[0] / 2, spec.size[1] / 2, spec.size[2] / 2)
        .setMass(spec.mass)
        .setFriction(0.7)
        .setCollisionGroups(propGroups),
      body,
    );
    return { id: spec.id, body };
  });

  const { pivot, length, bar, mass } = level.swing;
  const swing = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic().setTranslation(...pivot).setAngularDamping(0.05).setUserData({ prop: "swing" } as never),
  );
  const pole = length - 0.15;
  world.createCollider(
    RAPIER.ColliderDesc.capsule(pole / 2 - 0.07, 0.07).setTranslation(0, -0.15 - pole / 2, 0).setMass(mass * 0.4).setCollisionGroups(propGroups),
    swing,
  );
  world.createCollider(
    RAPIER.ColliderDesc.capsule(bar / 2, 0.06)
      .setTranslation(0, -length, 0)
      .setRotation({ x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 })
      .setMass(mass * 0.6)
      .setFriction(1.2)
      .setCollisionGroups(propGroups),
    swing,
  );
  world.createImpulseJoint(RAPIER.JointData.revolute(v3(...pivot), v3(), v3(1, 0, 0)), ground, swing, true);

  const door = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(...level.door.at));
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(level.door.size[0] / 2, level.door.size[1] / 2, level.door.size[2] / 2).setCollisionGroups(worldGroups),
    door,
  );
  return { ground, props: [...props, { id: "swing", body: swing }, { id: "door", body: door }], door, swing };
}
