import * as T from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

/** Local override for testing or weak machines: "on" keeps AO, "off" drops it. */
const aoSetting = "tron-trong-tranh:ao";

// Things that are not solid surfaces must not darken what is behind them:
// paint decals, contact shadows, name tags, particles and transparent water.
function notSolid(o: T.Object3D) {
  if ((o as T.Points).isPoints || (o as T.Line).isLine || (o as T.Sprite).isSprite) return true;
  const m = (o as T.Mesh).material as T.Material | T.Material[] | undefined;
  if (!m) return false;
  return (Array.isArray(m) ? m : [m]).some((x) => x.transparent || !x.depthWrite);
}

/**
 * Final image: scene, ground-truth ambient occlusion at half resolution (soft
 * darkening in corners, under furniture and where bodies meet walls), then
 * neutral tone mapping. AO switches itself off if frames stay slow.
 */
export function postProcessing(gl: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera) {
  gl.toneMapping = T.NeutralToneMapping;
  gl.toneMappingExposure = 1.08;
  const composer = new EffectComposer(gl);
  composer.addPass(new RenderPass(scene, camera));
  // A short radius and thin assumed thickness: AO only darkens real creases
  // and the floor right under a body. A thick, wide setting smeared a dirty
  // halo around a doll standing in front of the floor, and a half-size buffer
  // left a jagged dark rim along its outline.
  const ao = new GTAOPass(scene, camera, 2, 2);
  ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 2, thickness: 0.35, scale: 1.1, samples: 8 });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 4, normalPhi: 6, radius: 4, rings: 2, samples: 8 });
  ao.blendIntensity = 0.8;
  const pass = ao as unknown as { _overrideVisibility(): void; _visibilityCache: T.Object3D[] };
  pass._overrideVisibility = () => {
    scene.traverseVisible((o) => {
      if (notSolid(o)) pass._visibilityCache.push(o);
    });
    for (const o of pass._visibilityCache) o.visible = false;
  };
  composer.addPass(ao);
  composer.addPass(new OutputPass());

  const choice = typeof localStorage === "undefined" ? null : localStorage.getItem(aoSetting);
  ao.enabled = choice !== "off";
  let size = "",
    last = 0,
    slow = 0;
  return {
    render(width: number, height: number, density: number) {
      const key = `${width}x${height}@${density}`;
      if (key !== size) {
        size = key;
        composer.setPixelRatio(density);
        composer.setSize(width, height);
      }
      // Drop AO after a few seconds of sustained sub-30 fps.
      const now = performance.now();
      if (ao.enabled && choice !== "on" && last) {
        slow = now - last > 34 ? slow + 1 : Math.max(0, slow - 2);
        if (slow > 90) ao.enabled = false;
      }
      last = now;
      composer.render();
    },
    dispose() {
      ao.dispose();
      composer.dispose();
    },
  };
}
