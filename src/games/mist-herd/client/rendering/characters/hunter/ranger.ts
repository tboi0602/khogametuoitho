import * as T from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import type { View } from "../../../../logic/rules";
import { gestures } from "./gestures";

// Locomotion continues below the belt while a hunter aims, looks or opens a door.
export function ranger(asset: GLTF) {
  const model = clone(asset.scene);
  const mesh = model.getObjectByName("Ranger") as T.SkinnedMesh;
  const bow = model.getObjectByName("Longbow") as T.Mesh;
  const head = mesh.skeleton.getBoneByName("Head")!;
  const chest = mesh.skeleton.getBoneByName("Chest")!;
  mesh.frustumCulled = false;
  // Use one stylized Lambert material across ranger meshes instead of PBR
  // without an envMap, enabling consistent rim light, ground fog, and fewer shaders.
  const material = new T.MeshLambertMaterial({ vertexColors: true });
  model.traverse((obj) => {
    if (obj instanceof T.Mesh) {
      obj.material = material;
      obj.castShadow = true;
    }
  });
  const socket = new T.Object3D();
  socket.name = "binoculars-socket";
  socket.scale.setScalar(0.72);
  socket.position.set(0, 0.111, -0.07);
  head.add(socket);
  const gesture = gestures(head, bow, false);
  const mixer = new T.AnimationMixer(model);
  const lower = /^(Pelvis|hip|knee)/;
  function layer(legs: boolean) {
    const actions = new Map<string, T.AnimationAction>();
    for (const clip of asset.animations) {
      const tracks = clip.tracks.filter((t) => lower.test(t.name) === legs);
      if (!tracks.length) continue;
      const action = mixer.clipAction(
        new T.AnimationClip(clip.name, clip.duration, tracks),
      );
      if (clip.name === "Release") {
        action.setLoop(T.LoopOnce, 1);
        action.clampWhenFinished = true;
      }
      actions.set(clip.name, action);
    }
    let last: T.AnimationAction | undefined;
    return (name: string, phase = 0) => {
      const next = actions.get(name)!;
      if (next !== last) {
        next.reset().play();
        next.time = phase;
        const duration = name === "Release" ? 0.04 : 0.12;
        if (last) next.crossFadeFrom(last, duration, false);
        last = next;
      }
      return next.time;
    };
  }
  const feet = layer(true),
    arms = layer(false);
  let pitch = 0,
    headPitch = 0;
  return {
    model,
    update(actor: View["actors"][number], dt: number, armed = true) {
      const gait = actor.running ? "Run" : actor.moving ? "Walk" : "Idle";
      const action = actor.action;
      const motion =
        action === "draw"
          ? "Draw"
          : action === "look"
            ? "Look"
            : action === "release"
              ? "Release"
              : action === "door"
                ? "Door"
                : gait;
      const phase = feet(gait);
      arms(motion, motion === gait ? phase : 0);
      // Undo procedural pitch before applying the next sampled keyframes.
      chest.rotation.x -= pitch;
      head.rotation.x -= headPitch;
      mixer.update(dt);
      const smooth = 1 - Math.exp(-dt * 14);
      const state = gesture(actor, smooth);
      if (!armed) bow.visible = false;
      pitch = (state.aim + state.look + state.release) * state.pitch * 0.66;
      headPitch = state.pitch * 0.7 - pitch;
      chest.rotation.x += pitch;
      head.rotation.x += headPitch;
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      mesh.skeleton.dispose();
      material.dispose();
    },
  };
}
