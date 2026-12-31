import * as T from "three";
import { PART_INDEX } from "../../logic/ragdoll/anatomy";
import { readBody } from "../../logic/snapshot";
import type { Arena } from "../../logic/solo/maps/arena";
import type { SoloView } from "../../logic/solo/snapshot";
import { buildDoll, type DollModel } from "./characters/doll/body";
import { dollVisibility } from "./characters/doll/visibility";
import { coopPose } from "./characters/doll/coop-pose";
import type { DollMesh } from "./characters/doll/doll-mesh";
import { disposeTree } from "./characters/doll/material";
import { cameraRig, type CameraView } from "./camera-rig";
import { trainCamera, type FlightInput } from "./train-camera";
import { cameraObstacles } from "./camera-obstacles";
import { obstacleIndex } from "./obstacle-index";
import { createStage, placeNode } from "./stage";
import { PRESETS, type Quality } from "./quality";
import { postProcessing } from "./post-processing";
import { feedback } from "./effects/solo-feedback";
import { arenaLayers } from "./arena/solo/arena";
import { dollPortraits } from "./characters/doll/portraits";
import { dropLayer } from "./weapons/solo-drops";

export function soloRenderer(
  canvas: HTMLCanvasElement,
  overlay: HTMLCanvasElement,
  arena: Arena,
  mesh: DollMesh,
  quality: Quality,
) {
  const { scene, renderer, camera, lighting, sky } = createStage(canvas, quality);
  const level = arenaLayers(arena),
    items = dropLayer(arena);
  scene.add(level.group, level.moving, items.group);
  sky.setDetail(PRESETS[quality].decor);
  if (arena.id === "bomb-tag") {
    scene.fog = new T.FogExp2("#bceaff", 0.009);
    scene.add(new T.HemisphereLight("#fff9ea", "#ffdab6", 0.78));
  }
  const post = postProcessing(renderer, scene, camera, quality);
  const solid = obstacleIndex(cameraObstacles([level.solid]));
  const bush = obstacleIndex(cameraObstacles([level.bush]));
  const rig = cameraRig(camera, solid, level.moving);
  const trainView = arena.id === "coal-express" ? trainCamera(camera) : null;
  const effects = feedback(overlay, camera, solid, bush, level.moving, arena);
  const portraits = dollPortraits(renderer, mesh);
  const dolls = new Map<string, DollModel>();
  const visibility = dollVisibility();
  const times: number[] = [];
  const stats = { fps: 0, calls: 0, triangles: 0, quality };
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    post.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const ratio = renderer.getPixelRatio();
    overlay.width = w * ratio;
    overlay.height = h * ratio;
    overlay.getContext("2d")!.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  return {
    stats,
    portraits,
    resize,
    setCameraView(view: CameraView) {
      rig.setView(view);
    },
    cameraView: () => rig.view(),
    setQuality(next: Quality) {
      stats.quality = next;
      const preset = PRESETS[next];
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, preset.pixelRatio));
      lighting.setShadowSize(preset.shadowSize);
      sky.setDetail(preset.decor);
      post.apply(next);
      resize();
    },
    render(v: SoloView, self: string, look: { yaw: number; pitch: number }, elapsed: number, flight?: FlightInput) {
      const dt = Math.min(0.1, elapsed);
      renderer.info.reset();
      level.advance?.(v.seconds, dt);
      items.update(v);
      level.moving.children.forEach((bridge, i) => placeNode(bridge, v.bridges, i));
      level.moving.updateMatrixWorld();
      if (v.orchard) level.syncOrchard?.(v.orchard, v.seconds, v.fighters);
      if (v.bombTag) level.syncBombTag?.(v.bombTag, v.fighters, v.seconds);
      const visible = v.fighters.filter((f) => (!f.out && f.b.length) || f.out?.cell !== undefined);
      // A hidden or respawning player keeps the same rig and GPU buffers.
      // Only release them if that player actually leaves the roster.
      for (const [id, doll] of dolls) {
        if (!v.scores.some((p) => p.id === id)) {
          scene.remove(doll.root);
          doll.dispose();
          dolls.delete(id);
        } else if (!visible.some((f) => f.id === id)) doll.root.visible = false;
      }
      for (const f of visible) {
        let doll = dolls.get(f.id);
        const look = v.scores.find((p) => p.id === f.id)!.look;
        const key = JSON.stringify(look);
        if (!doll) {
          doll = buildDoll(look, mesh);
          dolls.set(f.id, doll);
          scene.add(doll.root);
          doll.root.userData.look = key;
        }
        if (doll.root.userData.look !== key) {
          doll.setLook(look);
          doll.root.userData.look = key;
        }
        if (f.out?.cell !== undefined) coopPose(doll.parts, f.out.cell, v.seconds - (f.out.at ?? 0));
      }
      const local = visible.find((f) => f.id === self);
      const subject = trainView ? local : local ?? visible.find((f) => !f.out) ?? visible[0];
      const truckCutscene = v.museum?.escapePhase === "driving" && !!arena.museum;
      let cameraBoom = 6.25;
      let subjectCaptive = false;
      if (truckCutscene && arena.museum && v.museum) {
        // Short cinematic getaway shot from the museum courtyard watching the Getaway Truck speed down the avenue!
        const t = arena.museum.truck;
        const focusX = Math.min(54, v.museum.truckX + 1.2);
        camera.position.set(-2.6 + Math.min(8, v.museum.truckX * 0.14), 3.8, arena.museum.halfD + 3.2);
        camera.lookAt(focusX, 1.75, t.z);
        lighting.follow(focusX, 1.75, t.z);
      } else if (trainView && !local) {
        trainView.fly(look, flight, dt);
        lighting.follow(camera.position.x, 0, camera.position.z);
      } else if (subject) {
        const captive = subject.out?.cell !== undefined;
        subjectCaptive = captive;
        const p = captive ? dolls.get(subject.id)!.parts[PART_INDEX.chest].position : readBody(subject.b, PART_INDEX.chest);
        if (trainView?.track(p)) rig.reset();
        // Keep the character dead-center horizontally; vertical offset matches CAMERA_AIM_HEIGHT (0.14 + 0.55 = 0.69).
        cameraBoom = rig.update(
          { x: p.x, y: captive ? 1.08 : p.y + 0.14, z: p.z },
          captive ? 0 : look.yaw,
          captive ? -0.16 : look.pitch,
          dt,
        );
        level.coopCamera?.(camera.position, p);
        lighting.follow(p.x, p.y, p.z);
      }
      const shadows = lighting.prepareShadows(elapsed, stats.quality === "high" ? 60 : 30);
      visibility.update(camera, shadows);
      if (v.museum) level.syncMuseum?.(v.museum, v, visibility, mesh, dt);
      for (const f of visible) {
        const doll = dolls.get(f.id)!;
        const poseDt = doll.root.visible ? dt : 0;
        const insideTruck = v.museum?.escapePhase === "driving" && v.museum.escapeBy === f.id;
        const hiddenInFirstPerson = f === subject && !subjectCaptive && cameraBoom < 0.45;
        doll.root.visible =
          !insideTruck && !hiddenInFirstPerson && (f === subject || f.out?.cell !== undefined || visibility.needsPose(f.b));
        if (!doll.root.visible) continue;
        if (f.out?.cell === undefined) doll.parts.forEach((part, i) => placeNode(part, f.b, i));
        doll.update(poseDt, f);
      }
      effects(v, self, dt);
      sky.update(dt, camera);
      post.render(dt, elapsed);
      times.push(elapsed);
      if (times.length > 60) times.shift();
      stats.fps = Math.round(
        times.length /
          Math.max(
            0.001,
            times.reduce((a, b) => a + b, 0),
          ),
      );
      stats.calls = renderer.info.render.calls;
      stats.triangles = renderer.info.render.triangles;
    },
    dispose() {
      for (const d of dolls.values()) d.dispose();
      level.release?.();
      disposeTree(level.group);
      disposeTree(level.moving);
      items.dispose();
      sky.dispose();
      post.dispose();
      lighting.dispose();
      renderer.dispose();
    },
  };
}
