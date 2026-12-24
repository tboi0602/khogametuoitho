import { RAPIER, worldGroups, type RigidBody, type World } from "../physics";
import { qMul, qRoll, qYaw } from "../math";
import type { Level } from "./cloud-isle";
import { decorLayout, foliageLayout } from "./scenery";

/** Local dimensions in metres, matching the base origins of the Blender kit. */
export function buildSceneryColliders(world: World, ground: RigidBody, level: Level) {
  const shape = RAPIER.ColliderDesc;
  const attach = (desc: InstanceType<typeof shape>) =>
    world.createCollider(desc.setCollisionGroups(worldGroups).setFriction(0.65), ground);

  for (const { at: [x, y, z], yaw } of level.signs) {
    const rotation = qYaw(yaw + Math.PI);
    const piece = (dx: number, dy: number, dz: number, w: number, h: number, depth: number, roll = 0) => {
      const c = Math.cos(yaw + Math.PI), s = Math.sin(yaw + Math.PI);
      attach(shape.cuboid(w / 2, h / 2, depth / 2)
        .setTranslation(x + dx * c + dz * s, y + dy, z - dx * s + dz * c)
        .setRotation(qMul(rotation, qRoll(roll))));
    };
    piece(0, 1.65, 0, 2.26, 1.26, 0.15);
    for (const side of [-1, 1]) {
      piece(side * 0.75, 1.24, -0.12, 0.14, 2.48, 0.14);
      piece(side * 0.62, 2.61, 0, 1.35, 0.06, 0.4, -side * 0.32);
    }
  }

  for (const { spawn: [x, y, z] } of level.checkpoints.slice(1)) {
    attach(shape.cylinder(1.25, 0.05).setTranslation(x + 2.2, y + 1.25, z - 0.5));
    attach(shape.ball(0.09).setTranslation(x + 2.2, y + 2.52, z - 0.5));
  }
  // Leave the goal opening free, but collide with its circular rim.
  const { min, max } = level.goal;
  const radius = (max[0] - min[0]) / 2 + 0.35;
  const sections = 20;
  for (let i = 0; i < sections; i++) {
    const angle = i * 2 * Math.PI / sections;
    attach(shape.capsule(radius * Math.sin(Math.PI / sections), 0.29)
      .setRotation(qRoll(angle))
      .setTranslation((min[0] + max[0]) / 2 + radius * Math.cos(angle),
        min[1] + 1.9 + radius * Math.sin(angle), (min[2] + max[2]) / 2));
  }
  for (const station of level.stations) {
    for (const p of [station.near, station.far]) attach(shape.cuboid(0.8, 0.05, 0.8).setTranslation(...p));
  }

  const objects = { ...decorLayout(level), ...foliageLayout(level) };
  for (const [name, spots] of Object.entries(objects)) {
    if (name === "tuft") continue; // Soft blades of grass, never a foothold.
    for (const { x, y, z, yaw, scale: k } of spots) {
      const place = (desc: InstanceType<typeof shape>, height: number) =>
        attach(desc.setTranslation(x, y + height * k, z).setRotation(qYaw(yaw)));
      const box = (w: number, h: number, d: number) => place(shape.cuboid(w * k / 2, h * k / 2, d * k / 2), h / 2);
      const trunk = (h: number, r: number) => place(shape.cylinder(h * k / 2, r * k), h / 2);
      switch (name) {
        case "watchtower":
          box(2, 4.6, 2);
          place(shape.cuboid(1.1 * k, 0.12 * k, 1.1 * k), 4.72);
          break;
        case "ruin_wall": box(3, 1.04, 0.6); place(shape.cuboid(0.73 * k, 0.32 * k, 0.3 * k), 1.36); break;
        case "standing_stone": box(0.68, 2.04, 0.48); break;
        case "barrel": trunk(0.82, 0.31); break;
        case "sack": place(shape.capsule(0.09 * k, 0.23 * k), 0.32); break;
        case "pebble": place(shape.ball(0.11 * k), 0.03); break;
        case "boulder_0":
        case "boulder_1": place(shape.ball(0.42 * k), 0.28); break;
        case "bush_0": place(shape.ball(0.51 * k), 0.16); break;
        case "tree_0": trunk(1.9, 0.15); place(shape.ball(k), 2.34); break;
        case "tree_1": trunk(1.4, 0.13); place(shape.capsule(0.88 * k, 0.53 * k), 2.44); break;
        case "pine_0": trunk(1, 0.12); place(shape.cone(1.275 * k, 0.95 * k), 1.975); break;
      }
    }
  }
}
