import * as T from "three";
import { buildDoll } from "../rendering/characters/doll/body";
import type { DollMesh } from "../rendering/characters/doll/doll-mesh";
import { animeHair, animeGear, extraHat, festivalHat, hatTheme } from "../../logic/look";
import { outfits } from "./wardrobe";

const cache = new WeakMap<DollMesh, Promise<string[]>>();

/**
 * Retained export for DollPreview compatibility. All preset cards (including festival presets)
 * are rendered live on the redesigned chibi Nam/Nữ rig in a single WebGL atlas readback so
 * every card matches the updated cute faces, hair sheen, and Nam/Nữ silhouettes.
 */
export function loadFestivalPortraits(): Promise<HTMLImageElement | undefined> {
  return Promise.resolve(undefined);
}

// Capture all preset cards in one GPU readback before the lineup uses this same WebGL canvas.
// Reopening the wardrobe reuses the decoded portraits for this model.
export function previewPortraits(renderer: T.WebGLRenderer, scene: T.Scene, mesh: DollMesh, _atlas?: HTMLImageElement) {
  void _atlas;
  const saved = cache.get(mesh);
  if (saved) return saved;

  const camera = new T.PerspectiveCamera(32, 1, 0.1, 10);
  const columns = Math.ceil(Math.sqrt(outfits.length));
  const rows = Math.ceil(outfits.length / columns);
  const scale = renderer.getPixelRatio();
  // Keep the square atlas within a mobile GPU viewport, even on high-DPI screens.
  const size = Math.min(Math.round(146 * scale), Math.floor(2048 / columns));
  const cell = size / scale;
  renderer.setSize(cell * columns, cell * rows, false);
  renderer.setScissorTest(true);
  const doll = buildDoll(outfits[0].look, mesh);
  scene.add(doll.root);
  try {
    outfits.forEach(({ look }, i) => {
      const x = (i % columns) * cell, y = (rows - 1 - Math.floor(i / columns)) * cell;
      renderer.setViewport(x, y, cell, cell);
      renderer.setScissor(x, y, cell, cell);
      const tall = festivalHat(look.hat) || extraHat(look.hat) || hatTheme(look.hat) || animeGear(look.hat) === "straw" || animeHair(look.style) === "naruto";
      camera.position.set(0.36, tall ? 1.76 : 1.60, tall ? 3.06 : 2.68);
      camera.lookAt(0, tall ? 1.76 : 1.64, 0);
      if (i > 0) doll.setLook(look);
      doll.update(0);
      renderer.render(scene, camera);
    });
    const sheet = document.createElement("canvas");
    sheet.width = columns * size;
    sheet.height = rows * size;
    const context = sheet.getContext("2d", { willReadFrequently: true })!;
    context.drawImage(renderer.domElement, 0, 0);
    const tile = document.createElement("canvas");
    tile.width = tile.height = size;
    const crop = tile.getContext("2d", { willReadFrequently: true })!;
    const urls = outfits.map((_, i) => {
      crop.clearRect(0, 0, size, size);
      crop.drawImage(sheet, (i % columns) * size, Math.floor(i / columns) * size, size, size, 0, 0, size, size);
      return tile.toDataURL();
    });
    const decoded = Promise.all(
      urls.map(async (url) => {
        const image = new Image();
        image.src = url;
        await image.decode();
        return url;
      }),
    ).catch((error) => {
      cache.delete(mesh);
      throw error;
    });
    cache.set(mesh, decoded);
    return decoded;
  } finally {
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, cell * columns, cell * rows);
    scene.remove(doll.root);
    doll.dispose();
  }
}
