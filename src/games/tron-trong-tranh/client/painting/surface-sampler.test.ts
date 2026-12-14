import { expect, it } from "vitest";
import { Group, PerspectiveCamera, Scene, type WebGLRenderer } from "three";
import { dollScale, poseCenter } from "../../logic/doll";
import { surfaceSampler } from "./surface-sampler";

it("projects the actual paint radius at the hovered surface in CSS pixels", () => {
  const canvas = {
    clientHeight: 800,
    getBoundingClientRect: () => ({ width: 800, height: 800, left: 0, top: 0 }),
  } as HTMLCanvasElement;
  const camera = new PerspectiveCamera(90, 1, 0.025, 55);
  const group = new Group();
  group.scale.setScalar(dollScale);
  group.updateMatrixWorld();
  const sampler = surfaceSampler(
    canvas,
    {} as WebGLRenderer,
    new Scene(),
    camera,
    new Map([["me", { group }]]),
  );
  camera.position.set(0, poseCenter(0), 1);
  camera.updateMatrixWorld();
  const point = sampler.contact("me", 400, 400)!;
  const d = sampler.brushDiameter("me", 400, 400, 20);
  expect(d).toBeCloseTo((0.02 * dollScale * 800) / (1 - point.z * dollScale));
  expect(sampler.brushDiameter("me", 400, 400, 80)).toBeCloseTo(4 * d);
  expect(sampler.brushDiameter("me", 50, 400, 20)).toBeCloseTo(
    0.02 * dollScale * 800,
  );
  camera.position.z = 2;
  camera.updateMatrixWorld();
  expect(sampler.brushDiameter("me", 400, 400, 20)).toBeLessThan(d / 2);
  sampler.dispose();
});
