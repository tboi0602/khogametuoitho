import * as T from "three";
import type { MapId } from "../../logic/maps/catalog";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { qualityTiers, type QualityTier } from "./quality/tiers";

/** Local override for testing or weak machines: "on" keeps AO, "off" drops it. */
const aoSetting = "tron-trong-tranh:ao";

export function exposureFor(map?: MapId) {
  if (!map) return 1.08;
  if (map === "sewer") return 0.96;
  if (map === "mansion") return 0.95;
  return 0.92;
}

// Things that are not solid surfaces must not darken what is behind them:
// paint decals, contact shadows, name tags, particles and transparent water.
function notSolid(o: T.Object3D) {
  if (o.userData.skipAmbientOcclusion) return true;
  if (
    (o as T.Points).isPoints ||
    (o as T.Line).isLine ||
    (o as T.Sprite).isSprite
  )
    return true;
  const m = (o as T.Mesh).material as T.Material | T.Material[] | undefined;
  if (!m) return false;
  return (Array.isArray(m) ? m : [m]).some(
    (x) => x.transparent || !x.depthWrite,
  );
}

/**
 * Final image: scene, tier-scaled GTAO (disabled on Low, half-res on Medium,
 * full-res on High), then neutral tone mapping. Auto mode can step AO off if
 * frames stay slow; explicit Low/Medium/High choices are respected.
 */
export function postProcessing(
  gl: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  initialTier: QualityTier = "medium",
  locked = false,
) {
  gl.toneMapping = T.NeutralToneMapping;
  const composer = new EffectComposer(gl);
  composer.addPass(new RenderPass(scene, camera));
  const ao = new GTAOPass(scene, camera, 2, 2);
  ao.updatePdMaterial({
    lumaPhi: 10,
    depthPhi: 4,
    normalPhi: 6,
    radius: 4,
    rings: 2,
    samples: 8,
  });
  ao.blendIntensity = 0.78;
  const pass = ao as unknown as {
    _overrideVisibility(): void;
    _visibilityCache: T.Object3D[];
  };
  pass._overrideVisibility = () => {
    scene.traverseVisible((o) => {
      if (notSolid(o)) pass._visibilityCache.push(o);
    });
    for (const o of pass._visibilityCache) o.visible = false;
  };
  composer.addPass(ao);
  composer.addPass(new OutputPass());

  const choice =
    typeof localStorage === "undefined"
      ? null
      : localStorage.getItem(aoSetting);
  let tier: QualityTier = initialTier;
  let isLocked = locked;
  let size = "",
    last = 0,
    slow = 0,
    frames = 0;

  function applyTier(next: QualityTier, lock: boolean) {
    tier = next;
    isLocked = lock;
    const cfg = qualityTiers[tier];
    ao.enabled = choice === "off" ? false : choice === "on" ? true : cfg.aoScale > 0;
    if (ao.enabled) {
      ao.updateGtaoMaterial({
        radius: 0.48,
        distanceExponent: 2,
        thickness: 0.35,
        scale: 1.05,
        samples: Math.max(4, cfg.aoSamples || 6),
      });
    }
    size = "";
    slow = frames = 0;
  }

  applyTier(initialTier, locked);

  return {
    setQuality: applyTier,
    render(
      width: number,
      height: number,
      density: number,
      map?: MapId,
      skipAo = false,
    ) {
      gl.toneMappingExposure = exposureFor(map);
      const useAo = ao.enabled && !skipAo;
      if (!useAo) {
        gl.render(scene, camera);
        return;
      }
      const aoScale = qualityTiers[tier].aoScale || 0.5;
      const key = `${width}x${height}@${density}:${aoScale}`;
      if (key !== size) {
        size = key;
        composer.setPixelRatio(density);
        composer.setSize(width, height);
        ao.setSize(
          Math.max(2, Math.round(width * density * aoScale)),
          Math.max(2, Math.round(height * density * aoScale)),
        );
      }
      const now = performance.now();
      if (!isLocked && choice !== "on" && last && now - last < 300) {
        if (now - last > 20) slow++;
        if (++frames >= 16) {
          if (slow >= 4) ao.enabled = false;
          slow = frames = 0;
        }
      }
      last = now;
      composer.render();
    },
    dispose() {
      for (const p of composer.passes) p.dispose();
      composer.dispose();
    },
  };
}
