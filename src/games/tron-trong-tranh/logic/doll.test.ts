import { expect, it } from "vitest";
import { distance, localBones, poses, surface } from "./doll";

it("keeps the arms clear of the head so raised hands don't fuse into it", () => {
  poses.forEach((_, pose) => {
    if (poses[pose] === "Nằm chống đầu") return; // hand intentionally props the head
    const rig = localBones(pose),
      head = rig[0];
    for (const b of rig.filter((b) => b.index === 2 || b.index === 4))
      for (let t = 0; t <= 1; t += 0.05)
        expect(
          distance(head, b.x + t * b.dx, b.y + t * b.dy, b.z + t * b.dz) - b.r,
          poses[pose],
        ).toBeGreaterThan(0.022);
  });
});

it("leaves a visible gap between a raised arm and the head", () => {
  const rig = localBones(poses.indexOf("Cột thẳng ép tay")),
    head = rig[0];
  // A point midway between the side of the head and the arm is outside the body.
  const x = head.x + head.r + 0.015;
  expect(surface(rig, x, head.y, head.z, 1)).toBeGreaterThan(0);
});
