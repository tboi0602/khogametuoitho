import * as T from "three";
import type { View } from "../../../../logic/rules";

type Actor = View["actors"][number];
export type Pose = ReturnType<typeof createPose>;

export function createPose(mesh: T.SkinnedMesh, clips: T.AnimationClip[]) {
  const hips = mesh.skeleton.bones[0].clone();
  const bones = mesh.skeleton.bones.map(
    (b) => hips.getObjectByName(b.name) as T.Bone,
  );
  const skeleton = new T.Skeleton(bones, mesh.skeleton.boneInverses);
  const mixer = new T.AnimationMixer(hips);
  const actions = new Map(
    clips.map((clip) => [clip.name, mixer.clipAction(clip)]),
  );
  const tail = hips.getObjectByName("Tail")!;
  let active: T.AnimationAction | undefined;
  let last = 0;
  return {
    skeleton,
    update(time: number, actor: Actor, anchor: T.Object3D) {
      const dt = Math.min(0.08, Math.max(0, time - last));
      last = time;
      const name =
        actor.boost > 0.2
          ? "Dash"
          : actor.jump > 0
            ? "Jump"
            : actor.calling
              ? "Call"
              : actor.eating
                ? "Graze"
                : actor.running
                  ? "Run"
                  : actor.moving
                    ? "Walk"
                    : "Idle";
      const next = actions.get(name)!;
      if (active !== next) {
        next.reset().play();
        next.time = time % next.getClip().duration;
        if (active)
          next.crossFadeFrom(active, name === "Dash" ? 0.065 : 0.15, false);
        active = next;
      }
      // Match the networked 700 ms leap, including a late first snapshot.
      if (name === "Dash") {
        next.paused = true;
        next.time = Math.max(0, 0.9 - actor.boost);
      }
      mixer.update(dt);
      hips.updateMatrixWorld(true);
      anchor.position.setFromMatrixPosition(tail.matrixWorld);
      skeleton.update();
      const bounce = name === "Run" ? 0.09 : name === "Walk" ? 0.035 : 0;
      return (
        bounce *
        Math.abs(Math.sin((2 * Math.PI * next.time) / next.getClip().duration))
      );
    },
  };
}
