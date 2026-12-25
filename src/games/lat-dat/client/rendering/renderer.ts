import { airways } from "./arena/airways";
import * as T from "three";
import type { Level } from "../../logic/levels/cloud-isle";
import type { View } from "../../logic/rules";
import { PART_INDEX } from "../../logic/ragdoll/anatomy";
import { readBody } from "../../logic/snapshot";
import { buildIslands } from "./arena/islands";
import { buildArchitecture } from "./arena/architecture";
import { buildFoliage } from "./arena/foliage";
import { buildDecor } from "./arena/decor";
import { buildSigns } from "./arena/signs";
import { buildLandmarks } from "./arena/landmarks";
import { buildSky } from "./arena/sky";
import { buildBackdrop } from "./arena/backdrop";
import type { Models } from "./assets/models";
import { buildProps } from "./props/props";
import { previewReach } from "./characters/doll/reach-preview";
import { buildDoll, type DollModel } from "./characters/doll/body";
import { buildEffects } from "./effects/effects";
import { buildLighting, SUN_DIRECTION } from "./lighting";
import { postProcessing } from "./post-processing";
import { nameplates } from "./nameplates";
import { freeze } from "./static-layer";
import { cameraRig } from "./camera-rig";
import { cameraObstacles } from "./camera-obstacles";
import { PRESETS, type Quality } from "./quality";

export type CameraAngles = { yaw: number; pitch: number };

function placeNode(node: T.Object3D, packed: readonly number[], index: number) {
  const p = readBody(packed, index);
  node.position.set(p.x, p.y, p.z);
  node.quaternion.set(p.qx, p.qy, p.qz, p.qw);
}

/** Owns the Three.js scene; only orders layers, camera, quality and per-frame updates from a view. */
/** `models` come from `loadModels` (assets/models.ts), awaited before the renderer is made. */
export function createRenderer(canvas: HTMLCanvasElement, level: Level, models: Models, initialQuality: Quality = "medium") {
  const { kit } = models;
  let quality = initialQuality;
  // The canvas only ever receives the final full-screen pass, so it needs no samples or depth.
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, PRESETS[quality].pixelRatio));
  renderer.shadowMap.enabled = true;
  // Plain PCF: soft shadows cost several extra taps per pixel for little visible gain here.
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;
  // Nearest first. Every surface is lit per pixel, so hiding what is behind saves far more than
  // Three's default order, which groups by material.
  renderer.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id);
  // Count every pass of a frame (shadows, scene, post), reset by hand in `render`.
  renderer.info.autoReset = false;

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(60, 1, 0.1, 600);
  const lighting = buildLighting(renderer, scene, { shadowSize: PRESETS[quality].shadowSize });
  const sky = buildSky(scene, SUN_DIRECTION,!!level.route);
  const breeze=level.route?airways(level):null;
  if(breeze) scene.add(breeze.group);
  const backdrop = buildBackdrop(kit);
  const islands = buildIslands(level, kit);
  const architecture = buildArchitecture(level, kit);
  const foliage = buildFoliage(level, kit);
  let decor = buildDecor(level, kit, PRESETS[quality].decor);
  const signs = buildSigns(level, kit);
  const landmarks = buildLandmarks(level);
  const props = buildProps(level, kit);
  const effects = buildEffects(level);
  scene.add(backdrop.group, islands.group, architecture.group, foliage.group, decor.group, signs.group, landmarks.group, props.group, effects.group);
  for (const layer of [backdrop, islands, architecture, foliage, signs]) freeze(layer.group);
  const post = postProcessing(renderer, scene, camera, PRESETS[quality]);
  const labels = nameplates(scene);
  const solids = cameraObstacles([islands.group, architecture.group, ...(level.route?[]:[signs.group])]);
  const rig = cameraRig(camera, solids, props.group);
  // Hide whole chunks only beyond opaque mist, including the camera boom on reversals.
  const chunks=level.route?[islands,foliage,signs,landmarks].flatMap(layer=>layer.group.children.map(node=>{
    const bounds=new T.Box3().setFromObject(node);
    return {node,min:bounds.min.z-184,max:bounds.max.z+184};
  })):[];
  const dolls = new Map<string, DollModel>();
  let clock = 0;
  const frameTimes: number[] = [];
  let stats = { fps: 0, calls: 0, triangles: 0 };

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    post.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    effects.setScale((h * renderer.getPixelRatio()) / (2 * Math.tan(T.MathUtils.degToRad(camera.fov) / 2)));
  }

  function applyQuality(next: Quality) {
    if (next === quality) return;
    const preset = PRESETS[next];
    const densityChanged = preset.decor !== PRESETS[quality].decor;
    quality = next;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, preset.pixelRatio));
    lighting.setShadowSize(preset.shadowSize);
    post.apply(preset);
    if (densityChanged) {
      scene.remove(decor.group);
      decor.dispose();
      decor = buildDecor(level, kit, preset.decor);
      scene.add(decor.group);
    }
    resize();
  }

  return {
    resize,
    setQuality: applyQuality,
    get quality() { return quality; },
    /** Last frame's cost and average FPS over the last 60 frames. */
    get stats() { return stats; },
    /** Draws one frame. `selfId` is followed by the camera and gets no name label. */
    render(view: View | null, selfId: string, look: CameraAngles, elapsed: number, pending?: readonly boolean[]) {
      const dt = Math.min(0.1, elapsed);
      clock += dt;
      renderer.info.reset();
      frameTimes.push(elapsed);
      if (frameTimes.length > 60) frameTimes.shift();
      decor.update(clock);
      if (view) {
        const own=view.racers.find(r=>r.id===selfId);
        const localZ=own?readBody(own.b,PART_INDEX.chest).z:camera.position.z;
        for(const chunk of chunks)chunk.node.visible=localZ>=chunk.min&&localZ<=chunk.max;
        props.nodes.forEach((node,i)=>{
          placeNode(node,view.props,i);
          node.visible=!level.route || Math.abs(node.position.z-localZ)<184;
          if(node.visible)node.updateMatrixWorld();
        });
        props.drawSails();
        const seen = new Set<string>();
        for (const racer of view.racers) {
          seen.add(racer.id);
          let doll = dolls.get(racer.id);
          if (!doll) {
            doll = buildDoll(racer.look, models.doll);
            dolls.set(racer.id, doll);
            scene.add(doll.root);
          }
          // A guest gets a new, usually equal, object with every snapshot.
          if (doll.root.userData.shown !== racer.look) {
            doll.root.userData.shown = racer.look;
            const key = JSON.stringify(racer.look);
            if (doll.root.userData.look !== key) { doll.setLook(racer.look); doll.root.userData.look = key; }
          }
          doll.parts.forEach((part, i) => placeNode(part, racer.b, i));
          if (pending && racer.id === selfId) previewReach(doll, look, pending);
          doll.update(dt);
          const head = readBody(racer.b, PART_INDEX.head);
          if (racer.id !== selfId) labels.place(racer.id, racer.name, head.x, head.y + 0.7, head.z);
          if (racer.id === selfId) {
            const chest = readBody(racer.b, PART_INDEX.chest);
            rig.update(chest, look.yaw, look.pitch, dt, racer.flying);
            if(breeze) signs.fade(camera,chest);
            breeze?.update(view.time,chest.z);
            landmarks.update(view.checkpoint, clock, camera, racer.visited, chest.z);
            lighting.follow(chest.x, chest.y, chest.z);
          }
        }
        for (const [id, doll] of dolls) if (!seen.has(id)) { scene.remove(doll.root); doll.dispose(); dolls.delete(id); }
        labels.keep(new Set([...seen].filter((id) => id !== selfId)));

        props.setPlate(view.plate);
        props.updateCrossings(view);

      }
      sky.update(dt, camera);
      effects.update(view, dt, camera, selfId);
      post.render(dt);
      const average = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
      stats = { fps: average > 0 ? Math.round(1 / average) : 0, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
    },
    dispose() {
      for (const doll of dolls.values()) doll.dispose();
      labels.dispose();
      breeze?.dispose();
      sky.dispose();
      backdrop.dispose();
      islands.dispose();
      architecture.dispose();
      foliage.dispose();
      decor.dispose();
      signs.dispose();
      landmarks.dispose();
      props.dispose();
      effects.dispose();
      post.dispose();
      lighting.dispose();
      renderer.dispose();
    },
  };
}
