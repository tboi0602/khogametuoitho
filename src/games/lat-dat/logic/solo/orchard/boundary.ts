import { RAPIER, playerBit, type World } from "../../physics";
import { FRONT } from "../maps/orchard-fence";
import type { Participant } from "../round";
import type { Orchard } from "./harvest";

/** Extra contact planes only for the neighbors. Rebuild the seat mask on every draw.
 * Thieves, camera queries and hand grips only see the actual fence. */
export function guardBoundary(world: World, g: Orchard, people: Participant[]) {
  const seats = g.guards.reduce((bits, k) => bits | playerBit(people.find((p) => p.id === k.id)!.seat), 0);
  const groups = (1 << 30) | seats;
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setUserData({ boundary: true }));
  const edge = g.garden.edge;
  const span = FRONT + edge;
  for (const side of [-1, 1]) {
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(edge + 1, 12, 0.12)
        .setTranslation(0, 8, side > 0 ? FRONT : -edge)
        .setFriction(0)
        .setCollisionGroups(groups),
      body,
    );
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.12, 12, span / 2 + 1)
        .setTranslation(edge * side, 8, (FRONT - edge) / 2)
        .setFriction(0)
        .setCollisionGroups(groups),
      body,
    );
  }
}
