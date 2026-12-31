import * as T from "three";
import { animeGear, animeHair, extraHat, festivalHat, hatTheme, type Look } from "../../../../logic/look";
import { buildDoll } from "./body";
import type { DollMesh } from "./doll-mesh";

const SIZE = 96;

// Render just the looks that changed, with the match's existing WebGL context.
// Keep the resulting small images local, never part of a network snapshot.
export function dollPortraits(renderer: T.WebGLRenderer, mesh: DollMesh) {
  const cache = new Map<string, string>();
  function capture(look: Look) {
    const key = JSON.stringify(look);
    const cached = cache.get(key);
    if (cached) return cached;
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(32, 1, 0.1, 8);
    const tall = festivalHat(look.hat) || hatTheme(look.hat) || extraHat(look.hat) || animeGear(look.hat) === "straw" || animeHair(look.style) === "naruto";
    camera.position.set(0.24, 1.76, tall ? 2.46 : 2.02);
    camera.lookAt(0, tall ? 1.86 : 1.68, 0);
    const fill = new T.DirectionalLight(0xfff4ea, 2.75);
    fill.position.set(-2, 3, 4);
    const doll = buildDoll(look, mesh);
    doll.update(0);
    scene.add(new T.HemisphereLight(0xf5faff, 0xeee0d6, 1.65), fill, doll.root);
    const target = new T.WebGLRenderTarget(SIZE, SIZE, { samples: 2, colorSpace: T.SRGBColorSpace });
    const previous = renderer.getRenderTarget(),
      alpha = renderer.getClearAlpha();
    try {
      renderer.setRenderTarget(target);
      renderer.setClearAlpha(0);
      renderer.render(scene, camera);
      const pixels = new Uint8Array(SIZE * SIZE * 4);
      renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, pixels);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = SIZE;
      const ctx = canvas.getContext("2d")!;
      const image = ctx.createImageData(SIZE, SIZE);
      const stride = SIZE * 4;
      for (let i = 0; i < SIZE; i++) {
        image.data.set(pixels.subarray(i * stride, (i + 1) * stride), (SIZE - 1 - i) * stride);
      }
      ctx.putImageData(image, 0, 0);
      const url = canvas.toDataURL();
      if (cache.size >= 24) cache.delete(cache.keys().next().value!);
      cache.set(key, url);
      return url;
    } finally {
      renderer.setClearAlpha(alpha);
      renderer.setRenderTarget(previous);
      target.dispose();
      doll.dispose();
    }
  }
  return (players: { id: string; look: Look }[]) => new Map(players.map((p) => [p.id, capture(p.look)]));
}
