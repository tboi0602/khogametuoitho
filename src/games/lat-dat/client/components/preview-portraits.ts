import * as T from "three";
import { buildDoll } from "../rendering/characters/doll/body";
import type { DollMesh } from "../rendering/characters/doll/doll-mesh";
import { animeHair, animeGear, extraHat, hatTheme } from "../../logic/look";
import { outfits } from "./wardrobe";

const cache = new WeakMap<DollMesh, Promise<string[]>>();

// Capture the preset cards before the lineup uses this same WebGL canvas.
// Reopening the wardrobe reuses the decoded portraits for this model.
export function previewPortraits(renderer: T.WebGLRenderer, scene: T.Scene, mesh: DollMesh) {
  const saved = cache.get(mesh);
  if (saved) return saved;

  const camera = new T.PerspectiveCamera(32, 1, 0.1, 10);
  // One GPU readback for the whole wardrobe, even with multiple tabs.
  const columns = 4, rows = Math.ceil(outfits.length / columns);
  const scale = renderer.getPixelRatio();
  const size = Math.round(146 * scale);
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
      const tall = extraHat(look.hat) || hatTheme(look.hat) || animeGear(look.hat) === "straw" || animeHair(look.style) === "naruto";
      camera.position.set(0.4, tall ? 1.78 : 1.62, tall ? 3.09 : 2.7);
      camera.lookAt(0, tall ? 1.78 : 1.66, 0);
      doll.setLook(look);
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
