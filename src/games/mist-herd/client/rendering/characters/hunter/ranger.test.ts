import { readFileSync } from "node:fs";
import { it, expect } from "vitest";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { hunter } from "./body";
import { firstPerson } from "./bow";
import { forestEffects } from "../../effects/forest-effects";
import { rules } from "../../../../logic/rules";

it("plays independent hunter actions while the lower body runs", async () => {
  const bytes = readFileSync("public/games/mist-herd/hunter.glb");
  const asset = await new GLTFLoader().parseAsync(
    Uint8Array.from(bytes).buffer,
    "",
  );
  const actors = [hunter(), hunter()];
  const state = rules.create({
    matchId: "ranger",
    players: ["a", "b"].map((id, seat) => ({ id, seat, name: id })),
    random: () => 0,
    settings: { soloDeer: false },
  });
  const v = rules.getPlayerView(state, "b");
  const h = v.actors[0];
  h.moving = h.running = true;
  for (const a of actors) a.attach(asset);
  const [a, b] = actors.map(
    (s) => s.root.getObjectByName("Ranger") as T.SkinnedMesh,
  );
  expect(a.skeleton.bones).toHaveLength(13);
  expect(a.skeleton).not.toBe(b.skeleton);
  expect(a.geometry).toBe(b.geometry);
  expect(a.material).toBeInstanceOf(T.MeshLambertMaterial);
  expect((a.material as T.MeshLambertMaterial).vertexColors).toBe(true);
  const bow = a.getObjectByName("Longbow")! as T.Mesh;
  expect(bow.parent?.name).toBe("hand-1");
  expect(bow.material).toBe(a.material);
  expect(a.getObjectByName("binoculars-socket")?.parent?.name).toBe("Head");
  const poses = new Set<string>();
  const knee = new Set<number>();
  let time = 0;
  for (const action of [
    "idle",
    "draw",
    "release",
    "look",
    "door",
    "idle",
  ] as const) {
    h.action = action;
    h.pitch = 0.17;
    for (let i = 0; i < 12; i++) {
      actors[0].animate(v, (time += 1 / 60), 1 / 60);
      knee.add(a.getObjectByName("knee1")!.rotation.x);
    }
    actors[0].root.updateMatrixWorld(true);
    expect(bow.visible).toBe(action !== "look");
    expect(a.getObjectByName("binoculars")!.visible).toBe(action === "look");
    expect(bow.getObjectByName("draw")!.visible).toBe(action === "draw");
    const cord = bow.getObjectByName("Bowstring") as T.Mesh;
    const pull = cord.morphTargetInfluences![0];
    expect(pull).toBeCloseTo(Number(action === "draw"), 0);
    expect(bow.getObjectByName("draw")!.position.z).toBeCloseTo(
      0.2 + 0.32 * pull,
    );
    expect(bow.matrixWorld.elements.every(Number.isFinite)).toBe(true);
    poses.add(a.getObjectByName("shoulder1")!.quaternion.toArray().join());
  }
  expect(poses.size).toBeGreaterThanOrEqual(5);
  expect(knee.size).toBeGreaterThan(10);
  expect(b.getObjectByName("knee1")!.rotation.x).toBeCloseTo(0);
  for (const model of actors) model.dispose();
});

it("keeps arrow length from first-person view through flight and tree impact", () => {
  const rig = firstPerson();
  rig.animate(0, false, true, {
    standing: 1,
    gait: 0,
    phase: 0,
    aspect: 1129 / 791,
    recoil: 0,
  });
  const held = rig.group.getObjectByName("held-arrow") as T.Mesh;
  held.geometry.computeBoundingBox();
  const length =
    held.geometry.boundingBox!.getSize(new T.Vector3()).y * held.scale.y;
  const trunk = new T.Mesh(new T.CylinderGeometry(0.4, 0.4, 3, 16));
  trunk.position.z = -1.6;
  trunk.updateMatrixWorld();
  const fx = forestEffects(trunk, new T.Mesh(), new T.Mesh());
  const state = rules.create({
    matchId: "tree",
    players: ["a", "b"].map((id, seat) => ({ id, seat, name: id })),
    random: () => 0,
    settings: { soloDeer: false },
  });
  const v = rules.getPlayerView(state, "a");
  const hit = { x: 0, y: 0, z: -1.2, pitch: 0, yaw: 0, id: 1 };
  v.flights = [{ ...hit, age: 1 }];
  v.marks = [{ ...hit, surface: "wood", open: false }];
  fx.update(v, 1);
  fx.root.updateMatrixWorld(true);
  const arrows = fx.root.children.filter(
    (m): m is T.Mesh => m instanceof T.Mesh && m.visible && m.position.z < -1,
  );
  expect(arrows).toHaveLength(2);
  for (const arrow of arrows) {
    const bounds = new T.Box3()
      .setFromBufferAttribute(
        arrow.geometry.getAttribute("position") as T.BufferAttribute,
      )
      .applyMatrix4(arrow.matrixWorld);
    expect(bounds.max.z - bounds.min.z).toBeCloseTo(length);
    expect(bounds.min.z).toBeCloseTo(arrow.children.length ? -1.2 : -1.34345);
  }
});
