import { expect, it, vi } from "vitest";
import { PerspectiveCamera, type WebGLRenderer } from "three";
import { cameraPadding, origin } from "../../logic/sight";
import { wall, type Point } from "../../logic/maps/world";
import { viewport } from "./resolution";
import { cameraReach, dollCamera } from "./camera-clearance";

it("sets the projection on every new round even with a reused drawing buffer", () => {
  const gl = { getPixelRatio: () => 1, setDrawingBufferSize: vi.fn() };
  for (let round = 0; round < 2; round++) {
    const camera = new PerspectiveCamera(69, 1, 0.025, 55);
    const resize = viewport();
    for (const [w, h, density] of [
      [1845, 910, 1],
      [1845, 910, 0.8],
      [910, 1845, 1],
      [3200, 640, 1],
    ]) {
      resize(gl as unknown as WebGLRenderer, camera, w, h, density);
      expect(camera.aspect).toBeCloseTo(w / h);
      const m = camera.projectionMatrix.elements;
      expect(m[5] / m[0]).toBeCloseTo(w / h);
      expect(Math.hypot(1, 1 / m[0], 1 / m[5]) * camera.near).toBeLessThan(
        cameraPadding,
      );
    }
  }
  expect(
    gl.setDrawingBufferSize.mock.calls.filter(
      ([w, h, d]) => w === 1845 && h === 910 && d === 1,
    ),
  ).toHaveLength(2);
});
function clear(from: Point, dir: Point, reach: number) {
  const position = {
    x: from.x + dir.x * reach,
    y: from.y + dir.y * reach,
    z: from.z + dir.z * reach,
  };
  return (
    wall(from, dir) > reach &&
    wall(position, { x: 0, y: 1, z: 0 }, cameraPadding - 0.001) > 0
  );
}
it("keeps the complete near plane in the room even at a grazing angle", () => {
  const o = { x: 0, y: 1.52, z: -4.88 },
    back = { x: 1, y: 0, z: -0.04 };
  const reach = cameraReach(o, back);
  expect(reach).toBeLessThan(2.01);
  expect(clear(o, back, reach)).toBe(true);
});
it.each([
  { x: 0, y: 2.86, z: -4.9307, turn: 2, pose: 0 },
  { x: 10, y: 0, z: 1.95, turn: 0, pose: 12 },
  { x: 6.785, y: 1.95, z: 1.45, turn: 1, pose: 0 },
])(
  "stays on the correct side of walls at $x, $z during a full orbit",
  (body) => {
    let blocked = 0;
    for (const pitch of [-1.35, 0, 1.35])
      for (let i = 0; i < 48; i++) {
        const { center, back, reach } = dollCamera(body, {
          yaw: (i * Math.PI) / 24,
          pitch,
          painting: i % 2 === 0,
          zoom: 5,
        });
        if (!clear(center, back, reach)) blocked++;
      }
    expect(blocked).toBe(0);
  },
);
it("keeps the over-shoulder anchor clear of thin walls", () => {
  const eye = {
    x: 0,
    y: 0,
    z: -4.81,
    third: true,
    pitch: 0,
    yaw: -Math.PI / 2,
  };
  expect(origin(eye).z).toBeGreaterThan(-5 + cameraPadding);
});
