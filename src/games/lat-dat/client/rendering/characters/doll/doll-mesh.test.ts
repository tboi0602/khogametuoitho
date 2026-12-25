import { readFile } from "node:fs/promises";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { expect, it, vi } from "vitest";
import * as T from "three";
import { defaultLook } from "../../../../logic/look";
import { initPhysics, RAPIER, worldGroups, propGroups } from "../../../../logic/physics";
import { v3 } from "../../../../logic/math";
import { createRagdoll } from "../../../../logic/ragdoll/body";
import { createPilot } from "../../../../logic/ragdoll/pilot";
import { steer } from "../../../../logic/ragdoll/control";
import { buildDoll } from "./body";
import { PARTS } from "../../../../logic/ragdoll/anatomy";
import { readDoll } from "./doll-mesh";
import { shapeDoll } from "./shape-doll";

it("rounds the belly without widening or deepening the back", () => {
  const points = Float32Array.of(0.12, 1.12, -0.18, 0.12, 1.12, 0.18);
  const original = points.slice();
  shapeDoll(points, new Float32Array(2), new Float32Array(6), new Float32Array(6));
  expect(points.slice(0, 3)).toEqual(original.slice(0, 3));
  expect(points[5]).toBeGreaterThan(original[5] * 1.4);
});

// The face texture needs a browser canvas. Keep the real mesh, rig and skinning.
vi.mock("./face", () => ({
  buildFace: () => ({ mesh: new T.Group(), update() {}, dispose() {}, setStyle() {} }),
}));

async function loadBody() {
  const bytes = await readFile("public/games/lat-dat/models/doll.glb");
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await loader.parseAsync(Uint8Array.from(bytes).buffer, "");
  return readDoll(scene)!;
}

it("keeps an open channel between both legs of the exported doll", async () => {
  const doll = await loadBody();
  // A ray through the centre should miss at shoe, calf, knee and upper thigh height.
  for (const y of [0.08, 0.25, 0.43, 0.52, 0.62]) {
    expect(doll.surfacePoint(0, y, 1).z).toBe(0);
    for (const x of [-0.17, 0.17]) expect(doll.surfacePoint(x, y, 1).z).toBeGreaterThan(0.05);
  }
  for (const nose of doll.noses) nose.dispose();
});

it("keeps the hands detached from the hips when both arms swing out", async () => {
  const doll = await loadBody();
  const { positions, faceGroups, skinIndex, skinWeight, index } = doll;
  let bridges = 0, strayWeight = 0;
  for (let i = 0; i < (index?.length ?? positions.length / 3); i += 3) {
    const triangle = [0, 1, 2].map(k => index?.[i + k] ?? i + k);
    if (triangle.some(v => positions[3 * v + 1] > 1.15)) continue;
    if (triangle.some(v => faceGroups[v] === 1) && triangle.some(v => faceGroups[v] !== 1)) bridges++;
    for (const v of triangle) {
      let arm = 0;
      for (let j = 4 * v; j < 4 * v + 4; j++) {
        if (PARTS[skinIndex[j]].name.includes("Arm")) arm += skinWeight[j];
      }
      strayWeight = Math.max(strayWeight, faceGroups[v] === 1 ? 1 - arm : arm);
    }
  }
  for (const nose of doll.noses) nose.dispose();
  expect(bridges).toBe(0);
  expect(strayWeight).toBeLessThan(0.01);
});

it.each(["climb", "fall", "grab", "run"])("keeps the skinned mesh connected during a %s", async (action) => {
  await initPhysics();
  const mesh = await loadBody();
  const model = buildDoll(defaultLook(0), mesh);
  const skin = model.root.children.find(o => o instanceof T.SkinnedMesh) as T.SkinnedMesh;
  const vertices = Array.from({ length: mesh.positions.length / 3 }, () => new T.Vector3());
  const indices = mesh.index!;
  const rest = new Float32Array(indices.length);
  const world = new RAPIER.World(v3(0, -9.81, 0));
  const dt = 1 / 60;
  world.timestep = dt;
  const floor = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  world.createCollider(RAPIER.ColliderDesc.cuboid(30, 0.5, 30).setTranslation(0, -0.5, 0).setCollisionGroups(worldGroups), floor);
  if (action === "climb") {
    const wall = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    world.createCollider(RAPIER.ColliderDesc.cuboid(4, 0.8, 4).setTranslation(0, 0.8, 4.8).setCollisionGroups(worldGroups), wall);
  }
  const doll = createRagdoll(world, 0, v3(), 0, null);
  if (action === "grab") {
    const box = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 0.6, 1.4));
    world.createCollider(RAPIER.ColliderDesc.cuboid(0.6, 0.6, 0.6).setMass(22).setCollisionGroups(propGroups), box);
  }
  const pilot = createPilot(0);
  let reach = 0;
  let stretched = 0, grabbed = false, fell = false;
  let peakBend = 0, lowestHand = Infinity;
  const hips = new T.Quaternion(), chest = new T.Quaternion();
  try {
    for (let i = 0; i < (action === "fall" ? 180 : 480); i++) {
      if (action === "climb") {
        if (i === 60) Object.assign(pilot.input, { pitch: 0.2, left: true, right: true });
        if (i === 90) pilot.input.mz = 1;
        if (i >= 180) pilot.input.pitch = Math.max(-1.35, 0.2 - (i - 180) * dt * 1.2);
        if (i === 361) pilot.input.left = pilot.input.right = false;
      } else if (action === "grab") {
        if (i === 60) Object.assign(pilot.input, { pitch: -0.2, left: true, right: true });
        if (i > 90) Object.assign(pilot.input, { pitch: 0.6 * Math.sin(i * 0.04), yaw: 1.6 * Math.sin(i * 0.043), mz: i < 180 ? 1 : 0 });
      } else if (action === "run") {
        if (i >= 60) Object.assign(pilot.input, { mz: 1, yaw: 2 * Math.sin(i * 0.052) });
      } else if (i === 60) {
        doll.part("pelvis").applyImpulse(v3(75, 0, 0), true);
        doll.part("chest").applyImpulse(v3(-85, 0, 16), true);
      }
      steer(world, doll, pilot, dt, i * dt);
      world.step();
      grabbed ||= !!pilot.grips.L || !!pilot.grips.R;
      fell ||= pilot.recovery.phase === "fallen";
      hips.copy(doll.part("pelvis").rotation());
      chest.copy(doll.part("chest").rotation());
      peakBend = Math.max(peakBend, hips.angleTo(chest));
      model.parts.forEach((part, j) => {
        part.position.copy(doll.bodies[j].translation());
        part.quaternion.copy(doll.bodies[j].rotation());
      });
      model.update(dt);
      if (i % 6) continue;
      model.root.updateMatrixWorld(true);
      vertices.forEach((p, j) => {
        skin.applyBoneTransform(j, p.fromArray(mesh.positions, 3 * j));
        reach = Math.max(reach, p.distanceTo(skin.boundingSphere!.center));
        if (mesh.faceGroups[j] === 1) lowestHand = Math.min(lowestHand, p.y);
      });
      for (let j = 0; j < indices.length; j++) {
        const next = j % 3 === 2 ? j - 2 : j + 1;
        const distance = vertices[indices[j]].distanceTo(vertices[indices[next]]);
        if (!i) rest[j] = distance;
        else stretched = Math.max(stretched, distance - rest[j]);
      }
    }
    // Culling uses this sphere: nothing may stick out of it.
    expect(reach).toBeLessThan(skin.boundingSphere!.radius);
    // Allow bending at the waist but catch long spikes like a hand dragging the hip.
    expect(stretched).toBeLessThan(0.20);
    if (action === "climb") {
      expect(grabbed).toBe(true);
      expect(doll.part("pelvis").translation().y).toBeGreaterThan(2.1);
    } else if (action === "grab") {
      expect(grabbed).toBe(true);
      expect(pilot.grips.L || pilot.grips.R).toBeTruthy();
    } else if (action === "fall") {
      expect(fell).toBe(true);
      // A side impact should tip the whole doll, not twist the waist in half.
      expect(peakBend).toBeLessThan(Math.PI / 4);
      expect(lowestHand).toBeGreaterThan(-0.035);
      expect(lowestHand).toBeLessThan(0.06);
      expect(pilot.recovery.phase).toBe("walk");
    }
  } finally {
    world.free();
    model.dispose();
    for (const nose of mesh.noses) nose.dispose();
  }
});
