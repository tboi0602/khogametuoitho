import type { MapId } from "../../../logic/maps/catalog";
import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { qualityTiers, type QualityTier } from "../quality/tiers";
import { mansionLighting } from "./maps/mansion/lighting";
import { farmLighting } from "./maps/farm/lighting";
import { hotelLighting } from "./maps/hotel/lighting";
import { sewerLighting } from "./maps/sewer/lighting";
import { backroomsLighting } from "./maps/backrooms/lighting";

export type RoomLightZone = {
  /** Axis-aligned room volume [x0, x1, z0, z1, y0, y1] */
  bounds: [number, number, number, number, number, number];
  sky: number;
  ground: number;
  fill: number;
};

export type LampSpec = {
  pos: [number, number, number];
  color: number;
  intensity: number;
  distance?: number;
  decay?: number;
};

export type MapMood = {
  sky: number;
  ground: number;
  fill: number;
  key: number;
  keyColor?: number;
  lamps: LampSpec[];
  zones?: RoomLightZone[];
};

const moods: Record<MapId, MapMood> = {
  mansion: mansionLighting,
  farm: farmLighting,
  backrooms: backroomsLighting,
  sewer: sewerLighting,
  hotel: hotelLighting,
};

export function lightArena(
  scene: T.Scene,
  arena: T.Group,
  renderer: T.WebGLRenderer,
  id: MapId,
  initialTier: QualityTier = "medium",
) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const mood = moods[id];

  const pmrem = new T.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04).texture;
  room.dispose();
  pmrem.dispose();
  scene.environment = environment;

  const hemi = new T.HemisphereLight(mood.sky, mood.ground, mood.fill * 0.5);
  arena.add(hemi);

  const sun = new T.DirectionalLight(
    mood.keyColor ?? 0xfff1d6,
    mood.key * 1.1,
  );
  const toSun = new T.Vector3(-5.9, id === "farm" ? 7.5 : 4.2, 3.4).setLength(
    26,
  );
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -15,
    right: 15,
    bottom: -13,
    top: 13,
    near: 1,
    far: 60,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00032;
  sun.shadow.normalBias = 0.018;
  sun.shadow.radius = 3;
  arena.add(sun, sun.target);

  const probe = new T.OrthographicCamera();
  probe.position.copy(toSun);
  probe.lookAt(0, 0, 0);
  const spin = probe.quaternion.clone(),
    unspin = spin.clone().invert();
  const focus = new T.Vector3(),
    snapped = new T.Vector3(Infinity, 0, 0);

  // Fixed pool of 6 point lights; tier controls how many stay active (2 / 4 / 6).
  const maxPool = 6;
  const pool = Array.from({ length: maxPool }, () => {
    const lamp = new T.PointLight(0xffe6b8, 0, 12, 1.6);
    arena.add(lamp);
    return lamp;
  });

  const lamps = mood.lamps.map((l) => ({
    ...l,
    vec: new T.Vector3(...l.pos),
  }));
  const sortedLamps = [...lamps];
  const lastLampPos = new T.Vector3(Infinity, 0, 0);

  let tier: QualityTier = initialTier;
  let activeCount = qualityTiers[tier].maxLights;
  // Coarse 2.0 m shadow snapping anchored strictly to camera.position so
  // rotating the camera in place NEVER triggers shadow-map re-renders!
  const shadowGrid = 2.0;

  function applyQuality(next: QualityTier) {
    tier = next;
    const cfg = qualityTiers[tier];
    activeCount = cfg.maxLights;
    scene.environmentIntensity = cfg.envScale * 0.72;
    lastLampPos.set(Infinity, 0, 0);
    if (sun.shadow.mapSize.width !== cfg.shadowSize) {
      sun.shadow.mapSize.set(cfg.shadowSize, cfg.shadowSize);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      snapped.set(Infinity, 0, 0);
      renderer.shadowMap.needsUpdate = true;
    }
  }

  applyQuality(initialTier);

  const targetSky = new T.Color(mood.sky);
  const targetGround = new T.Color(mood.ground);
  let targetFill = mood.fill * 0.5;
  let lastBlend = performance.now();

  return {
    setQuality: applyQuality,
    /** Re-centre shadow box, point light pool and smooth room-zone fill light. */
    update(camera: T.Camera) {
      const p = camera.position;
      // Smoothly adapt ambient fill/tint to the room containing the camera.
      const zones = mood.zones;
      if (zones && zones.length) {
        const hit = zones.find(
          ({ bounds: [x0, x1, z0, z1, y0, y1] }) =>
            p.x >= x0 && p.x <= x1 && p.z >= z0 && p.z <= z1 && p.y >= y0 && p.y <= y1,
        );
        targetSky.setHex(hit ? hit.sky : mood.sky);
        targetGround.setHex(hit ? hit.ground : mood.ground);
        targetFill = (hit ? hit.fill : mood.fill) * 0.5;
        const now = performance.now();
        const alpha = 1 - Math.exp(-Math.min(0.15, (now - lastBlend) / 1000) * 5);
        lastBlend = now;
        hemi.color.lerp(targetSky, alpha);
        hemi.groundColor.lerp(targetGround, alpha);
        hemi.intensity += (targetFill - hemi.intensity) * alpha;
      }

      // Only re-rank point lights when camera translates > 0.75 m (zero work during rotation!)
      if (p.distanceToSquared(lastLampPos) > 0.56) {
        lastLampPos.copy(p);
        sortedLamps.sort(
          (a, b) => a.vec.distanceToSquared(p) - b.vec.distanceToSquared(p),
        );
        for (let i = 0; i < maxPool; i++) {
          const lamp = pool[i];
          const src = i < activeCount ? sortedLamps[i] : undefined;
          if (!src) {
            lamp.intensity = 0;
            continue;
          }
          lamp.position.copy(src.vec);
          lamp.color.setHex(src.color);
          lamp.distance = src.distance ?? 12;
          lamp.decay = src.decay ?? 1.6;
          lamp.intensity = src.intensity;
        }
      }

      // Anchor shadow box strictly to camera position on a 2 m grid
      focus.copy(p).applyQuaternion(unspin);
      focus
        .set(
          Math.round(focus.x / shadowGrid) * shadowGrid,
          Math.round(focus.y / shadowGrid) * shadowGrid,
          Math.round(focus.z / shadowGrid) * shadowGrid,
        )
        .applyQuaternion(spin);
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
