import * as T from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { loungeRoom } from "./arena/lounge-room";
import { loungeAvatar } from "./characters/hunter/lounge-avatar";
import { firstPerson } from "./characters/hunter/bow";
import { rangerArrow } from "./characters/hunter/archery";
import { loungeFree } from "../../logic/lounge-world";
import { seasons } from "./arena/seasons";
import type { LoungeActor, LoungeInput } from "../../logic/lounge";
import type { RoomMember } from "@/core/room/room";

export function loungeScene(
  canvas: HTMLCanvasElement,
  onError: (s: string) => void,
) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true });
  gl.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  scene.background = new T.Color(seasons.oak.sky);
  scene.fog = new T.Fog(seasons.oak.sky, 30, 70);
  const camp = loungeRoom();
  scene.add(camp.group, new T.HemisphereLight(0xe5f6ff, 0x788548, 2));
  const sun = new T.DirectionalLight(seasons.oak.sun, 2.5);
  sun.position.set(-15, 24, 10);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -28,
    right: 28,
    top: 28,
    bottom: -28,
    far: 90,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.04;
  scene.add(sun);
  camp.group.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  const camera = new T.PerspectiveCamera(65, 1, 0.04, 100),
    lens = new T.PerspectiveCamera(65, 1, 0.04, 4);
  const overlay = new T.Scene(),
    bow = firstPerson();
  overlay.add(bow.group, new T.HemisphereLight(0xfff2d3, 0x667b3a, 2));
  const avatars = new Map<string, ReturnType<typeof loungeAvatar>>();
  const shots = new Map<string, number>();
  const arrows: { mesh: T.Mesh; velocity: T.Vector3; age: number }[] = [];
  let assets: { hunter: GLTF; deer: GLTF } | undefined,
    disposed = false;
  function disposeObject(obj: T.Object3D) {
    const geometries = new Set<T.BufferGeometry>(),
      materials = new Set<T.Material>(),
      textures = new Set<T.Texture>();
    obj.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Sprite) {
        if (o instanceof T.Mesh) geometries.add(o.geometry);
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          materials.add(m);
          if ("map" in m && m.map) textures.add(m.map as T.Texture);
        }
      }
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  }
  const loader = new GLTFLoader();
  void Promise.all([
    loader.loadAsync("/games/mist-herd/hunter.glb"),
    loader.loadAsync("/games/mist-herd/fawn.glb"),
  ])
    .then(([hunter, deer]) => {
      if (disposed) {
        disposeObject(hunter.scene);
        disposeObject(deer.scene);
        return;
      }
      assets = { hunter, deer };
    })
    .catch(() => {
      if (!disposed)
        onError(
          "Chưa tải được model nhân vật. Kiểm tra kết nối rồi vào lại sảnh.",
        );
    });
  return {
    draw(
      actors: LoungeActor[],
      members: RoomMember[],
      id: string,
      look: Pick<LoungeInput, "yaw" | "pitch">,
      t: number,
      dt: number,
      zoom: number,
    ) {
      const width = canvas.clientWidth,
        height = canvas.clientHeight;
      if (
        canvas.width !== Math.round(width * gl.getPixelRatio()) ||
        canvas.height !== Math.round(height * gl.getPixelRatio())
      )
        gl.setSize(width, height, false);
      camera.aspect = lens.aspect = width / Math.max(1, height);
      lens.updateProjectionMatrix();
      const me = actors.find((a) => a.id === id);
      const yaw = look.yaw,
        pitch = look.pitch;
      if (me?.role === "hunter") {
        camera.position.set(me.x, 1.53, me.z);
        camera.rotation.set(pitch, -yaw, 0, "YXZ");
        camera.fov = me.action === "look" ? 65 / zoom : 65;
      } else {
        const elev = T.MathUtils.clamp(0.29 - pitch, 0.04, 0.89);
        let back = 5.2 * Math.cos(elev);
        if (me)
          while (
            back > 0.4 &&
            !loungeFree(
              me.x - Math.sin(yaw) * back,
              me.z + Math.cos(yaw) * back,
            )
          )
            back -= 0.1;
        const focus = 1.28;
        camera.position.set(
          (me?.x ?? 0) - Math.sin(yaw) * back,
          Math.min(3.76, focus + 0.44 + back * Math.tan(elev)),
          (me?.z ?? 5) + Math.cos(yaw) * back,
        );
        camera.rotation.set(
          -Math.atan2(camera.position.y - focus, back + 0.88),
          -yaw,
          0,
          "YXZ",
        );
        camera.fov = 65;
      }
      camera.updateProjectionMatrix();
      camp.animate(t);
      for (const [key, avatar] of avatars)
        if (!actors.some((a) => a.id === key)) {
          scene.remove(avatar.group);
          avatar.dispose();
          avatars.delete(key);
          shots.delete(key);
        }
      for (const a of actors) {
        let avatar = avatars.get(a.id);
        if (!avatar && assets) {
          avatar = loungeAvatar(
            members.find((m) => m.id === a.id)?.name ?? "",
            assets,
          );
          avatars.set(a.id, avatar);
          avatar.group.position.set(a.x, 0, a.z);
          scene.add(avatar.group);
        }
        if (avatar) {
          avatar.update(a, dt);
          avatar.group.visible = a.id !== id || a.role !== "hunter";
        }
        if (shots.has(a.id) && a.shot > shots.get(a.id)!) {
          const mesh = rangerArrow();
          mesh.position.set(a.x, 1.53, a.z);
          const direction = new T.Vector3(
            Math.sin(a.yaw) * Math.cos(a.pitch),
            Math.sin(a.pitch),
            -Math.cos(a.yaw) * Math.cos(a.pitch),
          );
          mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), direction);
          scene.add(mesh);
          arrows.push({ mesh, velocity: direction.multiplyScalar(25), age: 0 });
        }
        shots.set(a.id, a.shot);
      }
      for (let i = arrows.length - 1; i >= 0; i--) {
        const arrow = arrows[i];
        arrow.age += dt;
        arrow.mesh.position.addScaledVector(arrow.velocity, dt);
        if (arrow.age > 2 || arrow.mesh.position.y < 0.1) {
          scene.remove(arrow.mesh);
          disposeObject(arrow.mesh);
          arrows.splice(i, 1);
        }
      }
      gl.autoClear = true;
      gl.render(scene, camera);
      if (me?.role === "hunter" && me.action !== "look") {
        bow.animate(t, me.action === "draw", me.cool === 0, {
          standing: 1,
          gait: Number(me.moving),
          phase: t * (me.running ? 13 : 8),
          aspect: camera.aspect,
          recoil: 0,
        });
        gl.autoClear = false;
        gl.clearDepth();
        gl.render(overlay, lens);
      }
    },
    dispose() {
      disposed = true;
      avatars.forEach((a) => {
        scene.remove(a.group);
        a.dispose();
      });
      disposeObject(scene);
      disposeObject(overlay);
      if (assets) {
        disposeObject(assets.hunter.scene);
        disposeObject(assets.deer.scene);
      }
      gl.dispose();
    },
  };
}
