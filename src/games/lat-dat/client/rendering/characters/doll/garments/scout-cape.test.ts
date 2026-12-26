import * as T from "three";
import { expect, it } from "vitest";
import { PART_INDEX, PARTS } from "../../../../../logic/ragdoll/anatomy";
import { fabric } from "./fabric";
import { capeMotion, scoutCape } from "./scout-cape";

it("keeps the cape behind the sleeves, gathering only the side of the backswing", () => {
  const f = fabric();
  scoutCape(f);
  const { start, end } = f.sections.cape!;
  const suit = new T.SkinnedMesh(f.finish(), new T.MeshBasicMaterial());
  const bones = PARTS.map(() => new T.Bone());
  suit.bind(new T.Skeleton(bones));
  const update = capeMotion(suit, { start, end });
  const pos = suit.geometry.getAttribute("position");
  const rest = pos.array.slice();
  for (let i = start; i < end; i++) {
    if (Math.abs(pos.getX(i)) > 0.22) expect(pos.getZ(i)).toBeLessThan(-0.15);
  }

  for (const side of ["L", "R"] as const) {
    const arm = bones[PART_INDEX[`upperArm${side}`]];
    arm.rotation.x = 0.85;
    update();
    let tucked = 0;
    for (let i = 0; i < pos.count; i++) {
      const x = rest[i * 3];
      if (i < start || i >= end || (side === "L" ? x <= 0 : x >= 0)) {
        expect(pos.getX(i)).toBe(x);
      } else {
        tucked = Math.max(tucked, Math.abs(pos.getX(i)));
      }
    }
    expect(tucked).toBeLessThan(0.22);
    for (const pitch of [0, -Math.PI / 2, -2.95]) {
      arm.rotation.x = pitch;
      update();
      expect(pos.array).toEqual(rest);
    }
    arm.rotation.x = 0;
  }
  suit.geometry.dispose();
  suit.material.dispose();
  suit.skeleton.dispose();
});
