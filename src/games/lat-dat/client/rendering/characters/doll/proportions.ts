// Visual head size shared by the body and everything worn on the head (hair, face, hats).
// The physics head ball stays smaller (`anatomy.ts`); the drawn head is bigger for a toy-like silhouette.
// Matches the head rows of TRUNK in scripts/lat-dat/blender/doll.py.

/** Head radius in metres. */
export const HEAD_R = 0.28;
/** The head is taller than wide. */
export const HEAD_STRETCH = 1.09;
/** Head ball centre in the head bone's local frame (bone sits at the physics head, facing +Z). */
export const HEAD_CENTER: readonly [number, number, number] = [0, 0.05, 0];
