import { bones, poses } from "../../../../logic/doll";
import { expect, it } from "vitest";
import { Raycaster, Vector3 } from "three";
import { makeDoll } from "./body";
import { blank, rows, side } from "../../../../logic/paint/skin";
import { target, origin } from "../../../../logic/sight";
import { brush } from "../../../painting/brush";

it.each(poses.map((_, index) => index))(
  "matches the aim ray and keeps paint on the visible face for pose %i",
  (pose) => {
    const body = { x: 0, z: -3, pose, turn: 0 };
    const eye = { x: 0, z: 0, yaw: 0, pitch: 0 };
    const doll = makeDoll();
    doll.update(body, blank, false);
    doll.group.updateMatrixWorld();
    const camera = new Vector3().copy(origin(eye));
    const direction = new Vector3()
      .copy(bones(body)[0])
      .sub(camera)
      .normalize();
    const caster = new Raycaster(camera, direction);
    const hit = caster.intersectObjects(doll.meshes, false)[0];
    expect(hit.object).toBe(doll.meshes[0]);
    expect(target(eye, [body], direction)).toBe(body);
    const uv = hit.uv!;
    const index = Math.floor(uv.y * rows * 6) * side + Math.floor(uv.x * side);
    const ink = brush();
    ink.dab(doll.group.worldToLocal(hit.point.clone()), 0x45b8a5, 26, pose);
    doll.update(body, ink.skin, false);
    const bytes = doll.meshes[0].material.map!.image.data as Uint8Array;
    expect(Array.from(bytes.slice(index * 4, index * 4 + 4))).toEqual([
      69, 184, 165, 255,
    ]);
  },
);

it("paints through the shoulder and hip without losing the edge between samples", () => {
  const doll = makeDoll();
  const pose = { x: 0, z: 0, turn: 0, pose: 0 };
  doll.update(pose, blank, false);
  doll.group.updateMatrixWorld();
  const cast = new Raycaster();
  const ink = brush();
  const points: number[] = [];
  for (let i = 0; i <= 120; i++) {
    const y = 0.68 - i * 0.004;
    cast.set(
      new Vector3(0.075 + Math.sin(i * 0.041) * 0.017, y, 1),
      new Vector3(0, 0, -1),
    );
    const hit = cast.intersectObjects(doll.meshes, false)[0];
    if (!hit) continue;
    const uv = hit.uv!;
    points.push(Math.floor(uv.y * rows * 6) * side + Math.floor(uv.x * side));
    if (i % 3 === 0)
      ink.dab(doll.group.worldToLocal(hit.point.clone()), 0x009941, 40);
  }
  doll.update(pose, ink.skin, false);
  const bytes = doll.meshes[0].material.map!.image.data as Uint8Array;
  expect(points.length).toBeGreaterThan(65);
  expect(points.filter((i) => bytes[i * 4] > 128).length).toBeLessThanOrEqual(
    2,
  );
});

it("uses painted colours for splashes, including white but excluding blank skin and covered paint", () => {
  const doll = makeDoll();
  const ink = brush();
  const hit = { x: 0, y: 0.54, z: 0.072 };
  ink.dab(hit, 0x881133, 24);
  expect(doll.palette(ink.skin, 0)).toEqual([0x881133]);
  ink.dab(hit, 0xffcc11, 48);
  expect(doll.palette(ink.skin, 0)).toEqual([0xffcc11]);
  ink.dab({ x: 0, y: 0.9, z: 0.095 }, 0x113399, 36);
  expect(doll.palette(ink.skin, 0).sort()).toEqual([0xffcc11, 0x113399].sort());
  ink.fill(0xffffff);
  doll.update({ x: 0, z: 0, turn: 0, pose: 0 }, ink.skin, false);
  const bytes = doll.meshes[0].material.map!.image.data as Uint8Array;
  expect(bytes[3]).toBe(255);
  ink.clear();
  doll.update({ x: 0, z: 0, turn: 0, pose: 0 }, ink.skin, false);
  expect(bytes[3]).toBe(0);
});

it("paints 100% of visible body regions including shoulders, armpits, legs and head even at minimum brush size 1", () => {
  const doll = makeDoll();
  const pose = { x: 0, z: 0, turn: 0, pose: 0 };
  doll.update(pose, blank, false);
  doll.group.updateMatrixWorld(true);
  const cast = new Raycaster();
  const dirs: [Vector3, Vector3][] = [
    [new Vector3(0, 0, 2), new Vector3(0, 0, -1)],
    [new Vector3(0, 0, -2), new Vector3(0, 0, 1)],
    [new Vector3(2, 0, 0), new Vector3(-1, 0, 0)],
    [new Vector3(-2, 0, 0), new Vector3(1, 0, 0)],
  ];
  const ink = brush();
  const checked: number[] = [];
  for (const [base, dir] of dirs) {
    for (let y = 0.05; y <= 1.42; y += 0.07) {
      for (let u = -0.34; u <= 0.34; u += 0.05) {
        const o = base.clone();
        o.y = y;
        if (Math.abs(dir.z) > 0.5) o.x = u;
        else o.z = u;
        cast.set(o, dir);
        const hit = cast.intersectObjects(doll.meshes, false)[0];
        if (!hit?.uv) continue;
        const texIdx =
          Math.floor(hit.uv.y * rows * 6) * side + Math.floor(hit.uv.x * side);
        checked.push(texIdx);
        ink.remember();
        ink.dab(doll.group.worldToLocal(hit.point.clone()), 0x12abef, 1, 0);
      }
    }
  }
  doll.update(pose, ink.skin, false);
  const bytes = doll.meshes[0].material.map!.image.data as Uint8Array;
  const missed = checked.filter((i) => bytes[i * 4 + 3] === 0);
  expect(checked.length).toBeGreaterThan(200);
  expect(missed.length).toBe(0);
});
