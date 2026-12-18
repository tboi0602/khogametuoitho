import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as T from "three";
import { instancedHerd } from "./herd";
import { createPose } from "./pose";
import { rules } from "../../../../logic/rules";

function actor() {
  const state = rules.create({
    matchId: "rig",
    players: ["0", "1"].map((id, seat) => ({ id, name: id, seat })),
    random: () => 0.3,
    settings: { soloDeer: false },
  });
  return rules.getPlayerView(state, "1").actors[1];
}

function loader() {
  const gltf = new GLTFLoader();
  vi.spyOn(gltf, "loadAsync").mockImplementation((path) => {
    const bytes = readFileSync("public" + path);
    return gltf.parseAsync(Uint8Array.from(bytes).buffer, "");
  });
  return gltf;
}

it("ships compatible two-weight skins and seven playable skeletal clips", async () => {
  const files = loader();
  const [near, far] = await Promise.all(
    ["fawn", "fawn-far"].map((name) =>
      files.loadAsync("/games/mist-herd/" + name + ".glb"),
    ),
  );
  const mesh = near.scene.getObjectByName("Fawn") as T.SkinnedMesh;
  const names = mesh.skeleton.bones.map((b) => b.name);
  expect(names).toHaveLength(13);
  for (const file of [near, far]) {
    const m = file.scene.getObjectByName("Fawn") as T.SkinnedMesh;
    expect(m.skeleton.bones.map((b) => b.name)).toEqual(names);
    expect(m.geometry.index!.count / 3).toBeLessThan(
      file === near ? 15000 : 3000,
    );
    expect(m.bindMatrix.equals(new T.Matrix4())).toBe(true);
    const weights = m.geometry.attributes.skinWeight;
    for (let i = 0; i < weights.count; i++) {
      if (Math.abs(weights.getX(i) + weights.getY(i) - 1) > 1e-5)
        throw new Error("Invalid skin weights at vertex " + i);
    }
  }
  expect(near.animations.map((a) => a.name)).toEqual([
    "Idle",
    "Walk",
    "Run",
    "Dash",
    "Graze",
    "Jump",
    "Call",
  ]);
  const pose = createPose(mesh, near.animations);
  const p = actor(),
    anchor = new T.Object3D();
  const samples = new Set<string>();
  let time = 0;
  for (const flags of [
    {},
    { moving: true },
    { running: true },
    { jump: 0.5, boost: 0.55 },
    { eating: true },
    { jump: 0.5 },
    { calling: true },
  ]) {
    for (let i = 0; i < 25; i++)
      pose.update((time += 0.02), { ...p, moving: false, ...flags }, anchor);
    expect(pose.skeleton.boneMatrices.every(Number.isFinite)).toBe(true);
    samples.add(pose.skeleton.boneMatrices.join());
  }
  expect(samples.size).toBe(7);
});

it("runs on hind legs and raises both forelegs during the R dash", async () => {
  const file = await loader().loadAsync("/games/mist-herd/fawn.glb");
  const mesh = file.scene.getObjectByName("Fawn") as T.SkinnedMesh;
  const pose = createPose(mesh, file.animations);
  const anchor = new T.Object3D();
  const p = {
    ...actor(),
    moving: true,
    running: true,
    jump: 0,
    boost: 0,
    calling: false,
    eating: false,
  };
  const bone = (name: string) =>
    pose.skeleton.bones.find((b) => b.name === name)!;
  const height = (name: string) =>
    bone(name).getWorldPosition(new T.Vector3()).y;
  for (let i = 0; i < 26; i++) pose.update(i / 60, p, anchor);
  expect(height("Leg0")).toBeGreaterThan(height("Leg2") + 0.5);
  // Compare opposite mid-strides, away from the knee lift at foot contact.
  const cycle = file.animations.find(clip => clip.name === "Run")!.duration;
  const stride = (time: number) => {
    pose.update(time, p, anchor);
    return bone("Leg2").rotation.x - bone("Leg3").rotation.x;
  };
  const left = stride(1.1 * cycle);
  stride(1.25 * cycle);
  stride(1.4 * cycle);
  const right = stride(1.55 * cycle);
  expect(left * right).toBeLessThan(0);
  for (let i = 0; i <= 21; i++)
    pose.update(
      (39 + i) / 60,
      { ...p, boost: 0.9 - i / 60, jump: 1 - i / 42 },
      anchor,
    );
  for (const side of [0, 1]) {
    expect(height("Shin" + side)).toBeGreaterThan(height("Leg" + side) + 0.18);
  }
  expect(anchor.position.z).toBeGreaterThan(0.5);
  for (let i = 0; i < 18; i++)
    pose.update(1.4 + i / 60, { ...p, running: false }, anchor);
  expect(height("Leg0")).toBeCloseTo(height("Leg2"), 1);
});

it("batches 109 animated deer by distance and culls hidden actors", async () => {
  const herd = instancedHerd(),
    camera = new T.PerspectiveCamera(),
    p = actor();
  await herd.load(loader());
  const batches = herd.group.children as T.InstancedMesh[];
  expect(batches).toHaveLength(2);
  herd.models.forEach((m, i) => {
    m.root.position.z = i < 5 ? 8 : 20;
    m.animate(0.5 + i, p);
  });
  const volume = { update: () => {}, seen: () => true };
  herd.flush(camera, volume, 40);
  expect(batches.map((b) => b.count)).toEqual([5, 104]);
  expect((batches[0].material as T.Material).userData.skinnedEars).toBe(true);
  expect((batches[1].material as T.Material).userData.skinnedEars).toBeUndefined();
  expect(batches[0].instanceColor).not.toBeNull();
  expect(batches[1].instanceColor).not.toBeNull();
  herd.models[0].root.visible = false;
  herd.flush(camera, volume, 40, true);
  expect(batches.map((b) => b.count)).toEqual([0, 108]);
  expect(batches[1].castShadow).toBe(false);
  expect(herd.models[1].tail.matrixWorld.elements[14]).toBeGreaterThan(8);
});

it("keeps the fallback on fetch errors and ignores loads after disposal", async () => {
  const herd = instancedHerd(),
    failed = new GLTFLoader();
  vi.spyOn(failed, "loadAsync").mockRejectedValue(new Error("offline"));
  await expect(herd.load(failed)).rejects.toThrow("offline");
  expect(herd.group.children).toHaveLength(12);
  const pending = herd.load(loader());
  herd.dispose();
  expect(await pending).toBe(false);
  expect(herd.group.children).toHaveLength(12);
});
