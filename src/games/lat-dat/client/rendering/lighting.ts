import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/** About 38° up: long, readable shadows across the lawns. */
export const SUN_DIRECTION = new T.Vector3(0.55, 0.62, -0.55).normalize();

/** Light colours and strengths shared by the match and the lobby preview. */
const LIGHT = {
  sky: "#dfe8f0", ground: "#8c8a70", hemi: 0.95,
  sun: "#fff1de", sunIntensity: 2.6,
  rim: "#d2deec", rimIntensity: 0.35,
  environment: 0.22,
} as const;

/**
 * Plain daylight: a warm white sun whose shadows follow the player, a grey-blue sky over
 * olive ground bounce, a weak cool back light that separates the dolls from the haze, and a
 * prefiltered environment for soft reflections on rounded surfaces.
 */
export function buildLighting(renderer: T.WebGLRenderer, scene: T.Scene, { shadows = true, shadowSize = 2048 } = {}) {
  const pmrem = new T.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.04).texture;
  room.dispose();
  scene.environment = env;
  scene.environmentIntensity = LIGHT.environment;

  const hemi = new T.HemisphereLight(LIGHT.sky, LIGHT.ground, LIGHT.hemi);
  const sun = new T.DirectionalLight(LIGHT.sun, LIGHT.sunIntensity);
  sun.castShadow = shadows;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  const cam = sun.shadow.camera;
  cam.left = cam.bottom = -16;
  cam.right = cam.top = 16;
  cam.near = 1;
  cam.far = 70;
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 4;
  const rim = new T.DirectionalLight(LIGHT.rim, LIGHT.rimIntensity);
  scene.add(hemi, sun, sun.target, rim, rim.target);

  // Stabilise the light in shadow-map texels as the ragdoll sways.
  const across=new T.Vector3().crossVectors(new T.Vector3(0,1,0),SUN_DIRECTION).normalize();
  const vertical=new T.Vector3().crossVectors(SUN_DIRECTION,across);
  const center=new T.Vector3();
  const follow = (x: number, y: number, z: number) => {
    const step=(cam.right-cam.left)/sun.shadow.mapSize.x;
    center.set(x,y,z);
    for(const axis of [across,vertical]){
      const d=center.dot(axis);
      center.addScaledVector(axis,Math.round(d/step)*step-d);
    }
    sun.target.position.copy(center);
    sun.position.copy(center).addScaledVector(SUN_DIRECTION,30);
    // Back light: opposite the sun horizontally, a little above.
    rim.target.position.set(x, y, z);
    rim.position.set(x - SUN_DIRECTION.x * 20, y + 8, z - SUN_DIRECTION.z * 20);
  };
  follow(0, 0, 0);

  // Only the match renderer opts into reusing a shadow map. Turning the
  // camera doesn't change sunlight. Always refresh on a teleport or resize.
  const lastShadow = new T.Vector3();
  let age = 0;
  return {
    follow,
    prepareShadows(elapsed: number, hz: number) {
      renderer.shadowMap.autoUpdate = false;
      age += elapsed;
      const refresh = !sun.shadow.map || center.distanceToSquared(lastShadow) > 1 || age >= 1 / hz - 0.001;
      renderer.shadowMap.needsUpdate = refresh;
      if (!refresh) return null;
      age = 0;
      lastShadow.copy(center);
      sun.updateMatrixWorld();
      sun.target.updateMatrixWorld();
      sun.shadow.updateMatrices(sun);
      return sun.shadow.getFrustum();
    },
    setShadowSize(size: number) {
      if (sun.shadow.mapSize.x === size) return;
      sun.shadow.mapSize.set(size, size);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    },
    dispose() {
      scene.remove(hemi, sun, sun.target, rim, rim.target);
      sun.dispose();
      rim.dispose();
      hemi.dispose();
      env.dispose();
      pmrem.dispose();
    },
  };
}
