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
  const wood = new T.MeshStandardMaterial({ color: 0x8f4c1c, roughness: 0.52 });
  const splash = new T.MeshStandardMaterial({ color: 0x3ad452, roughness: 0.42 });
  const steel = new T.MeshStandardMaterial({
    color: 0x1c2228,
    metalness: 0.55,
    roughness: 0.35,
  });
  const stock = new T.Mesh(new T.BoxGeometry(0.048, 0.105, 0.36), wood);
  stock.position.set(0, -0.02, 0.28);
  const fore = new T.Mesh(new T.BoxGeometry(0.04, 0.046, 0.34), splash);
  fore.position.set(0, 0, -0.235);
  const barrel = new T.Mesh(
    new T.CylinderGeometry(0.014, 0.014, 0.62, 12),
    steel,
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.026, -0.36);
  group.add(stock, fore, barrel);
  return group;
}

/** The seeker's long, paint-splattered shotgun rifle. */
export function paintRifle() {
  const prop = new T.Group();
  const fallback = placeholder();
  prop.add(fallback);
  let disposed = false;
  prop.userData.dispose = () => {
    disposed = true;
    disposeTree(prop);
  };
  if (typeof window !== "undefined")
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
 * First-person view model: the splatter-painted shotgun held on the right,
 * paired with the chubby white clay mannequin forearm matching the 3rd-person hunter.
 */
export function heldRifle() {
  const group = new T.Group();
  const rifle = paintRifle();
  group.add(rifle);
  const arm = new T.Mesh(
    new T.CapsuleGeometry(0.084, 0.34, 8, 20),
    new T.MeshStandardMaterial({ color: 0xf4f1eb, roughness: 0.68 }),
  );
  // Chubby white forearm extending from off-screen bottom right to the grip.
  const grip = new T.Vector3(0.01, -0.04, 0.02);
  const elbow = new T.Vector3(0.22, -0.11, 0.24);
  arm.position.copy(grip).lerp(elbow, 0.56);
  arm.quaternion.setFromUnitVectors(
    new T.Vector3(0, 1, 0),
    elbow.clone().sub(grip).normalize(),
  );
  group.add(arm);
  const rest = { x: 0.21, y: -0.26, z: -0.37 };
  group.position.set(rest.x, rest.y, rest.z);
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
      group.position.set(
        rest.x,
        rest.y + amount * 0.014,
        rest.z + amount * 0.065,
      );
      group.rotation.x = 0.07 + amount * 0.17;
    },
  };
}
