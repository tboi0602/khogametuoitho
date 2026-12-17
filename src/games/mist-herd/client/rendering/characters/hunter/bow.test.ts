import { it, expect } from "vitest";
import { Vector3, Mesh, PerspectiveCamera } from "three";
import { firstPerson } from "./bow";
import { arrowLength } from "./archery";

it.each([16 / 9, 4 / 3, 9 / 16])(
  "keeps the reticle clear during a moving draw at aspect %f",
  (aspect) => {
    const rig = firstPerson();
    const arrow = rig.group.getObjectByName("held-arrow")!;
    const camera = new PerspectiveCamera(65, aspect, 0.04, 4);
    const vertex = new Vector3();
    let clearance = Infinity;
    for (let i = 1; i <= 45; i++) {
      rig.animate(i / 60, true, true, {
        standing: 1,
        gait: 1,
        phase: i / 4,
        aspect,
        recoil: 0,
      });
      rig.group.updateMatrixWorld(true);
      const tail = arrow.localToWorld(new Vector3()).project(camera);
      const tip = arrow
        .localToWorld(new Vector3(0, arrowLength, 0))
        .project(camera);
      const rest = rig.group.getObjectByName("arrow-rest")!;
      const attachment = arrow.worldToLocal(
        rest.getWorldPosition(new Vector3()),
      );
      expect(Math.hypot(attachment.x, attachment.z)).toBeLessThan(0.00001);
      expect(attachment.y).toBeGreaterThan(0);
      expect(attachment.y).toBeLessThan(arrowLength);
      if (i > 36)
        expect(Math.abs(tail.x * tip.y - tail.y * tip.x)).toBeLessThan(0.002);
      expect(Math.hypot(tip.x, tip.y)).toBeLessThan(Math.hypot(tail.x, tail.y));
      rig.group.traverse((part) => {
        if (!(part instanceof Mesh)) return;
        const points = part.geometry.getAttribute("position");
        for (let j = 0; j < points.count; j++) {
          vertex
            .fromBufferAttribute(points, j)
            .applyMatrix4(part.matrixWorld)
            .project(camera);
          clearance = Math.min(
            clearance,
            Math.hypot(vertex.x * aspect, vertex.y),
          );
        }
      });
    }
    expect(clearance).toBeGreaterThan(0.065);
  },
);
