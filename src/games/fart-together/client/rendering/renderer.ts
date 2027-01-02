import * as T from "three";
import { getCourse } from "../../logic/maps";
import { RAFT_RADIUS } from "../../logic/physics";
import type { CourseId, FartTogetherView } from "../../logic/types";
import { createRiverArena3D } from "./arena/build-river";
import { createHippoCrewRig } from "./characters/hippo/hippo-mesh";
import { createRaftRig } from "./characters/hippo/raft-mesh";
import { createChaseCamera, type CameraPreset } from "./chase-camera";
import { createEffects3D } from "./effects/particles-3d";
import { createHazards3D } from "./hazards/hazards-mesh";
import { createAtmosphereAndLights, WORLD_SCALE } from "./lighting";

export type FartTogether3DRenderer = {
  resize(): void;
  setPixelScale(scale: number): void;
  render(view: FartTogetherView, localPlayerId: string, preset: CameraPreset, animate: boolean): void;
  dispose(): void;
};

export function createFartTogether3DRenderer(
  canvas: HTMLCanvasElement,
  overlay: HTMLCanvasElement,
  courseId: CourseId,
): FartTogether3DRenderer {
  const course = getCourse(courseId);

  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = T.SRGBColorSpace;

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(56, 16 / 9, 0.25, 560);
  const chase = createChaseCamera(camera);
  const lights = createAtmosphereAndLights(renderer, scene, course.theme);
  const river = createRiverArena3D(course);
  const hazards = createHazards3D(course);
  const raft = createRaftRig(RAFT_RADIUS);
  const crew = createHippoCrewRig();
  const fx = createEffects3D();

  scene.add(river.group, hazards.group, raft.group, crew.group, fx.group);

  let pixelScale = 1;
  let lastFrameAt = performance.now();
  let lastMatchId = "";
  let overlayW = 1;
  let overlayH = 1;

  const resize = () => {
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    const dpr = pixelScale * Math.min(Math.max(window.devicePixelRatio || 1, 1), 1.75);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    overlayW = w;
    overlayH = h;
    overlay.width = Math.round(w * dpr);
    overlay.height = Math.round(h * dpr);
    const octx = overlay.getContext("2d");
    octx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  resize();

  return {
    resize,
    setPixelScale(scale) {
      if (scale === pixelScale) return;
      pixelScale = scale;
      resize();
    },
    render(view, localPlayerId, preset, animate) {
      const now = performance.now();
      const dt = animate ? Math.min(0.05, Math.max(0, (now - lastFrameAt) / 1000)) : 0;
      lastFrameAt = now;

      if (view.matchId !== lastMatchId) {
        lastMatchId = view.matchId;
        chase.reset();
        fx.reset(view.matchId);
      }

      const time = view.elapsed;
      const reducedMotion = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

      river.update(time, view.checkpointIndex);
      hazards.update(view, time);
      raft.update(view, time);
      crew.update(view, localPlayerId, time);
      fx.update(view, dt, animate);

      lights.follow(view.raft.x * WORLD_SCALE, 0, view.raft.y * WORLD_SCALE, time);
      chase.update(view, course, dt, preset, reducedMotion ? 0 : fx.shake());

      renderer.render(scene, camera);

      const octx = overlay.getContext("2d");
      if (octx) {
        fx.drawOverlay(octx, camera, view, localPlayerId, overlayW, overlayH);
      }
    },
    dispose() {
      scene.remove(river.group, hazards.group, raft.group, crew.group, fx.group);
      lights.dispose();
      river.dispose();
      hazards.dispose();
      raft.dispose();
      crew.dispose();
      fx.dispose();
      renderer.dispose();
    },
  };
}
