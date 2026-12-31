import * as T from "three";
import { leafPose, leaves, type Panel } from "../../../../logic/solo/maps/school/panels";
import { doorLeaf } from "./door-leaves";
import type { CampusMesh } from "./campus-mesh";

// Cache the parts once, then only touch the instance matrices for moving leaves.
export function panelMeshes(scene: T.Scene, m: CampusMesh, panels: Panel[]) {
  const shape = new T.BoxGeometry();
  const frame = new T.MeshStandardMaterial({ roughness: 0.72, metalness: 0.08 });
  const glass = new T.MeshStandardMaterial({
    color: "#9fd0da",
    roughness: 0.14,
    metalness: 0.15,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  const timber = m.weathered("timber");
  const batches = [frame, glass, timber];
  const colors: T.Color[][] = batches.map(() => []);
  const entries = panels.map((s) => {
    const basis = new T.Matrix4().makeRotationY((s.turn * Math.PI) / 2).setPosition(s.x, s.y - s.height / 2, s.z);
    const parts = leaves(s).map((side) => {
      const boxes: { batch: number; index: number; matrix: T.Matrix4 }[] = [];
      doorLeaf(
        (paint, x, y, z, w, h, d, roll = 0) => {
          const batch = paint === "glass" ? 1 : paint === "timber" ? 2 : 0;
          const index = colors[batch].push(new T.Color(batch === 0 ? paint : "#ffffff")) - 1;
          boxes.push({
            batch,
            index,
            matrix: new T.Matrix4()
              .makeRotationZ(roll)
              .scale(new T.Vector3(w, h, d))
              .setPosition(x, y, z),
          });
        },
        s,
        s.width / leaves(s).length,
        side,
      );
      return { side, boxes };
    });
    return { s, basis, parts, last: -1 };
  });
  const meshes = batches.map((material, i) => {
    const mesh = new T.InstancedMesh(shape, material, colors[i].length);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    colors[i].forEach((color, index) => mesh.setColorAt(index, color));
    scene.add(mesh);
    return mesh;
  });
  const leaf = new T.Matrix4(),
    world = new T.Matrix4();
  function sync() {
    let moved = false;
    for (const entry of entries) {
      const { s, basis, parts } = entry;
      if (entry.last === s.fraction) continue;
      entry.last = s.fraction;
      for (const { side, boxes } of parts) {
        const pose = leafPose(s, side);
        leaf.makeRotationY(pose.angle).setPosition(pose.x, 0, pose.z).premultiply(basis);
        for (const box of boxes) meshes[box.batch].setMatrixAt(box.index, world.multiplyMatrices(leaf, box.matrix));
      }
      moved = true;
    }
    if (moved) for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
  }
  sync();
  return {
    sync,
    dispose() {
      for (const mesh of meshes) mesh.dispose();
      shape.dispose();
      frame.dispose();
      glass.dispose();
    },
  };
}
