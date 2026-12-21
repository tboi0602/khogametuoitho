import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// Built by scripts/build-paint-rifle.py. Origin on the pistol grip, muzzle along -Z.
const url = "/games/tron-trong-tranh/models/paint-rifle.glb";

function disposeTree(root: T.Object3D) {
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    o.geometry.dispose();
    for (const m of Array.isArray(o.material) ? o.material : [o.material])
      m.dispose();
  });
}

/** Simple silhouette shown until the modelled rifle has loaded. */
function placeholder() {
  const group = new T.Group();
  const wood = new T.MeshStandardMaterial({ color: 0x5a2a12, roughness: 0.55 });
  const steel = new T.MeshStandardMaterial({ color: 0x15181c, metalness: 0.6, roughness: 0.35 });
  const stock = new T.Mesh(new T.BoxGeometry(0.045, 0.1, 0.36), wood);
  stock.position.set(0, -0.02, 0.28);
  const fore = new T.Mesh(new T.BoxGeometry(0.036, 0.042, 0.33), wood);
  fore.position.set(0, 0, -0.235);
  const barrel = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.61, 12), steel);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.026, -0.355);
  group.add(stock, fore, barrel);
  return group;
}

/** The seeker's long, paint-splattered rifle. */
export function paintRifle() {
  const prop = new T.Group();
  const fallback = placeholder();
  prop.add(fallback);
  let disposed = false;
  prop.userData.dispose = () => {
    disposed = true;
    disposeTree(prop);
  };
  new GLTFLoader().load(
    url,
    (asset) => {
      if (disposed) return disposeTree(asset.scene);
      prop.remove(fallback);
      disposeTree(fallback);
      asset.scene.traverse((o) => {
        if (o instanceof T.Mesh) o.castShadow = true;
      });
      prop.add(asset.scene);
    },
    undefined,
    () => {},
  );
  return prop;
}

/**
 * First-person view model: the rifle held low on the right, angled toward
 * the crosshair, with the seeker's white mannequin forearm on the grip.
 */
export function heldRifle() {
  const group = new T.Group();
  const rifle = paintRifle();
  group.add(rifle);
  const arm = new T.Mesh(
    new T.CapsuleGeometry(0.068, 0.3, 8, 20),
    new T.MeshStandardMaterial({ color: 0xf1eee6, roughness: 0.72 }),
  );
  // From off-screen bottom right to the pistol grip.
  const grip = new T.Vector3(0, -0.035, 0.0);
  const elbow = new T.Vector3(0.17, -0.09, 0.2);
  arm.position.copy(grip).lerp(elbow, 0.55);
  arm.quaternion.setFromUnitVectors(
    new T.Vector3(0, 1, 0),
    elbow.clone().sub(grip).normalize(),
  );
  group.add(arm);
  const rest = { x: 0.2, y: -0.25, z: -0.36 };
  group.position.set(rest.x, rest.y, rest.z);
  // Point the muzzle slightly inward and up toward the screen centre.
  group.rotation.set(0.07, 0.13, 0.04);
  group.userData.dispose = () => {
    rifle.userData.dispose?.();
    arm.geometry.dispose();
    (arm.material as T.Material).dispose();
  };
  return {
    group,
    /** Recoil: push back and tip the muzzle up after a shot (0..1). */
    kick(amount: number) {
      group.position.set(rest.x, rest.y + amount * 0.012, rest.z + amount * 0.06);
      group.rotation.x = 0.07 + amount * 0.16;
    },
  };
}
