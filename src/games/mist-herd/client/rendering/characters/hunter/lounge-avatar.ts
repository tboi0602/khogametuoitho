import * as T from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { ranger } from "./ranger";
import type { LoungeActor } from "../../../../logic/lounge";
import type { View } from "../../../../logic/rules";

export function loungeActorView(a: LoungeActor): View["actors"][number] {
  return {
    x: a.x,
    z: a.z,
    yaw: a.yaw,
    alive: true,
    moving: a.moving,
    running: a.running,
    jump: Math.max(0, (a.jump - 0.25) / 0.7),
    eating: a.eating,
    hungry: false,
    calling: a.call > 1,
    boost: Math.max(0, a.dash - 6.1),
    spirit: false,
    strike: false,
    action: a.action,
    pitch: a.pitch,
  };
}
export function loungeAvatar(
  name: string,
  assets: { hunter: GLTF; deer: GLTF },
) {
  const group = new T.Group(),
    human = ranger(assets.hunter),
    fawn = clone(assets.deer.scene);
  const mixer = new T.AnimationMixer(fawn);
  const actions = new Map(
    assets.deer.animations.map((clip) => [clip.name, mixer.clipAction(clip)]),
  );
  let active: T.AnimationAction | undefined;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext("2d")!;
  ctx.font = "800 34px system-ui, sans-serif";
  const textWidth = Math.min(440, Math.ceil(ctx.measureText(name).width));
  const pillW = Math.max(110, textWidth + 56);
  const pillH = 62;
  const pillX = (canvas.width - pillW) / 2;
  const pillY = (canvas.height - pillH) / 2;
  ctx.fillStyle = "rgba(19, 89, 56, 0.9)";
  ctx.strokeStyle = "#7ef2ad";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, 31);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#e9fff2";
  ctx.fillText(name, 256, 49, 440);
  const texture = new T.CanvasTexture(canvas),
    labelMat = new T.SpriteMaterial({ map: texture, depthTest: false });
  const label = new T.Sprite(labelMat);
  label.position.y = 1.95;
  label.scale.set(2.5, 0.47, 1);
  label.renderOrder = 2;
  group.add(human.model, fawn, label);
  group.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.castShadow = true;
      o.frustumCulled = false;
    }
  });
  return {
    group,
    update(a: LoungeActor, dt: number) {
      const p = loungeActorView(a),
        hunter = a.role === "hunter";
      human.model.visible = hunter;
      fawn.visible = !hunter;
      label.position.y = hunter ? 2.45 : 1.95;
      group.rotation.y = -a.yaw;
      if (hunter) human.update(p, dt);
      else {
        const name =
          p.boost > 0.2
            ? "Dash"
            : p.jump > 0
              ? "Jump"
              : p.calling
                ? "Call"
                : p.eating
                  ? "Graze"
                  : p.running
                    ? "Run"
                    : p.moving
                      ? "Walk"
                      : "Idle";
        const next = actions.get(name)!;
        if (next !== active) {
          next.reset().play();
          active?.crossFadeTo(next, 0.15, false);
          active = next;
        }
        mixer.update(dt);
      }
      const lift = hunter ? 0 : 4.2 * p.jump * (1 - p.jump);
      group.position.lerp(
        new T.Vector3(a.x, lift, a.z),
        1 - Math.exp(-dt * 18),
      );
    },
    dispose() {
      human.dispose();
      mixer.stopAllAction();
      mixer.uncacheRoot(fawn);
      texture.dispose();
      labelMat.dispose();
      fawn.traverse((o) => {
        if (o instanceof T.SkinnedMesh) o.skeleton.dispose();
      });
    },
  };
}
