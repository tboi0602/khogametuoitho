import type { MapId } from "../../../logic/maps/catalog";
import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

// Every stage is indoors: an image-based room fill for soft bounce light and
// reflections, a weaker hemisphere tint, one shadow-casting key light and a
// few warm point lights, placed at the map lamps nearest the view.
const moods: Record<
  MapId,
  { sky: number; ground: number; fill: number; key: number; lamp: number; lamps: [number, number, number][] }
> = {
  mansion: {
    sky: 0xfff4e0, ground: 0x6b4a33, fill: 1.7, key: 1.5, lamp: 0xffd98a,
    lamps: [[0, 3.6, -6.5], [0, 3.6, -1.6], [-11.5, 3.6, -9], [11.5, 3.6, -9], [-11.5, 3.6, 6], [11.5, 3.6, 6], [0, 3.6, 7]],
  },
  farm: {
    sky: 0xeafcff, ground: 0x6f8f4a, fill: 2.1, key: 2.0, lamp: 0xfff1d0,
    lamps: [[11, 3.8, -10], [-15, 2.6, -10]],
  },
  backrooms: {
    sky: 0xfff6cf, ground: 0xb3a26e, fill: 1.9, key: 1.1, lamp: 0xfff3c0,
    lamps: [[-14, 2.9, -11], [-2, 2.9, -11], [10, 2.9, -11], [-14, 2.9, 9], [-2, 2.9, 9], [10, 2.9, 9], [-14, 2.9, -1], [14, 2.9, -1]],
  },
  sewer: {
    sky: 0xc9e0d8, ground: 0x4a4d40, fill: 1.35, key: 1.25, lamp: 0xffd27a,
    lamps: [[-4, 3.7, -11.5], [8, 3.7, -11.5], [0, 3.7, -3], [-12, 3.7, -3], [12, 3.7, -3], [-8, 3.7, 7.4], [6, 3.7, 7.4]],
  },
  hotel: {
    sky: 0xf2fbff, ground: 0x7fa6b8, fill: 1.9, key: 1.4, lamp: 0xdff3ff,
    lamps: [[0, 3.4, -2.6], [-13, 3.4, -6], [13, 3.4, -6], [-12.75, 3.4, 9], [-4.25, 3.4, 9], [4.25, 3.4, 9], [12.75, 3.4, 9]],
  },
};

export function lightArena(
  scene: T.Scene,
  arena: T.Group,
  renderer: T.WebGLRenderer,
  id: MapId,
) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const mood = moods[id];
  // A neutral studio room, prefiltered once: gives every material soft
  // directional bounce and glossy highlights instead of a flat ambient wash.
  const pmrem = new T.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04).texture;
  room.dispose();
  pmrem.dispose();
  scene.environment = environment;
  scene.environmentIntensity = 0.55;
  arena.add(new T.HemisphereLight(mood.sky, mood.ground, mood.fill * 0.5));
  const sun = new T.DirectionalLight(0xfff1d6, mood.key * 1.15);
  // The shadow box follows the view instead of covering the whole map, so the
  // bigger maps keep crisp shadows from the same 2048 map.
  const toSun = new T.Vector3(-5.9, id === "farm" ? 7.5 : 3.6, 3.4).setLength(26);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, bottom: -13, top: 13, near: 1, far: 60 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00032;
  sun.shadow.normalBias = 0.016;
  sun.shadow.radius = 3;
  arena.add(sun, sun.target);
  // Light-space axes of the shadow camera: the box moves in whole steps of
  // 64 texels across them so shadow edges never crawl as the camera moves.
  const probe = new T.OrthographicCamera();
  probe.position.copy(toSun);
  probe.lookAt(0, 0, 0);
  const spin = probe.quaternion.clone(),
    unspin = spin.clone().invert();
  const step = (30 / 2048) * 64;
  const focus = new T.Vector3(),
    snapped = new T.Vector3(Infinity, 0, 0);
  // A fixed pool of point lights moved to the lamps nearest the view: the
  // shader light count never changes, and far lamps cost nothing.
  const pool = Array.from({ length: Math.min(6, mood.lamps.length) }, () => {
    const lamp = new T.PointLight(mood.lamp, 12, 11, 1.6);
    arena.add(lamp);
    return lamp;
  });
  const lamps = mood.lamps.map(([x, y, z]) => new T.Vector3(x, y, z));
  return {
    /** Re-centre the shadow box and lamp pool; true when shadows must re-render. */
    update(camera: T.Camera) {
      camera.getWorldDirection(focus).setY(0).setLength(7).add(camera.position).setY(0);
      const nearest = [...lamps].sort((a, b) => a.distanceToSquared(focus) - b.distanceToSquared(focus));
      pool.forEach((lamp, i) => lamp.position.copy(nearest[i]));
      focus.applyQuaternion(unspin);
      focus.set(Math.round(focus.x / step) * step, Math.round(focus.y / step) * step, focus.z).applyQuaternion(spin);
      if (focus.distanceToSquared(snapped) < 1e-6) return false;
      snapped.copy(focus);
      sun.target.position.copy(focus);
      sun.position.copy(focus).add(toSun);
      return true;
    },
    dispose() {
      sun.shadow.dispose();
      if (scene.environment === environment) scene.environment = null;
      environment.dispose();
    },
  };
}
