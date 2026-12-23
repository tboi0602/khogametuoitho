import * as T from "three";
import type { MapId } from "../../../logic/maps";
import { seasons } from "../arena/seasons";
export function lighting(gl: T.WebGLRenderer, scene: T.Scene, map: MapId) {
  const sun = new T.DirectionalLight(),
    light = new T.HemisphereLight(0xfff7e1, 0xd4b494, 1.64);
  const fog = new T.Fog(seasons[map].sky, 12, 65);
  scene.fog = fog;
  scene.background = fog.color;
  scene.add(sun, light, sun.target);
  gl.toneMapping = T.NeutralToneMapping;
  gl.shadowMap.enabled = true;
  gl.shadowMap.autoUpdate = false;
  sun.castShadow = true;
  sun.shadow.normalBias = 0.029;
  sun.shadow.radius = 2.6;
  sun.shadow.bias = -0.00018;
  Object.assign(sun.shadow.camera, {
    left: -32,
    right: 32,
    top: 32,
    bottom: -32,
    near: 0.3,
    far: 125,
  });
  sun.shadow.camera.updateProjectionMatrix();
  const nightSky = new T.Color(0x42365f),
    nightLight = new T.Color(0x939aff),
    nightSun = new T.Color(0x9eb6ff),
    duskSky = new T.Color(0xe88454),
    duskLight = new T.Color(0xffb67e),
    duskSun = new T.Color(0xff8e4a),
    bloodSky = new T.Color(0x882840),
    bloodSun = new T.Color(0xff5a66),
    fire = new T.Color(0xffab62);
  let last = -1;
  return {
    sun,
    fog,
    update(
      camera: T.Camera,
      t: number,
      night: number,
      indoor: number,
      dusk = 0,
      blood = 0,
    ) {
      const season = seasons[map];
      const warmDusk = dusk * (1 - night);
      fog.color
        .setHex(season.sky)
        .lerp(duskSky, warmDusk * 0.82)
        .lerp(bloodSky, blood * 0.72)
        .lerp(nightSky, night);
      fog.far = 65 - warmDusk * 11 - night * 28;
      light.color
        .setHex(0xfff5dc)
        .lerp(duskLight, warmDusk * 0.7)
        .lerp(fire, indoor)
        .lerp(nightLight, night);
      light.intensity = T.MathUtils.lerp(
        1.57 - 0.16 * warmDusk - 0.33 * night,
        0.6,
        indoor,
      );
      sun.color
        .setHex(season.sun)
        .lerp(duskSun, warmDusk * 0.85)
        .lerp(bloodSun, blood * 0.75)
        .lerp(nightSun, night);
      sun.intensity =
        (1 - indoor) *
        (map === "glow" ? 1.16 : 2.42 - 0.52 * warmDusk - 1.61 * night);
      gl.toneMappingExposure =
        (map === "glow" ? 1.16 : map === "snow" ? 0.94 : 1.06) +
        warmDusk * 0.04 +
        night * 0.14;
      if (indoor < 1 && t - last >= 1 / 30 - 0.001) {
        const grid = 64 / sun.shadow.mapSize.width;
        const x = Math.round(camera.position.x / grid) * grid,
          z = Math.round(camera.position.z / grid) * grid;
        sun.target.position.set(x, 0, z);
        const sunY = T.MathUtils.lerp(48, 22, warmDusk);
        sun.position.set(x - 28 - warmDusk * 10, sunY, z - 18);
        gl.shadowMap.needsUpdate = true;
        last = t;
      }
    },
  };
}
