import * as T from "three";
import { CAR_LENGTH, CAR_SPACING, GAP, HEAP, heapPoint, STORE_Z } from "../../../../logic/solo/maps/train";
import type { Arena } from "../../../../logic/solo/maps/arena";
import type { Shapes } from "../../solid-shapes";

const iron = "#29394a", wood = "#984730", trim = "#ffc061";

// Bake all the packed chunks into the train mesh. Only loose lumps are
// simulated and sent over the network.
function coalHeap(s: Shapes) {
  const { top, height, sides, xRadius, zRadius, z } = HEAP;
  const core = new T.CylinderGeometry(top, 1, height, sides).scale(xRadius, 1, zRadius);
  s.add(core, "#151d2e", 0, height / 2, z);
  const coal = ["#263449", "#1d2535", "#394961", "#2f384f", "#202c3e", "#4b5871"];
  for (let i = 0; i < 306; i++) {
    const a = i * 2.399963;
    const [x, y, depth] = heapPoint(a, Math.sqrt(i / 305));
    const radius = 0.25 + 0.12 * (Math.sin(i * 15.3) * 0.5 + 0.5);
    const lump = new T.IcosahedronGeometry(radius).scale(1.06, 0.78, 1.08)
      .rotateX(0.44 * Math.cos(a)).rotateZ(i * 1.47);
    s.add(lump, coal[i % coal.length], x, y + 0.028, depth, a);
  }
}

/** Open coal wagon with a clear landing strip in front of the mound. */
export function tender(s: Shapes, arena: Arena) {
  for (const side of [-1, 1]) {
    const gapZ = side * CAR_SPACING / 2;
    // The hitch hangs well below the deck. There is nothing to walk on.
    s.box(iron, 0.25, 0.21, GAP + 0.12, 0, -1.26, gapZ);
    for (const end of [-1, 1]) {
      const z = gapZ + end * (GAP / 2 + 0.12);
      for (let i = 0; i < 20; i++) {
        s.box(i % 2 ? "#f8b22f" : iron, 0.46, 0.022, 0.18, (i - 9.5) * 0.464, 0.011, z);
      }
    }
    for (let i = 0; i < 5; i++) {
      const y = 0.17 + i * 0.345;
      s.box(i % 2 ? wood : "#b65734", 0.22, 0.328, CAR_LENGTH - 0.2, side * 4.84, y, STORE_Z);
      if (side > 0) s.box(wood, 9.48, 0.328, 0.235, 0, y, STORE_Z - 5.18);
    }
    s.box(iron, 0.31, 0.112, 10.6, side * 4.84, 1.72, STORE_Z);
    for (const offset of [-5.1, -2.55, 0, 2.55, 5.1]) {
      s.box(iron, 0.344, 1.87, 0.206, side * 4.84, 0.88, STORE_Z + offset);
      s.box(trim, 0.36, 0.11, 0.22, side * 4.84, 1.66, STORE_Z + offset);
    }
  }
  s.box(iron, 9.8, 0.11, 0.322, 0, 1.72, STORE_Z - 5.18);
  coalHeap(s);
  for (const piece of arena.pieces) {
    if (piece.kind !== "cargo") continue;
    const [x,y,z] = piece.at;
    s.box(wood, ...piece.size, x, y, z);
    for (const dz of [-0.86, 0.86]) s.box("#e8ae61", 1.135, 1.018, 0.143, x, y, z + dz);
  }
}
