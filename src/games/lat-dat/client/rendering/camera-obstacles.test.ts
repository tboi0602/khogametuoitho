import * as T from "three";
import { expect, it } from "vitest";
import { cameraObstacles } from "./camera-obstacles";
import { cameraRig } from "./camera-rig";

it.each([true, false])("matches original camera hits on transformed geometry (indexed %s)", indexed => {
  const source = new T.PlaneGeometry(42, 22, 32, 12);
  const mesh = new T.Mesh(indexed ? source : source.toNonIndexed(), new T.MeshBasicMaterial({ side: T.DoubleSide }));
  const root = new T.Group();
  root.position.set(-1, 2, -3);
  root.rotation.y = 0.23;
  root.add(mesh);
  const parts = cameraObstacles([root]);
  expect(parts.length).toBeGreaterThan(1);
  const ray = new T.Raycaster();
  ray.far = 4.6;
  for (let x = -22; x <= 22; x += 0.37) {
    ray.set(new T.Vector3(x, 0, 0), new T.Vector3(0, 0, -1));
    expect(ray.intersectObjects(parts, false)[0]?.distance).toEqual(ray.intersectObject(root, true)[0]?.distance);
  }
});

it("detects an obstacle on a corner ray and follows moving obstacles", () => {
  const camera = new T.PerspectiveCamera();
  const crate = new T.Mesh(new T.BoxGeometry(0.06, 0.06, 0.2));
  const rig = cameraRig(camera, [], crate);
  crate.position.set(0.13, 0.64, -2);
  crate.updateMatrixWorld();
  rig.update({ x: 0, y: 0, z: 0 }, 0, 0, 1);
  expect(camera.position.z).toBeCloseTo(-1.7);
  crate.position.x = 3;
  crate.updateMatrixWorld();
  rig.update({ x: 0, y: 0, z: 0 }, 0, 0, 2);
  expect(camera.position.z).toBeCloseTo(-4.6);
});
