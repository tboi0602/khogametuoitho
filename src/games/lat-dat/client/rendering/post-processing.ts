import * as T from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { frameBudget, sceneRatio } from "./frame-budget";
import { PRESETS, type Quality } from "./quality";

/** Things that are not solid must not darken what is behind them. */
function notSolid(o: T.Object3D) {
  if ((o as T.Points).isPoints || (o as T.Sprite).isSprite || (o as T.Line).isLine) return true;
  const m = (o as T.Mesh).material as T.Material | T.Material[] | undefined;
  if (!m) return false;
  return (Array.isArray(m) ? m : [m]).some((x) => x.transparent || !x.depthWrite);
}

/**
 * Final touch in display space: a little less saturation, cool shadows and warm highlights
 * (a gentle split tone, like hazy daylight), and a light vignette.
 */
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, tBloom: { value: null }, bloomOn: { value: false }, strength: { value: 0.18 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform sampler2D tBloom; uniform bool bloomOn; uniform float strength; varying vec2 vUv;
    void main(){
      gl_FragColor = texture2D(tDiffuse, vUv);
      if (bloomOn) { vec4 glow = texture2D(tBloom, vUv); gl_FragColor += vec4(glow.rgb * glow.a, glow.a); }
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      vec4 c = gl_FragColor;
      vec2 d = vUv - 0.5;
      float v = 1.0 - strength * smoothstep(0.35, 0.85, length(d * vec2(1.1, 1.0)));
      float luma = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      vec3 col = mix(vec3(luma), c.rgb, 0.9);
      col = mix(vec3(0.03, 0.04, 0.055), vec3(1.0), col);
      col *= mix(vec3(0.98, 0.99, 1.02), vec3(1.02, 1.0, 0.97), smoothstep(0.2, 0.8, luma));
      gl_FragColor = vec4(col * v, c.a);
    }`,
};

/**
 * Scene → ground-truth ambient occlusion (contact shading in creases, under the doll and props)
 * → bloom with a high threshold (only emissive things such as the goal ring and a pressed pad
 * glow) → neutral tone mapping → grade. AO and bloom follow the quality preset; without AO the
 * occlusion baked into the Blender models still shades the creases.
 */
export function postProcessing(gl: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera, quality: Quality) {
  gl.toneMapping = T.NeutralToneMapping;
  gl.toneMappingExposure = 1.0;
  const composer = new EffectComposer(gl);
  composer.setPixelRatio(1);
  composer.addPass(new RenderPass(scene, camera));
  const ao = new GTAOPass(scene, camera, 2, 2);
  ao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.4, thickness: 1.2, scale: 1, samples: 12 });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
  ao.blendIntensity = 0.9;
  const pass = ao as unknown as { _overrideVisibility(): void; _visibilityCache: T.Object3D[] };
  pass._overrideVisibility = () => {
    scene.traverseVisible((o) => { if (notSolid(o)) pass._visibilityCache.push(o); });
    for (const o of pass._visibilityCache) o.visible = false;
  };
  composer.addPass(ao);
  const bloom = new UnrealBloomPass(new T.Vector2(256, 256), 0.3, 0.45, 1.35);
  composer.addPass(bloom);
  // The final screen shader uses Three's tone mapping and colour transfer
  // before grading. Avoid a full-resolution HDR write and re-read.
  const output = new ShaderPass(GradeShader);
  // The pass would add its glow to the scene with one more full-resolution HDR blend. Skip that
  // draw and add the same texture in the final shader instead.
  bloom.blendMaterial.visible = false;
  output.uniforms.tBloom.value = bloom.renderTargetsHorizontal[0].texture;
  composer.addPass(output);

  let budget = frameBudget();
  let width = 0, height = 0;
  const apply = (next: Quality) => {
    quality = next;
    budget = frameBudget();
    const p = PRESETS[next];
    ao.enabled = p.ao;
    bloom.enabled = output.uniforms.bloomOn.value = p.bloom;
  };
  apply(quality);

  function setSize(w: number, h: number) {
    width = w;
    height = h;
    const ratio = sceneRatio(w, h, gl.getPixelRatio(), quality, budget.scale);
    const x = Math.max(1, Math.round(w * ratio)), y = Math.max(1, Math.round(h * ratio));
    composer.setSize(x, y);
    if (bloom.enabled) {
      const factor = Math.min(1, Math.sqrt((quality === "high" ? 2_100_000 : 930_000) / (x * y)));
      if (factor < 1) bloom.setSize(Math.round(x * factor), Math.round(y * factor));
    }
  }

  return {
    apply,
    setSize,
    render(dt: number, elapsed: number) {
      if (budget.sample(elapsed) && width && height) setSize(width, height);
      composer.render(dt);
    },
    dispose() {
      ao.dispose();
      bloom.dispose();
      output.dispose();
      composer.dispose();
    },
  };
}
