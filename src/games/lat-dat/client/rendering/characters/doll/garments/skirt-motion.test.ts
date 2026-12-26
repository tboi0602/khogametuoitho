import * as T from "three";
import { expect, it } from "vitest";
import { PART_INDEX, PARTS } from "../../../../../logic/ragdoll/anatomy";
import { adventureLegs } from "./adventure-legs";
import { fabric } from "./fabric";
import { skirtMotion } from "./skirt-motion";

it.each(["fringe", "chart"] as const)("moves the %s hem with the lifted knee and keeps the waistband pinned", design => {
  const f = fabric();
  adventureLegs(f, design, new T.Color("gold"), new T.Color("tan"));
  const section = f.sections.skirt!;
  const suit = new T.SkinnedMesh(f.finish(), new T.MeshBasicMaterial());
  const bones = PARTS.map(() => new T.Bone());
  suit.bind(new T.Skeleton(bones));
  const update = skirtMotion(suit, section);
  const pos = suit.geometry.getAttribute("position");
  const rest = pos.array.slice();
  for (const side of ["L", "R"] as const) {
    const thigh = bones[PART_INDEX[`thigh${side}`]];
    thigh.rotation.x = -Math.PI / 2;
    update();
    let advance = 0;
    for (let i = section.start; i < section.end; i++) {
      const [x, y, z] = rest.subarray(i * 3, i * 3 + 3);
      if (y >= 0.98 || (side === "L" ? x <= 0 : x >= 0)) {
        expect([pos.getX(i), pos.getY(i), pos.getZ(i)]).toEqual([x, y, z]);
      } else advance = Math.max(advance, pos.getZ(i) - z);
    }
    expect(advance).toBeGreaterThan(0.15);
    thigh.rotation.x = 0;
    update();
    expect(pos.array).toEqual(rest);
  }
  suit.geometry.dispose();
  suit.material.dispose();
  suit.skeleton.dispose();
});
