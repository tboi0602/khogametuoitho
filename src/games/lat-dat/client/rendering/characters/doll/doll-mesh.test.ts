import { readFile } from "node:fs/promises";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { expect, it, vi } from "vitest";
import * as T from "three";
import { animeTop, bareShoulders, defaultLook, NO_PANTS, NO_SHIRT, OUTFITS } from "../../../../logic/look";
import { anime, outfits } from "../../../components/wardrobe";
import { initPhysics, RAPIER, worldGroups, propGroups } from "../../../../logic/physics";
import { v3 } from "../../../../logic/math";
import { createRagdoll } from "../../../../logic/ragdoll/body";
import { createPilot } from "../../../../logic/ragdoll/pilot";
import { steer } from "../../../../logic/ragdoll/control";
import { buildDoll } from "./body";
import { ARM_LENGTH, HAND_LOCAL, JOINTS, PART_INDEX, PARTS } from "../../../../logic/ragdoll/anatomy";
import { fallbackDoll, readDoll } from "./doll-mesh";
import { shapeDoll } from "./shape-doll";

it("fits both deep and shallow waist profiles to the same centred torso", () => {
  for (const depth of [0.16, 0.282]) {
    const points = Float32Array.of(0, 1.12, -depth, 0, 1.12, depth, 0.222, 1.12, 0);
    shapeDoll(points, new Float32Array(3), new Float32Array(9), new Float32Array(9));
    expect(points[2]).toBeCloseTo(-0.205, 4);
    expect(points[5]).toBeCloseTo(0.205, 4);
    expect(points[6]).toBeCloseTo(0.214, 4);
  }
});

it("slims both arm segments about their own axes while keeping palm width", () => {
  for (const side of [-1, 1]) {
    const axis = side * 0.36;
    const points = Float32Array.of(side * 0.42, 1.32, 0.04, side * 0.42, 1.2, -0.04, side * 0.448, 1, 0.04);
    shapeDoll(points, Float32Array.of(1, 1, 1), new Float32Array(9), new Float32Array(9));
    expect(points[0] - axis).toBeCloseTo(side * 0.051, 5);
    expect(points[2]).toBeCloseTo(0.034, 5);
    expect(points[3] - axis).toBeCloseTo(side * 0.051, 5);
    expect(points[5]).toBeCloseTo(-0.034, 5);
    expect(points[6] - axis).toBeCloseTo(side * 0.06, 5);
    expect(points[8]).toBeCloseTo(0.04, 5);
  }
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

it("places both visible fingertips at the longer physical grip points", async () => {
  const mesh = await loadBody();
  const model = buildDoll(defaultLook(), mesh);
  const skin = model.root.children.find(o => o instanceof T.SkinnedMesh) as T.SkinnedMesh;
  const point = new T.Vector3();
  try {
    model.update(0);
    model.root.updateMatrixWorld(true);
    for (const side of ["L", "R"] as const) {
      const shoulder = JOINTS.find(([part]) => part === `upperArm${side}`)![2];
      const grip = PARTS[PART_INDEX[`lowerArm${side}`]].at[1] + HAND_LOCAL[1];
      let tip = Infinity;
      for (let v = 0; v < mesh.faceGroups.length; v++) {
        if (mesh.faceGroups[v] !== 1 || mesh.positions[v * 3] * shoulder[0] <= 0) continue;
        tip = Math.min(tip, skin.getVertexPosition(v, point).y);
      }
      expect(shoulder[1] - grip).toBeCloseTo(ARM_LENGTH, 3);
      expect(tip).toBeCloseTo(grip, 2);
    }
  } finally {
    model.dispose();
    for (const nose of mesh.noses) nose.dispose();
  }
});

it.each(["glb", "fallback"])("keeps skin under both armholes as the %s arms rise and outfits change", async (source) => {
  const mesh = source === "glb" ? await loadBody() : fallbackDoll();
  const vest = anime.find(preset => animeTop(preset.look.outfit) === "luffy")!.look;
  const model = buildDoll(vest, mesh);
  const skin = model.root.children.find(o => o instanceof T.SkinnedMesh) as T.SkinnedMesh;
  const exposed = skin.geometry;
  const ray = new T.Raycaster();
  try {
    for (const pitch of [Math.PI / 2, 2.97]) {
      for (const side of ["L", "R"] as const) {
        model.parts[PART_INDEX[`upperArm${side}`]].rotation.x = -pitch;
        model.parts[PART_INDEX[`lowerArm${side}`]].rotation.x = -pitch;
      }
      model.update(0);
      model.root.updateMatrixWorld(true);
      // Probe the exposed ribs from the side, just above the vest's edge.
      for (const sign of [-1, 1]) {
        for (const y of [1.23, 1.27, 1.31]) {
          ray.set(new T.Vector3(sign, y, 0), new T.Vector3(-sign, 0, 0));
          const hit = ray.intersectObject(skin, false)[0];
          expect(hit?.point.x * sign).toBeGreaterThan(0.18);
        }
      }
    }
    model.setLook(defaultLook());
    model.update(0);
    const attrs = skin.geometry.attributes;
    expect(skin.geometry).not.toBe(exposed);
    expect(attrs.position.array).toBe(mesh.positions);
    expect(attrs.normal.array).toBe(mesh.normals);
    expect(attrs.skinIndex.array).toBe(mesh.skinIndex);
    expect(attrs.skinWeight.array).toBe(mesh.skinWeight);
  } finally {
    model.dispose();
    for (const nose of mesh.noses) nose.dispose();
  }
});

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
  let peakBend = 0, lowestHand = Infinity, lowestSole = Infinity;
  const clothes = model.root.getObjectByName("outfit") as T.SkinnedMesh;
  const fabric = clothes.geometry.attributes;
  const soles = Array.from({ length: fabric.position.count }, (_, v) => v)
    .filter(v => fabric.position.getY(v) < 0.06);
  const shoe = new T.Vector3();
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
      if (action === "fall") {
        for (const v of soles) {
          clothes.applyBoneTransform(v, shoe.fromBufferAttribute(fabric.position, v));
          lowestSole = Math.min(lowestSole, shoe.y);
        }
      }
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
      // The toe must not dive below the floor when the shins tip forwards.
      expect(lowestSole).toBeGreaterThan(-0.04);
      expect(lowestSole).toBeLessThan(0.03);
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

it.each(["glb", "fallback"])("keeps the plain doll intact when removing and restoring both garments on %s", async source => {
  const mesh = source === "glb" ? await loadBody() : fallbackDoll();
  const look = { ...defaultLook(), skin: 1 };
  const model = buildDoll(look, mesh);
  const skin = model.root.children.find(o => o instanceof T.SkinnedMesh) as T.SkinnedMesh;
  const base = skin.geometry;
  try {
    for (const [outfit, cut] of [[NO_SHIRT, 1], [NO_SHIRT, NO_PANTS], [0, NO_PANTS], [0, 0]]) {
      model.setLook({...look, outfit, cut});
      model.parts[PART_INDEX.upperArmR].rotation.x = -2.72;
      model.parts[PART_INDEX.shinL].rotation.x = 1.25;
      model.update(1/60);
      model.root.updateMatrixWorld(true);
      const suit = model.root.getObjectByName("outfit") as T.SkinnedMesh;
      expect(skin.geometry === base).toBe(outfit !== NO_SHIRT);
      const {position, color, skinIndex, skinWeight} = suit.geometry.attributes;
      expect(skinIndex.array.includes(PART_INDEX.upperArmR)).toBe(outfit !== NO_SHIRT);
      for (const bone of [PART_INDEX.shinL, PART_INDEX.shinR, PARTS.length, PARTS.length+1])
        expect(skinIndex.array.includes(bone)).toBe(true);
      if (cut === NO_PANTS && outfit === NO_SHIRT) {
        const point = new T.Vector3();
        const paint = skin.material as T.MeshStandardMaterial;
        const tone = new T.Color();
        let error = 0;
        for (let i=0; i<position.count; i++) {
          tone.fromBufferAttribute(color,i);
          error = Math.max(error, Math.abs(tone.r-paint.color.r), Math.abs(tone.g-paint.color.g), Math.abs(tone.b-paint.color.b));
          model.root.worldToLocal(suit.applyBoneTransform(i,point.fromBufferAttribute(position,i)));
          if (!Number.isFinite(point.lengthSq())) throw new Error("Invalid skinned point");
          if (skinIndex.getY(i) === PART_INDEX.shinL) expect(skinWeight.getX(i)+skinWeight.getY(i)).toBeCloseTo(1);
        }
        expect(error).toBeLessThan(1e-5);
      }
    }
  } finally {
    model.dispose();
    for (const nose of mesh.noses) nose.dispose();
  }
});

it("fits every 3D outfit to the same moving skeleton and releases replaced garments", async () => {
  const mesh = await loadBody();
  const model = buildDoll(defaultLook(), mesh);
  const skin = model.root.children.find((o) => o instanceof T.SkinnedMesh) as T.SkinnedMesh;
  const position = new T.Vector3();
  try {
    for (const outfit of OUTFITS.keys()) {
      const old = model.root.getObjectByName("outfit") as T.SkinnedMesh;
      const disposed = vi.fn();
      old.geometry.addEventListener("dispose", disposed);
      const preset = outfits.find((entry) => entry.look.outfit === outfit);
      model.setLook(preset?.look ?? { ...defaultLook(), outfit });
      expect(disposed).toHaveBeenCalledTimes(1);
      expect(model.root.children.filter((o) => o instanceof T.SkinnedMesh)).toHaveLength(2);
      const suit = model.root.getObjectByName("outfit") as T.SkinnedMesh;
      expect(suit.skeleton).toBe(skin.skeleton);
      expect(suit.geometry).not.toBe(skin.geometry);
      expect(suit.boundingSphere).toBe(skin.boundingSphere);
      const { skinIndex, skinWeight, position: points } = suit.geometry.attributes;
      let sleeve = -1,
        thigh = -1,
        error = 0;
      for (let i = 0; i < points.count; i++) {
        const total = skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i);
        error = Math.max(error, Math.abs(1 - total));
        if (skinIndex.getX(i) === PART_INDEX.upperArmL && points.getY(i) < 1.38) sleeve = i;
        if (skinIndex.getX(i) === PART_INDEX.thighR && points.getY(i) < 0.5) thigh = i;
      }
      expect(points.array.every(Number.isFinite)).toBe(true);
      expect(error).toBeLessThan(1e-5);
      const sleeveless = bareShoulders(outfit);
      if (sleeveless) {
        expect(sleeve).toBe(-1);
        for (const arm of [PART_INDEX.upperArmL, PART_INDEX.upperArmR, PART_INDEX.lowerArmL, PART_INDEX.lowerArmR]) {
          expect(skinIndex.array.includes(arm)).toBe(false);
        }
        expect(skin.geometry.drawRange.count).toEqual(skin.geometry.index!.count);
        expect(skin.geometry.attributes.skinWeight.array).not.toBe(mesh.skinWeight);
      } else {
        expect(skin.geometry.attributes.skinWeight.array).toBe(mesh.skinWeight);
        expect(sleeve).toBeGreaterThanOrEqual(0);
        expect(skin.geometry.index!.count).toBeLessThan(mesh.index!.length);
      }
      expect(thigh).toBeGreaterThanOrEqual(0);
      const armMesh = sleeveless ? skin : suit;
      model.parts[PART_INDEX.upperArmL].rotation.x = 0;
      model.update(0);
      const armPoints = armMesh.geometry.attributes.position;
      const arm = sleeveless ? Array.from({length: armPoints.count}, (_, i) => i).findIndex(i =>
        armPoints.getX(i) > 0.32 && armPoints.getY(i) > 1.03 && armPoints.getY(i) < 1.22
      ) : sleeve;
      expect(arm).toBeGreaterThanOrEqual(0);
      const pose = (angle: number) => {
        model.parts[PART_INDEX.upperArmL].rotation.x = angle;
        model.parts[PART_INDEX.thighR].rotation.x = angle * 0.5;
        model.update(0);
        model.root.updateMatrixWorld(true);
        return [
          armMesh.applyBoneTransform(arm, position.fromBufferAttribute(armMesh.geometry.attributes.position, arm)).clone(),
          suit.applyBoneTransform(thigh, position.fromBufferAttribute(points, thigh)).clone(),
        ];
      };
      const rest = pose(0),
        reach = pose(-2.8);
      expect(reach[0].y - rest[0].y).toBeGreaterThan(0.4);
      expect(reach[1].z - rest[1].z).toBeGreaterThan(0.1);
    }
  } finally {
    model.dispose();
    for (const nose of mesh.noses) nose.dispose();
  }
});
