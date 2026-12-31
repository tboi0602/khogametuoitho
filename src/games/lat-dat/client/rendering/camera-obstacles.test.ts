import * as T from "three";
import { expect, it } from "vitest";
import { cameraObstacles } from "./camera-obstacles";
import { cameraRig } from "./camera-rig";
import { obstacleIndex } from "./obstacle-index";

it.each([true, false])("matches original camera hits on transformed geometry (indexed %s)", (indexed) => {
  const source = new T.PlaneGeometry(42, 22, 32, 12);
  const mesh = new T.Mesh(indexed ? source : source.toNonIndexed(), new T.MeshBasicMaterial({ side: T.DoubleSide }));
  const root = new T.Group();
  root.position.set(-1, 2, -3);
  root.rotation.y = 0.23;
  root.add(mesh);
  const parts = cameraObstacles([root]);
  const index = obstacleIndex(parts);
  expect(parts.length).toBeGreaterThan(1);
  const ray = new T.Raycaster();
  ray.far = 6.25;
  for (let x = -22; x <= 22; x += 0.37) {
    ray.set(new T.Vector3(x, 0, 0), new T.Vector3(0, 0, -1));
    const expected = ray.intersectObject(root, true)[0]?.distance;
    const candidates: T.Object3D[] = [];
    index.collect(new T.Box3(new T.Vector3(x, 0, -ray.far), new T.Vector3(x, 0, 0)), candidates);
    expect(ray.intersectObjects(candidates, false)[0]?.distance).toEqual(expected);
    expect(index.blocked(ray)).toBe(expected !== undefined);
  }
});

it("detects an obstacle on a corner ray and follows moving obstacles", () => {
  const camera = new T.PerspectiveCamera();
  const crate = new T.Mesh(new T.BoxGeometry(0.06, 0.06, 0.2));
  const rig = cameraRig(camera, obstacleIndex([]), crate);
  crate.position.set(0.13, 0.64, -2);
  crate.updateMatrixWorld();
  rig.update({ x: 0, y: 0, z: 0 }, 0, 0, 1);
  expect(camera.position.z).toBeCloseTo(-1.68);
  crate.position.x = 3;
  crate.updateMatrixWorld();
  rig.update({ x: 0, y: 0, z: 0 }, 0, 0, 2);
  expect(camera.position.z).toBeCloseTo(-6.25);
});

it("keeps the standing player below a third of the screen and clear of the reticle", () => {
  const camera = new T.PerspectiveCamera(60, 16 / 9, 0.1, 600);
  const rig = cameraRig(camera, obstacleIndex([]), new T.Group());
  rig.update({ x: -0.79, y: 1.14 + 0.48, z: 0 }, 0, -0.15, 1 / 60);
  camera.updateMatrixWorld();
  const head = new T.Vector3(0, 2.32, 0).project(camera);
  const feet = new T.Vector3(0, 0, 0).project(camera);
  const fraction = (head.y - feet.y) / 2;
  expect(fraction).toBeGreaterThan(0.28);
  expect(fraction).toBeLessThan(0.33);
  expect(feet.y).toBeGreaterThan(-0.65);
  expect(new T.Vector3(-0.38, 1.78, 0).project(camera).x).toBeLessThan(-0.03);
});
