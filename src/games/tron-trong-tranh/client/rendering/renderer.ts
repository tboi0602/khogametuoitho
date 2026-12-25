import type { MapId } from "../../logic/maps/catalog";
import { populateLandscape } from "./arena/landscape";
import { dollCamera, cameraReach } from "./camera-clearance";
import { cameraBoom } from "./camera-boom";
import { lobby } from "./arena/lobby";
import { adaptiveRatio, viewport } from "./resolution";
import { pbrController } from "./arena/surfaces/pbr-loader";
import {
  qualityPreference,
  type QualityMode,
  type QualityTier,
} from "./quality/tiers";
import { resolveQualityTier } from "./quality/detect";
import { surfaceSampler } from "../painting/surface-sampler";
import { paintMarks } from "./effects/paint-marks";
import { paintBurst } from "./effects/paint-burst";

import { shapes } from "./characters/paper-doll/surface";
import * as T from "three";
import { hunter } from "./characters/hunter/body";
import { heldRifle } from "./characters/hunter/paint-rifle";
import { lightArena } from "./arena/lighting";
import { postProcessing } from "./post-processing";
import { makeDoll } from "./characters/paper-doll/body";
import { forward, origin, practiceTarget } from "../../logic/sight";
import { activePose } from "../../logic/doll";
import { nameplates } from "./nameplates";

import { colors, blank, uniform } from "../../logic/paint/skin";
import type { View } from "../../logic/rules";

export type LoadProgress = {
  percent: number;
  label: string;
  ready: boolean;
};

const yieldFrame = () =>
  new Promise<void>((r) =>
    typeof requestAnimationFrame === "function"
      ? requestAnimationFrame(() => r())
      : setTimeout(r, 0),
  );

export function stage(
  canvas: HTMLCanvasElement,
  mapId: MapId = "mansion",
  loungeOnly = false,
) {
  const gl = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  let qMode: QualityMode = qualityPreference();
  let qTier: QualityTier = resolveQualityTier(qMode, gl);
  const ratio = adaptiveRatio(qTier),
    resize = viewport();
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(69, 1, 0.025, 90);
  scene.background = new T.Color(colors[1]);
  const hall = lobby(),
    arena = new T.Group();
  scene.add(hall.group, arena);
  const room = new T.Group();
  const pbr = pbrController(room, gl.capabilities.getMaxAnisotropy());
  let roomBuilt = loungeOnly;
  let pbrLoaded = loungeOnly;
  let disposed = false;
  const marks = paintMarks(room);
  scene.add(marks.group);
  const burst = paintBurst();
  scene.add(burst.spray);
  const models = shapes();
  // Build standing + running meshes up front so first movement never hitches.
  models.get(0);
  models.run(false);
  models.run(true);
  const seeker = hunter();
  const held = heldRifle();
  const handheld = held.group;
  camera.add(handheld);
  scene.add(camera);
  const lighting = lightArena(scene, arena, gl, mapId, qTier);
  // Static geometry shadows only update on demand (grid move / GLB load / seeker motion)
  gl.shadowMap.autoUpdate = false;
  gl.shadowMap.needsUpdate = true;
  const post = postProcessing(gl, scene, camera, qTier, qMode !== "auto");
  arena.add(room);
  scene.add(seeker.group);
  const arenaLabels = nameplates(arena);

  /** Pre-upload every material texture to GPU VRAM so turning the camera never hitches. */
  function uploadSceneTextures() {
    const uploaded = new Set<T.Texture>();
    scene.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        for (const val of Object.values(m)) {
          if (val instanceof T.Texture && !uploaded.has(val)) {
            uploaded.add(val);
            gl.initTexture(val);
          }
        }
      }
    });
  }

  /**
   * Preloads map geometry, instanced GLB models, tier-sized WebP PBR textures,
   * GPU textures, WebGL shaders and initial shadow map BEFORE gameplay unpauses.
   */
  async function warmup(onProgress?: (state: LoadProgress) => void) {
    const report = (percent: number, label: string, ready = false) => {
      if (!disposed) onProgress?.({ percent, label, ready });
    };
    if (loungeOnly) {
      report(100, "Sẵn sàng", true);
      return;
    }

    // Preload the 24-pose wheel sprite sheet so holding R shows thumbnails immediately on frame 1
    if (typeof Image !== "undefined") {
      const sheet = new Image();
      sheet.src = "/games/tron-trong-tranh/poses.webp";
    }
    report(5, "Đang dựng kiến trúc bản đồ…");
    await yieldFrame();
    if (disposed) return;

    if (!roomBuilt) {
      populateLandscape(room, mapId);
      roomBuilt = true;
    }
    report(16, "Đang tải mô hình 3D…");
    await yieldFrame();
    if (disposed) return;

    // 1. Wait for all instanced GLB models with incremental progress (16% -> 54%)
    const propTotal = (room.userData.propTotal as number | undefined) ?? 0;
    const propDone = (room.userData.propLoaded as number | undefined) ?? 0;
    if (propTotal > 0) {
      report(
        16 + Math.round((propDone / propTotal) * 38),
        `Đang tải mô hình 3D (${propDone}/${propTotal})…`,
      );
      room.userData.onPropProgress = (loaded: number, total: number) => {
        report(
          16 + Math.round((loaded / Math.max(1, total)) * 38),
          `Đang tải mô hình 3D (${loaded}/${total})…`,
        );
      };
    }
    if (room.userData.ready instanceof Promise) {
      await room.userData.ready;
    }
    if (disposed) return;

    // 2. Load all tier-sized WebP PBR textures before entering gameplay (54% -> 86%)
    report(54, "Đang tải chất liệu bề mặt PBR…");
    pbrLoaded = true;
    await pbr.apply(
      qTier,
      (loaded, total) => {
        report(
          54 + Math.round((loaded / Math.max(1, total)) * 32),
          `Đang tải chất liệu PBR (${loaded}/${total})…`,
        );
      },
      true,
    );
    if (disposed) return;

    // 3. Upload all textures to VRAM, compile WebGL shaders, warm up EffectComposer/GTAO
    //    and pre-bake the initial shadow map at the spawn location so 00:01 -> Mansion has ZERO freeze!
    report(90, "Đang tối ưu GPU & biên dịch shader…");
    await yieldFrame();
    if (disposed) return;

    const w = canvas.clientWidth || 1280;
    const h = canvas.clientHeight || 720;
    const density = ratio(performance.now(), w, h);
    resize(gl, camera, w, h, density);

    const prevHall = hall.group.visible;
    const prevArena = arena.visible;
    const prevSeeker = seeker.group.visible;
    const prevPractice = practice.group.visible;

    // Temporarily place the practice doll inside the arena with active contactShadow so both
    // the porcelain shader and contactShadow shader compile during Loading instead of at 00:01!
    practice.update({ ...practiceTarget, mapId, x: 0, y: 0, z: -4.4, pose: 0, turn: 0 }, uniform(7), false);

    hall.group.visible = false;
    arena.visible = true;
    seeker.group.visible = true;
    practice.group.visible = true;
    camera.position.set(0, 1.85, -1.6);
    camera.lookAt(0, 1.1, -5.0);
    lighting.update(camera);

    uploadSceneTextures();
    // Use synchronous gl.compile() behind LoadingOverlay instead of gl.compileAsync()
    // because Three.js r180's compileAsync polling timer crashes on `currentProgram.isReady()`
    // if React StrictMode disposes/re-mounts or a scene contains uninitialized materials.
    gl.compile(scene, camera);
    if (disposed) return;

    // Run ONE full post-processed frame (including GTAOPass Normal/Depth G-buffer & OutputPass
    // on High tier!) AND initial shadow map bake while still hidden behind LoadingOverlay!
    gl.shadowMap.needsUpdate = true;
    post.render(w, h, density, mapId, false);
    room.userData.refreshShadow = false;

    // Also pre-compile Lobby shaders so starting in Lobby is instant
    hall.group.visible = true;
    arena.visible = false;
    seeker.group.visible = false;
    practice.update(practiceTarget, uniform(7), false);
    practice.group.visible = false;
    post.render(w, h, density, undefined, true);

    hall.group.visible = prevHall;
    arena.visible = prevArena;
    seeker.group.visible = prevSeeker;
    practice.group.visible = prevPractice;

    report(100, "Sẵn sàng vào trận!", true);
  }

  async function setQuality(
    mode: QualityMode,
    onProgress?: (state: LoadProgress) => void,
  ): Promise<QualityTier> {
    qMode = mode;
    qTier = resolveQualityTier(mode, gl);
    ratio.setTier(qTier);
    lighting.setQuality(qTier);
    post.setQuality(qTier, mode !== "auto");
    if (!loungeOnly && pbrLoaded) {
      onProgress?.({ percent: 25, label: "Đang đổi chất liệu đồ họa…", ready: false });
      await pbr.apply(
        qTier,
        (loaded, total) => {
          onProgress?.({
            percent: 25 + Math.round((loaded / Math.max(1, total)) * 65),
            label: `Đang nạp chất liệu (${loaded}/${total})…`,
            ready: false,
          });
        },
        true,
      );
      if (!disposed) {
        uploadSceneTextures();
        gl.shadowMap.needsUpdate = true;
        // Pre-warm EffectComposer / GTAOPass immediately when switching to High tier
        const w = canvas.clientWidth || 1280;
        const h = canvas.clientHeight || 720;
        const density = ratio(performance.now(), w, h);
        resize(gl, camera, w, h, density);
        if (arena.visible) post.render(w, h, density, mapId, false);
      }
      onProgress?.({ percent: 100, label: "Hoàn tất!", ready: true });
    } else {
      gl.shadowMap.needsUpdate = true;
    }
    return qTier;
  }

  const partners = new Map<string, ReturnType<typeof hunter>>();
  function partnerFor(id: string) {
    let model = partners.get(id);
    if (!model) {
      model = hunter();
      partners.set(id, model);
      scene.add(model.group);
    }
    return model;
  }
  const figures = new Map<string, ReturnType<typeof makeDoll>>();
  function figureFor(id: string) {
    let figure = figures.get(id);
    if (!figure) {
      figure = makeDoll(models);
      figures.set(id, figure);
      scene.add(figure.group);
    }
    return figure;
  }
  const practice = makeDoll(models);
  practice.update(practiceTarget, uniform(7), false);
  scene.add(practice.group);
  const sampler = surfaceSampler(canvas, gl, scene, camera, figures, mapId);
  const extend = cameraBoom();
  const tmpBack = new T.Vector3();
  let lastHits = -1;
  let lastShadowRefresh = 0;

  function draw(
    v: View,
    id: string,
    skins: Map<string, string>,
    look: {
      yaw: number;
      pitch: number;
      zoom: number;
      focus: number;
      outline: boolean;
      replay: boolean;
      third: boolean;
      painting: boolean;
      kick: number;
      watch?: string;
    },
  ) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const nowMs = performance.now();
    const density = ratio(nowMs, w, h);
    resize(gl, camera, w, h, density);
    const reveal = v.phase === "reveal" || v.phase === "end";
    const me = v.dolls.find((d) => d.id === id);
    const lobbyMe = v.lobby.find((p) => p.id === id);
    const training = v.phase === "hide" && !!lobbyMe;
    const atGate = v.phase === "lobby" || v.phase === "portal" || (training && look.painting);
    sampler.setPose(me ? activePose(me) : (lobbyMe?.pose ?? 0), !atGate);
    const watched =
      !reveal && look.watch
        ? v.dolls.find((d) => d.id === look.watch)
        : undefined;
    const subject = reveal
      ? v.dolls[look.focus % v.dolls.length]
      : (watched ?? me);
    const viewingHunter =
      !watched && v.phase === "seek" && (id === v.seeker || me?.caught);
    practice.group.visible = training && !look.painting;
    handheld.visible = false;
    seeker.group.visible = v.phase === "seek" && !viewingHunter;
    const activeArenaLabels = new Set<string>();
    if (seeker.group.visible) {
      seeker.update(v.eye, skins.get(v.seeker) ?? blank);
      if (v.seeker !== id) {
        activeArenaLabels.add(v.seeker);
        arenaLabels.update(
          v.seeker,
          "Người tìm",
          v.eye.x,
          (v.eye.y ?? 0) + (v.eye.prone ? 0.65 : v.eye.crouch ? 1.25 : 1.78),
          v.eye.z,
          true,
          true,
        );
      }
    }
    // Other seekers (extra hunters, or hiders recruited in Increasing Oni).
    for (const model of partners.values()) model.group.visible = false;
    if (v.phase === "seek")
      for (const o of v.others) {
        const model = partnerFor(o.id);
        model.group.visible = true;
        model.update(o.eye, skins.get(o.id) ?? blank);
        if (o.id !== id) {
          activeArenaLabels.add(o.id);
          arenaLabels.update(
            o.id,
            "Người tìm",
            o.eye.x,
            (o.eye.y ?? 0) + (o.eye.prone ? 0.65 : o.eye.crouch ? 1.25 : 1.78),
            o.eye.z,
            true,
            true,
          );
        }
      }
    arenaLabels.hideUnused(activeArenaLabels);
    for (const figure of figures.values()) figure.group.visible = false;
    hall.group.visible = atGate || practice.group.visible;
    arena.visible = !hall.group.visible;
    if (hall.group.visible) {
      seeker.group.visible = false;
      hall.update(v, id, camera, look, figureFor, seeker, skins);
      if (atGate) {
        // Lobby skips heavy arena GTAO & per-frame shadow rebuilds for 60+ FPS rotation
        post.render(w, h, density, undefined, true);
        return;
      }
    }
    if (!loungeOnly && !roomBuilt) {
      populateLandscape(room, mapId);
      roomBuilt = true;
    }
    if (!loungeOnly && !pbrLoaded) {
      pbrLoaded = true;
      void pbr.apply(qTier);
    }
    for (const d of v.dolls) {
      if (d.mark) {
        const hit = marks.stamp(d.id, d.mark, () =>
          figureFor(d.id).palette(skins.get(d.id) ?? blank, activePose(d)),
        );
        if (hit) burst.impact(hit, look.kick);
      }
      if (d.caught && !reveal) continue;
      const figure = figureFor(d.id);
      figure.group.visible = true;
      figure.update(
        { ...d, mapId },
        skins.get(d.id) ?? blank,
        reveal && look.outline && subject === d,
        v.phase === "hide" && !look.painting,
      );
    }
    if (viewingHunter || !subject || (reveal && look.replay && subject.peek)) {
      const local =
        (viewingHunter && id === v.seeker) || practice.group.visible;
      const eye =
        reveal && subject?.peek
          ? subject.peek
          : local
            ? {
                ...v.eye,
                ...(training && lobbyMe && { x: lobbyMe.x, z: lobbyMe.z, steps: lobbyMe.steps, running: lobbyMe.running }),
                yaw: look.yaw, pitch: look.pitch, third: look.third,
              }
            : v.eye;
      const dir = forward(eye),
        o = origin(eye);
      const back = { x: -dir.x, y: -dir.y, z: -dir.z };
      const reach = eye.third
        ? Math.max(
            0,
            Math.min(
              eye.prone ? 2.25 : 3.55,
              practice.group.visible ? 3.55 : cameraReach(o, back, mapId),
            ),
          )
        : 0;
      const boom = extend(eye.third ? "hunter" : "first", reach, nowMs);
      camera.position
        .set(o.x, o.y, o.z)
        .addScaledVector(tmpBack.set(back.x, back.y, back.z), boom);
      camera.lookAt(o.x + dir.x, o.y + dir.y, o.z + dir.z);
      seeker.group.visible = boom > (eye.prone ? 0.98 : 0.62);
      if (seeker.group.visible)
        seeker.update(eye, skins.get(v.seeker) ?? blank);
      handheld.visible = !seeker.group.visible;
      held.kick(Math.min(1, Math.max(0, look.kick - nowMs) / 135));
    } else {
      const { center, back, reach } = dollCamera({ ...subject, mapId }, look);
      const distance = look.painting
        ? reach
        : extend("doll:" + subject.id, reach, nowMs);
      camera.position.set(
        center.x + back.x * distance,
        center.y + back.y * distance,
        center.z + back.z * distance,
      );
      camera.lookAt(center.x - back.x, center.y - back.y, center.z - back.z);
    }
    burst.update(
      camera,
      practice.group.visible ? hall.group : room,
      look.kick,
      nowMs,
    );
    const shadowMoved = lighting.update(camera);
    // All arena walls & dolls are static shadow-wise (dolls use contactShadow).
    // Only refresh directional shadow map when grid shifts, a GLB finishes loading,
    // or a 3rd-person seeker is actually visible (throttled to ~12 Hz).
    let hasVisibleSeeker = seeker.group.visible;
    if (!hasVisibleSeeker) {
      for (const m of partners.values()) {
        if (m.group.visible) {
          hasVisibleSeeker = true;
          break;
        }
      }
    }
    if (
      shadowMoved ||
      lastHits !== v.hits ||
      (room.userData.refreshShadow && nowMs - lastShadowRefresh > 150) ||
      (hasVisibleSeeker && nowMs - lastShadowRefresh > 85)
    ) {
      gl.shadowMap.needsUpdate = true;
      room.userData.refreshShadow = false;
      lastShadowRefresh = nowMs;
    }
    lastHits = v.hits;
    post.render(w, h, density, arena.visible ? mapId : undefined);
  }

  function dispose() {
    disposed = true;
    room.userData.disposeProps?.();
    handheld.userData.dispose?.();
    const released = new Set<T.Material>();
    scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.LineSegments) {
        o.geometry.dispose();
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          if (released.has(m)) continue;
          released.add(m);
          for (const value of Object.values(m))
            if (value instanceof T.Texture) value.dispose();
          m.dispose();
        }
      }
    });

    seeker.dispose();
    arenaLabels.dispose();
    for (const model of partners.values()) model.dispose();
    hall.dispose?.();
    models.dispose();
    burst.spray.dispose();
    pbr.dispose();
    lighting.dispose();
    post.dispose();
    sampler.dispose();
    gl.dispose();
  }

  return {
    draw,
    warmup,
    setQuality,
    qualityTier: () => qTier,
    brushDiameter: sampler.brushDiameter,
    pick: sampler.pick,
    contact: sampler.contact,
    dispose,
  };
}
