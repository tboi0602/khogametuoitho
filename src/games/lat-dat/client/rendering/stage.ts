import * as T from "three";
import { readBody } from "../../logic/snapshot";
import { buildSky } from "./arena/sky";
import { buildLighting, SUN_DIRECTION } from "./lighting";
import { PRESETS, type Quality } from "./quality";

export function placeNode(node: T.Object3D, packed: readonly number[], index: number) {
  const p = readBody(packed, index);
  node.position.set(p.x, p.y, p.z);
  node.quaternion.set(p.qx, p.qy, p.qz, p.qw);
}

export function createStage(canvas: HTMLCanvasElement, quality: Quality) {
  // The canvas only ever receives the final full-screen pass, so it needs no samples or depth.
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, PRESETS[quality].pixelRatio));
  renderer.shadowMap.enabled = true;
  // Plain PCF: soft shadows cost several extra taps per pixel for little visible gain here.
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;
  // Nearest first. Every surface is lit per pixel, so hiding what is behind saves far more than
  // Three's default order, which groups by material.
  renderer.setOpaqueSort(
    (a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id,
  );
  // Count every pass of a frame (shadows, scene, post), reset by hand in `render`.
  renderer.info.autoReset = false;

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(60, 1, 0.1, 600);
  const lighting = buildLighting(renderer, scene, { shadowSize: PRESETS[quality].shadowSize });
  const sky = buildSky(scene, SUN_DIRECTION);
  return { renderer, scene, camera, lighting, sky };
}
