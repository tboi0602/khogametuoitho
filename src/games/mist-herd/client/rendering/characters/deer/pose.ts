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
  const neck = hips.getObjectByName("Neck");
  const head = hips.getObjectByName("Head");
  let active: T.AnimationAction | undefined;
  let last = 0;
  let lookPitch = 0;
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
              ? "Run"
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
      if (head) head.rotation.z = actor.calling ? Math.sin(time * 12) * 0.22 : 0;
      const targetPitch = actor.eating
        ? 0
        : T.MathUtils.clamp(actor.pitch ?? 0, -0.65, 0.65);
      lookPitch += (targetPitch - lookPitch) * (1 - Math.exp(-12 * dt));
      if (neck) neck.rotation.x -= lookPitch * 0.42;
      if (head) head.rotation.x -= lookPitch * 0.58;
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
