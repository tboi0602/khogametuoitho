import RAPIER from "@dimforge/rapier3d-compat";

export { RAPIER };
export type World = RAPIER.World;
export type RigidBody = RAPIER.RigidBody;
export type Collider = RAPIER.Collider;

let ready: Promise<void> | undefined;
/** Loads the embedded WASM once; must resolve before `soloRules.create`. Guests never need it. */
export function initPhysics() {
  return (ready ??= RAPIER.init());
}

export const GRAVITY = -9.81;
export const MAX_PLAYERS = 10;
const NPC_BIT = 1 << 11;
const WORLD_BIT = 1 << 12;
const PROP_BIT = 1 << 13;
const groups = (membership: number, filter: number) => ((membership & 0xffff) << 16) | (filter & 0xffff);

/** Queries skip the owner, but the solver handles self-contact except at connected joints. */
export const playerBit = (seat: number) => 1 << (seat % MAX_PLAYERS);
export const bodyGroups = (seat: number) => groups(playerBit(seat), 0xffff);
/** Seated transition filter: skips furniture props (chairs/tables) while keeping solid walls, floors & players. */
export const seatedBodyGroups = (seat: number) => groups(playerBit(seat), 0xffff & ~PROP_BIT);
/** Visitor NPC ragdolls collide with the world, props, and players — skipping NPC-vs-NPC crowd stalls. */
export const npcBodyGroups = groups(NPC_BIT, WORLD_BIT | PROP_BIT | ((1 << MAX_PLAYERS) - 1));
/** Solid kinematic Visitor NPC capsules block all players from walking through them while never jamming walls/NPCs. */
export const npcSolidGroups = groups(NPC_BIT, (1 << MAX_PLAYERS) - 1);
/** Ground probes for visitor NPC ragdolls ignore all NPC bodies so they never self-hit. */
export const npcQueryGroups = groups(NPC_BIT, WORLD_BIT | PROP_BIT);
export const playerGroups = (seat: number) => groups(playerBit(seat), 0xffff & ~playerBit(seat));
export const worldGroups = groups(WORLD_BIT, 0xffff);
export const propGroups = groups(PROP_BIT, 0xffff);
/** Queries that should only see level geometry and props (ground checks). */
export const solidQueryGroups = groups(0xffff, WORLD_BIT | PROP_BIT);
