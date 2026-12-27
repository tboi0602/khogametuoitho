import * as T from "three";
import { expect, it } from "vitest";
import { trainCamera, type FlightInput } from "./train-camera";

const idle: FlightInput = { mx: 0, mz: 0, jump: false, crouch: false, sprint: false };
const look = { yaw: 0, pitch: -0.5 };

it("starts near the last local position and signals a camera reset once per revival", () => {
  const camera = new T.PerspectiveCamera();
  const view = trainCamera(camera);
  expect(view.track({ x: 2, z: 4 })).toBe(false);
  view.fly(look, undefined, 0.1);
  expect(camera.position.toArray()).toEqual([2, 5.7, -4]);
  const turn = { yaw: Math.PI / 2, pitch: 0 };
  view.fly(turn, undefined, 0.1);
  expect(camera.position.toArray()).toEqual([2, 5.7, -4]);
  expect(camera.getWorldDirection(new T.Vector3()).x).toBeCloseTo(1);
  expect(view.track({ x: -2, z: 1 })).toBe(true);
  expect(view.track({ x: -2, z: 2 })).toBe(false);
  view.fly(look, undefined, 0.1);
  expect(camera.position.toArray()).toEqual([-2, 5.7, -6]);
});

it("starts above the roof when facing backwards at the furnace", () => {
  const camera = new T.PerspectiveCamera();
  const view = trainCamera(camera);
  view.track({ x: 0, z: 15 });
  view.fly({ ...look, yaw: Math.PI }, undefined, 0);
  expect(camera.position.y).toBeGreaterThan(7);
  expect(camera.position.z).toBeLessThanOrEqual(14);
});

it("flies level in view-relative directions, with independent altitude and normalized boost", () => {
  const camera = new T.PerspectiveCamera();
  const view = trainCamera(camera);
  view.fly(look, undefined, 0);
  const start = camera.position.clone();
  expect(start.y).toBeGreaterThan(5);
  const move = (keys: Partial<FlightInput>, yaw = 0) => view.fly({ ...look, yaw }, { ...idle, ...keys }, 0.1);
  move({ mz: 1 });
  expect(camera.position.z - start.z).toBeCloseTo(0.8);
  expect(camera.position.y).toBe(start.y);
  move({ mz: -1 });
  move({ mx: 1 });
  expect(camera.position.x).toBeCloseTo(-0.8);
  move({ mx: -1 });
  move({ jump: true });
  expect(camera.position.y - start.y).toBeCloseTo(0.8);
  move({ crouch: true });
  expect(camera.position.distanceTo(start)).toBeCloseTo(0);
  move({ mz: 1, mx: 1, jump: true, sprint: true }, Math.PI / 2);
  expect(camera.position.distanceTo(start)).toBeCloseTo(1.8);
  expect(camera.position.x).toBeGreaterThan(0);
  expect(camera.position.z).toBeGreaterThan(start.z);
});
