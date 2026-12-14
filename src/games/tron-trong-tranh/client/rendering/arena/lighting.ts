import type { MapId } from "../../../logic/maps/catalog";
import * as T from "three";
export function lightArena(
  scene: T.Group,
  renderer: T.WebGLRenderer,
  id: MapId,
) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const outdoors = id !== "gallery" && id !== "school";
  scene.add(
    new T.HemisphereLight(
      outdoors ? 0xfffaff : 0xfff9eb,
      outdoors ? 0xc8cada : 0xc3a486,
      id === "gallery" ? 2.3 : outdoors ? 1.88 : 1.62,
    ),
  );
  const sun = new T.DirectionalLight(0xffefc2, 1.75);
  sun.position.set(-5.9, 3.29, 2.4);
  sun.target.position.set(0, 0, -1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -9,
    right: 9,
    bottom: -7,
    top: 7,
    near: 0.08,
    far: 19,
  });
  if (outdoors) {
    sun.position.set(-9, 18, 9);
    sun.intensity = 2.15;
    Object.assign(sun.shadow.camera, {
      left: -21,
      right: 21,
      bottom: -21,
      top: 21,
      far: 51,
    });
  }
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00032;
  sun.shadow.normalBias = 0.012;
  scene.add(sun, sun.target);
  if (id === "gallery")
    for (const z of [-6, 1, 8]) {
      const lamp = new T.PointLight(0xffe3b8, 19, 11, 1.6);
      lamp.position.set(0, 4.8, z);
      scene.add(lamp);
    }
  if (id === "school")
    for (const x of [-4, 2, 11]) {
      const lamp = new T.PointLight(0xffdb9e, 5, 5.6, 1.5);
      lamp.position.set(x, 2.92, x > 7 ? 0 : -2.9);
      scene.add(lamp);
    }
  return {
    dispose() {
      sun.shadow.dispose();
    },
  };
}
