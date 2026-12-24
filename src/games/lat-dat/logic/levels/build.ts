import { buildWing } from "./flight";
import { installMachines } from "./machines";
import { RAPIER, propGroups, worldGroups, type RigidBody, type World } from "../physics";
import { qPitch, qMul, qYaw, v3 } from "../math";
import { buildSceneryColliders } from "./scenery-colliders";
import type { Level } from "./cloud-isle";

export type Prop = { id: string; body: RigidBody; loose?: number };
export type LevelBodies = {
  ground: RigidBody;
  decks: Map<string, RigidBody>;
  /** Snapshot order: level props, then swing, door and moving decks. */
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
        .setRotation(qMul(qYaw(block.yaw ?? 0), qPitch(block.pitch ?? 0)))
        .setFriction(0.9)
        .setCollisionGroups(worldGroups),
      ground,
    );
  }
  if(level.route) {
    for(const [x,y,z,h,r] of [[-17,17,150,15,3],[0,78,534,36,3.4]]){
      world.createCollider(RAPIER.ColliderDesc.cylinder(h/2,r).setTranslation(x,y,z).setCollisionGroups(worldGroups),ground);
    }
  }
  buildSceneryColliders(world, ground, level);
  // The plate is a thin raised pad so it can be seen and stood on.
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(level.plate.size[0] / 2, level.plate.size[1] / 2, level.plate.size[2] / 2)
      .setTranslation(...level.plate.at)
      .setCollisionGroups(worldGroups),
    ground,
  );

  const props = level.props.map((spec) => {
    if (spec.wing) return { id:spec.id, body:buildWing(world,spec) };
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setCcdEnabled(true).setTranslation(...spec.at).setAngularDamping(0.4).setUserData({ prop: spec.id } as never));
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
    RAPIER.RigidBodyDesc.dynamic().setCcdEnabled(true).setTranslation(...pivot).setAngularDamping(0.05).setUserData({ prop: "swing" } as never),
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
  const decks = new Map<string, RigidBody>();
  const beams: Prop[] = [];
  for (const d of level.decks) {
    const lever = d.kind === "lever";
    const moving = lever || d.kind === "balance";
    const desc = moving ? RAPIER.RigidBodyDesc.dynamic().setCcdEnabled(true) : RAPIER.RigidBodyDesc.fixed();
    const body = world.createRigidBody(desc.setTranslation(...d.at).setRotation(qPitch(d.pitch ?? 0)));
    decks.set(d.id, body);
    const [x,y,z] = d.size;
    const collider = RAPIER.ColliderDesc.cuboid(x/2,y/2,z/2).setMass(lever ? 3 : 65).setCollisionGroups(worldGroups);
    if (d.kind === "ice") collider.setFriction(0.035).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min);
    world.createCollider(collider,body);
    const mount = lever ? world.createRigidBody(RAPIER.RigidBodyDesc.fixed()) : ground;
    if (lever) {
      world.createCollider(RAPIER.ColliderDesc.ball(0.2).setTranslation(0, y / 2 - 0.1, 0)
        .setMass(0.1).setCollisionGroups(worldGroups), body);
      world.createCollider(RAPIER.ColliderDesc.cylinder(0.12, 0.4).setTranslation(d.at[0], d.at[1] - y / 2, d.at[2])
        .setCollisionGroups(worldGroups), mount);
    }
    if (moving) {
      const offset = lever ? y / 2 : 0;
      const pivot = v3(d.at[0], d.at[1] - offset, d.at[2]);
      const joint = world.createImpulseJoint(
        RAPIER.JointData.revolute(pivot, v3(0, -offset, 0), v3(1, 0, 0)), mount, body, true,
      ) as import("@dimforge/rapier3d-compat").RevoluteImpulseJoint;
      if (lever) joint.setContactsEnabled(false);
      const limit = lever ? 0.88 : 0.29;
      joint.setLimits(-limit, limit);
      if (lever) joint.configureMotorPosition(0, 48, 10);
      beams.push({id:d.id,body});
    }
  }
  if(level.route) beams.push(...installMachines(world,level.route.machines));
  return { ground, decks, props: [...props, { id: "swing", body: swing }, { id: "door", body: door }, ...beams], door, swing };
}
