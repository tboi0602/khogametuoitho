import * as T from "three";
import { buildDoll } from "../rendering/characters/doll/body";
import type { DollMesh } from "../rendering/characters/doll/doll-mesh";
import { animeHair, animeGear, extraHat, festivalHat, hatTheme } from "../../logic/look";
import { festivalGroups } from "./festival-presets";
import { outfits } from "./wardrobe";

const cache = new WeakMap<DollMesh, Promise<string[]>>();

// Pre-rendered on the same doll, six tiles across. Only the preset picker
// uses these images. Equipment changes, HUD and gameplay always use the rig.
const tiles = festivalGroups.flatMap(group => group.items);
const columnsInPack = 6;
let pack: Promise<HTMLImageElement | undefined> | undefined;

export function loadFestivalPortraits() {
  return (pack ??= (async () => {
    const image = new Image();
    image.src = "/games/lat-dat/festival-portraits.webp";
    // A missing, stale or slow sheet falls back to local WebGL capture.
    const timeout = window.setTimeout(() => { image.src = ""; }, 3000);
    try {
      await image.decode();
      if (image.naturalWidth * Math.ceil(tiles.length / columnsInPack) === image.naturalHeight * columnsInPack) return image;
    } catch {
      return undefined;
    } finally {
      window.clearTimeout(timeout);
    }
  })());
}

// Capture the preset cards before the lineup uses this same WebGL canvas.
// Reopening the wardrobe reuses the decoded portraits for this model.
export function previewPortraits(renderer: T.WebGLRenderer, scene: T.Scene, mesh: DollMesh, atlas?: HTMLImageElement) {
  const saved = cache.get(mesh);
  if (saved) return saved;

  const live = atlas ? outfits.filter(item => !tiles.includes(item)) : outfits;
  const camera = new T.PerspectiveCamera(32, 1, 0.1, 10);
  // One GPU readback for the whole wardrobe, even with multiple tabs.
  const columns = Math.ceil(Math.sqrt(live.length)), rows = Math.ceil(live.length / columns);
  const scale = renderer.getPixelRatio();
  // Keep the square atlas within a mobile GPU viewport, even on high-DPI screens.
  const size = Math.min(Math.round(146 * scale), Math.floor(2048 / columns));
  const cell = size / scale;
  renderer.setSize(cell * columns, cell * rows, false);
  renderer.setScissorTest(true);
  const doll = buildDoll(live[0].look, mesh);
  scene.add(doll.root);
  try {
    live.forEach(({ look }, i) => {
      const x = (i % columns) * cell, y = (rows - 1 - Math.floor(i / columns)) * cell;
      renderer.setViewport(x, y, cell, cell);
      renderer.setScissor(x, y, cell, cell);
      const tall = festivalHat(look.hat) || extraHat(look.hat) || hatTheme(look.hat) || animeGear(look.hat) === "straw" || animeHair(look.style) === "naruto";
      camera.position.set(0.4, tall ? 1.78 : 1.62, tall ? 3.09 : 2.7);
      camera.lookAt(0, tall ? 1.78 : 1.66, 0);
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
    const urls = outfits.map(item => {
      const index = atlas ? tiles.indexOf(item) : -1;
      const source = atlas && index >= 0 ? atlas : sheet;
      const i = index >= 0 ? index : live.indexOf(item);
      const stride = index >= 0 ? columnsInPack : columns;
      const span = source.width / stride;
      crop.clearRect(0, 0, size, size);
      crop.drawImage(source, (i % stride) * span, Math.floor(i / stride) * span, span, span, 0, 0, size, size);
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
