import { PART_INDEX } from "../../logic/ragdoll/anatomy";
import { readBody } from "../../logic/snapshot";
import type { Arena } from "../../logic/solo/maps/arena";
import type { SoloView } from "../../logic/solo/snapshot";
import { buildDoll, type DollModel } from "./characters/doll/body";
import type { DollMesh } from "./characters/doll/doll-mesh";
import { disposeTree } from "./characters/doll/material";
import { cameraRig } from "./camera-rig";
import { cameraObstacles } from "./camera-obstacles";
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
  const post = postProcessing(renderer, scene, camera, PRESETS[quality]);
  const solid = cameraObstacles([level.solid]);
  const rig = cameraRig(camera, solid, level.moving);
  const effects = feedback(overlay, camera, [...solid, ...cameraObstacles([level.bush]), level.moving], arena);
  const portraits = dollPortraits(renderer, mesh);
  const dolls = new Map<string, DollModel>();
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
    setQuality(next: Quality) {
      stats.quality = next;
      const preset = PRESETS[next];
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, preset.pixelRatio));
      lighting.setShadowSize(preset.shadowSize);
      sky.setDetail(preset.decor);
      post.apply(preset);
      resize();
    },
    render(v: SoloView, self: string, look: { yaw: number; pitch: number }, elapsed: number) {
      const dt = Math.min(0.1, elapsed);
      renderer.info.reset();
      if ("advance" in level) level.advance(v.seconds, dt);
      items.update(v);
      level.moving.children.forEach((bridge, i) => placeNode(bridge, v.bridges, i));
      level.moving.updateMatrixWorld();
      const alive = v.fighters.filter((f) => !f.out);
      for (const [id, doll] of dolls)
        if (!alive.some((f) => f.id === id)) {
          scene.remove(doll.root);
          doll.dispose();
          dolls.delete(id);
        }
      for (const f of alive) {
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
        doll.parts.forEach((part, i) => placeNode(part, f.b, i));
        doll.update(dt, f);
      }
      const subject = alive.find((f) => f.id === self) ?? alive[0];
      if (subject) {
        const p = readBody(subject.b, PART_INDEX.chest);
        // Keep the character dead-center horizontally; vertical offset matches CAMERA_AIM_HEIGHT (0.14 + 0.55 = 0.69).
        rig.update({ x: p.x, y: p.y + 0.14, z: p.z }, look.yaw, look.pitch, dt);
        lighting.follow(p.x, p.y, p.z);
      }
      effects(v, self, dt);
      sky.update(dt, camera);
      post.render(dt);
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
      if ("release" in level) level.release();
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
