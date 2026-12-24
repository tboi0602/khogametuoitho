import RAPIER from "@dimforge/rapier3d-compat";

export { RAPIER };
export type World = RAPIER.World;
export type RigidBody = RAPIER.RigidBody;
export type Collider = RAPIER.Collider;

let ready: Promise<void> | undefined;
/** Loads the embedded WASM once; must resolve before `latDatRules.create`. Guests never need it. */
export function initPhysics() {
  return (ready ??= RAPIER.init());
}

export const GRAVITY = -9.81;
export const MAX_PLAYERS = 8;
const WORLD_BIT = 1 << 12;
const PROP_BIT = 1 << 13;
const groups = (membership: number, filter: number) => ((membership & 0xffff) << 16) | (filter & 0xffff);

/** Queries skip the owner, but the solver handles self-contact except at connected joints. */
export const playerBit = (seat: number) => 1 << (seat % MAX_PLAYERS);
export const bodyGroups = (seat: number) => groups(playerBit(seat), 0xffff);
export const playerGroups = (seat: number) => groups(playerBit(seat), 0xffff & ~playerBit(seat));
export const worldGroups = groups(WORLD_BIT, 0xffff);
export const propGroups = groups(PROP_BIT, 0xffff);
/** Queries that should only see level geometry and props (ground checks). */
export const solidQueryGroups = groups(0xffff, WORLD_BIT | PROP_BIT);
