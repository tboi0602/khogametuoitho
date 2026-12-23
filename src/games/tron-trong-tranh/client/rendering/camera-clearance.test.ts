import { expect, it, vi } from "vitest";
import { PerspectiveCamera, type WebGLRenderer } from "three";
import { cameraPadding, origin } from "../../logic/sight";
import { wall, type Point } from "../../logic/maps/world";
import { viewport } from "./resolution";
import { cameraReach, dollCamera } from "./camera-clearance";
import { cameraBoom } from "./camera-boom";
import { maps } from "../../logic/maps/catalog";
import { practiceSpots } from "../../logic/maps/locations";

it.each(maps)(
  "keeps the orbit clear on all floors of $value",
  ({ value: mapId }) => {
    for (const [, x, z, , y = 0] of practiceSpots(mapId)) {
      for (const pitch of [-1.1, 0, 1.1])
        for (let i = 0; i < 32; i++) {
          const { center, back, reach } = dollCamera(
            { x, y, z, mapId, pose: 0, turn: 0 },
            { yaw: (i * Math.PI) / 16, pitch, zoom: 3.75, painting: false },
          );
          const eye = {
            x: center.x + back.x * reach,
            y: center.y + back.y * reach,
            z: center.z + back.z * reach,
          };
          expect(
            wall(eye, { x: 0, y: 1, z: 0 }, cameraPadding - 0.001, mapId),
          ).toBeGreaterThan(0);
        }
    }
  },
);

it("stops the hotel camera at the blue panels and gold posts", () => {
  const from = { x: 3.8, y: 4.35, z: -17 };
  expect(wall(from, { x: 0, y: 0, z: -1 }, 0, "hotel")).toBeCloseTo(1.73);
  expect(
    wall({ ...from, x: 4.3 }, { x: 0, y: 0, z: -1 }, 0, "hotel"),
  ).toBeCloseTo(1.81);
});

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
it.each([
  { x: 0, y: 0, z: -4.78, turn: 2, pose: 0 },
  { x: 0, y: 2.86, z: -4.9307, turn: 2, pose: 0 },
  { x: 10, y: 0, z: 1.95, turn: 0, pose: 12 },
  { x: 6.785, y: 1.95, z: 1.45, turn: 1, pose: 0 },
])("retracts before walls behind the doll at $x, $z", (body) => {
  for (const pitch of [-1.2, 0, 0.2, 1.2])
    for (let i = 0; i < 48; i++) {
      const yaw = (i * Math.PI) / 24;
      const { center, back, reach } = dollCamera(body, {
        yaw,
        pitch,
        painting: false,
        zoom: 2.4,
      });
      expect(reach).toBeLessThanOrEqual(2.4);
      expect(back.x).toBeCloseTo(-Math.sin(yaw) * Math.cos(pitch), 6);
      expect(back.z).toBeCloseTo(Math.cos(yaw) * Math.cos(pitch), 6);
      expect(reach).toBeLessThanOrEqual(wall(center, back, cameraPadding));
    }
});
it.each([
  ["mansion", -6.85, -6.5],
  ["farm", -9.0, -7.2],
  ["hotel", 9.2, 12.4],
  ["backrooms", -14.8, -13.5],
  ["sewer", 3, 14.0],
] as const)("retracts at furniture in %s and eases back out", (mapId, x, z) => {
  const boom = cameraBoom();
  const body = { mapId, x, z, pose: 0, turn: 0 };
  const look = { yaw: Math.PI, pitch: 0, painting: false, zoom: 3.75 };
  const { center, back, reach } = dollCamera(body, look);
  expect(reach).toBeGreaterThan(0);
  expect(reach).toBeLessThan(1.6);
  expect(reach).toBeLessThan(wall(center, back, cameraPadding, mapId));
  boom("doll", look.zoom, 0);
  expect(boom("doll", reach, 16)).toBe(reach);
  const next = boom("doll", look.zoom, 32);
  expect(next).toBeGreaterThan(reach);
  expect(next).toBeLessThan(look.zoom);
});
it.each([true, false])(
  "zooms in at a wall and preserves open zoom (painting %s)",
  (painting) => {
    const body = { x: 0, z: -4.5, turn: 2, pose: 0 };
    const look = { yaw: 0, pitch: 0, zoom: 2, painting };
    expect(dollCamera(body, look).reach).toBe(2);
    const blocked = dollCamera(body, { ...look, yaw: Math.PI });
    expect(blocked.reach).toBeGreaterThan(0);
    expect(blocked.reach).toBeLessThan(0.5);
  },
);
