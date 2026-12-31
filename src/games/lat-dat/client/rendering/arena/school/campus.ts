import { musicStage } from "./music-stage";
import { gymEquipment } from "./gym-equipment";
import { campusModel } from "./campus-model";
import { administrativeFurniture } from "./administrative-furniture";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import {
  roomsOf,
  left,
  point,
  mirrorCenter,
  middle,
  wings,
} from "../../../../logic/solo/maps/school/plan";
import { assemblyProps } from "./assembly-props";
import { panelMeshes } from "./moving-panels";
import { desks } from "./desks";
import { displayCases } from "./cases";
import * as T from "three";
import { fittings } from "../../../../logic/solo/maps/school/fittings";
import { structures } from "../../../../logic/solo/maps/school/structures";
import { walkSpace } from "../../../../logic/solo/maps/school/walk";
import { buildSky } from "../sky";
import { CampusMesh } from "./campus-mesh";
import { assembly } from "./assembly";
import { building, serviceBuildings, shell } from "./buildings";
import { courtyard } from "./courtyard";
import { furniture } from "./furniture";
import { garden } from "./garden";
import { courts, sports } from "./sports";
import { washrooms } from "./washrooms";
import { detectInitialScale } from "../../adaptive-scale";
import type { Quality } from "../../quality";
import { setSchoolShadowTier } from "./soft-shadows";

function schoolEnvironment(gl: T.WebGLRenderer) {
  const pmrem = new T.PMREMGenerator(gl);
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  // Soft tropical morning sky zenith -> warm golden horizon -> earthy terracotta/sage bounce below
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0.0, "#6fa4de");
  grad.addColorStop(0.32, "#a9d2f2");
  grad.addColorStop(0.49, "#f3ebd9");
  grad.addColorStop(0.53, "#cbb48e");
  grad.addColorStop(0.75, "#878f66");
  grad.addColorStop(1.0, "#5e5444");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 64);
  const sun = ctx.createRadialGradient(92, 17, 1, 92, 17, 16);
  sun.addColorStop(0, "rgba(255,248,225,0.95)");
  sun.addColorStop(0.35, "rgba(255,232,190,0.42)");
  sun.addColorStop(1, "rgba(255,232,190,0)");
  ctx.fillStyle = sun;
  ctx.fillRect(70, 0, 48, 40);

  const tex = new T.CanvasTexture(canvas);
  tex.mapping = T.EquirectangularReflectionMapping;
  tex.colorSpace = T.SRGBColorSpace;
  const target = pmrem.fromEquirectangular(tex);
  tex.dispose();
  pmrem.dispose();
  return target;
}

export function schoolScene(canvas: HTMLCanvasElement, invalidate: () => void, initialQuality: Quality = "medium") {
  // Disable unused stencil & alpha channels; enable hardware MSAA on medium & high for crisp edges.
  const gl = new T.WebGLRenderer({
    canvas,
    antialias: initialQuality !== "low",
    powerPreference: "high-performance",
    stencil: false,
    alpha: false,
  });
  gl.outputColorSpace = T.SRGBColorSpace;
  gl.toneMapping = T.ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.03;
  // Front-to-back opaque sorting enables hardware Early-Z rejection behind foreground walls & wings.
  gl.setOpaqueSort(
    (a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id,
  );
  const initialScale = detectInitialScale(gl.getContext());
  const maxAnisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
  const scene = new T.Scene();
  scene.background = new T.Color("#a8cfe8");
  // Keep PMREM environment map ONLY on reflective glass (Sương Đỏ SD_LITE style): matte stucco, bark,
  // paving, and foliage skip expensive per-pixel CubeUV IBL fetches and rely on cheap Hemisphere + sun bounce!
  const envTarget = schoolEnvironment(gl);
  setSchoolShadowTier(initialQuality);
  const m = new CampusMesh(invalidate, maxAnisotropy, initialQuality === "high", envTarget.texture);
  const parts = structures(),
    props = fittings();
  const space = walkSpace(parts, props);
  const moving = panelMeshes(scene, m, space.panels);
  const light = new T.DirectionalLight("#ffefd4", 2.55);
  light.position.set(64, 78, middle - 54);
  light.target.position.set(-23, 0, middle);
  light.castShadow = true;
  // Static shadow map is baked ONCE at startup (`autoUpdate = false` -> 0 ms/frame during gameplay),
  // so using 2048px (low) / 4096px (medium/high) + tight frustum + tiered smooth PCF keeps sunlight
  // crisp on walls without costing per-frame shadow-pass FPS!
  const shadowSizeFor = (q: Quality) => Math.min(gl.capabilities.maxTextureSize, q === "low" ? 2048 : 4096);
  const applyShadowTuning = (q: Quality) => {
    setSchoolShadowTier(q);
    const nextSize = shadowSizeFor(q);
    light.shadow.normalBias = nextSize >= 4096 ? 0.026 : 0.044;
    light.shadow.bias = nextSize >= 4096 ? -0.00012 : -0.00018;
    light.shadow.radius = nextSize >= 4096 ? 1.55 : 1.35;
    if (light.shadow.mapSize.x !== nextSize) {
      light.shadow.mapSize.set(nextSize, nextSize);
      light.shadow.map?.dispose();
      light.shadow.map = null;
      gl.shadowMap.needsUpdate = true;
    }
  };
  const size = shadowSizeFor(initialQuality);
  light.shadow.mapSize.set(size, size);
  Object.assign(light.shadow.camera, { left: -94, right: 94, top: 74, bottom: -74, near: 20, far: 230 });
  light.shadow.camera.updateProjectionMatrix();
  applyShadowTuning(initialQuality);
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.PCFSoftShadowMap;
  gl.shadowMap.autoUpdate = false;
  gl.shadowMap.needsUpdate = true;
  const hemi = new T.HemisphereLight("#c4e0ff", "#a98c68", 1.18);
  // A soft warm bounce keeps indoor woodwork & shaded facades legible without flattening shadows.
  const bounce = new T.DirectionalLight("#ffe6c4", 0.36);
  bounce.position.set(-14, 7, -10);
  for (const node of [light, light.target, hemi, bounce]) {
    node.updateMatrix();
    node.matrixAutoUpdate = false;
  }
  scene.add(light, light.target, hemi, bounce);
  const sky = buildSky(scene, light.position);
  sky.setDetail(0);
  // Keep the entire ~105m schoolyard crystal clear; softly blend only far horizon ridges beyond 95m.
  const mist = new T.Fog("#c7dff0", initialQuality === "low" ? 80 : 95, initialQuality === "low" ? 280 : 310);
  courtyard(m);
  courts(m);
  shell(m, parts);
  assembly(m);
  for (const wing of wings) building(m, wing);
  serviceBuildings(m);
  washrooms(m, props);
  campusModel(m, props);
  m.flush();
  for (const group of [
    gymEquipment,
    musicStage,
    furniture,
    desks,
    administrativeFurniture,
    displayCases,
    assemblyProps,
    garden,
    sports,
  ]) {
    for (const p of props) group(m, p);
    m.flush();
  }
  scene.add(m.flush());
  const council = roomsOf(left)[0];
  const mirror = new Reflector(new T.PlaneGeometry(0.87, 1.2), {
    textureWidth: 384,
    textureHeight: 512,
    multisample: 0,
    clipBias: 0.003,
    color: 0xa2a4a4,
  });
  const center = point(council, mirrorCenter.x, mirrorCenter.z);
  mirror.position.set(center.x, council.y + mirrorCenter.y, center.z);
  mirror.rotation.y = (council.turn * Math.PI) / 2 + Math.PI;
  mirror.updateMatrix();
  mirror.matrixAutoUpdate = false;
  scene.add(mirror);
  return {
    space,
    parts,
    props,
    scene,
    renderer: gl,
    initialScale,
    setQuality(next: Quality) {
      applyShadowTuning(next);
      mist.near = next === "low" ? 80 : 95;
      mist.far = next === "low" ? 280 : 310;
    },
    resize(w: number, h: number, ratio = 1.6, maxPixels = 2600000, scale = 1) {
      const ceiling = Math.min(devicePixelRatio, ratio, Math.sqrt(maxPixels / (w * h)));
      gl.setPixelRatio(Math.min(ceiling, Math.max(0.55, ceiling * scale)));
      gl.setSize(w, h, false);
    },
    render(camera: T.PerspectiveCamera, dt: number, map: boolean) {
      // Only render the extra view near the inside of the council room.
      mirror.visible = !map && camera.position.distanceToSquared(mirror.position) < 81;
      scene.fog = map ? null : mist;
      moving.sync();
      m.wind.update();
      sky.update(dt, camera);
      gl.render(scene, camera);
    },
    dispose() {
      mirror.geometry.dispose();
      mirror.dispose();
      moving.dispose();
      sky.dispose();
      envTarget.dispose();
      bounce.dispose();
      light.dispose();
      m.dispose();
      gl.dispose();
    },
  };
}
