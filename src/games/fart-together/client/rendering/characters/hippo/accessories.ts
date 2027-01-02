import * as T from "three";
import { clayMaterial } from "../../clay-material";

export type HippoAccessoryRig = {
  group: T.Group;
  propeller?: T.Object3D;
  dispose(): void;
};

/**
 * Builds one of 8 distinct comical clay headgear accessories per seat so even crowded
 * 4–8 player rafts remain instantly readable and hilarious from the 3rd-person camera!
 */
export function createHippoAccessory(seat: number): HippoAccessoryRig {
  const group = new T.Group();
  const geos: T.BufferGeometry[] = [];
  const mats: T.Material[] = [];
  let propeller: T.Object3D | undefined;

  const variant = ((seat % 8) + 8) % 8;

  if (variant === 0) {
    // 0: Golden Mini Crown (Vương miện)
    const goldMat = clayMaterial({ color: "#ffd23f", roughness: 0.34, metalness: 0.25 }, 0.22, true);
    const gemMat = clayMaterial({ color: "#ff3b6b", roughness: 0.25 }, 0.24, true);
    mats.push(goldMat, gemMat);

    const bandGeo = new T.CylinderGeometry(0.19, 0.17, 0.16, 12);
    const spikeGeo = new T.ConeGeometry(0.055, 0.16, 6);
    const gemGeo = new T.SphereGeometry(0.04, 8, 6);
    geos.push(bandGeo, spikeGeo, gemGeo);

    const band = new T.Mesh(bandGeo, goldMat);
    band.position.set(0.32, 1.32, 0);
    group.add(band);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const sp = new T.Mesh(spikeGeo, goldMat);
      sp.position.set(0.32 + Math.cos(a) * 0.15, 1.44, Math.sin(a) * 0.15);
      group.add(sp);
    }
    const gem = new T.Mesh(gemGeo, gemMat);
    gem.position.set(0.49, 1.33, 0);
    group.add(gem);
  } else if (variant === 1) {
    // 1: Cute Green Lotus Leaf Hat (Nón lá sen)
    const leafMat = clayMaterial({ color: "#3cb35b", roughness: 0.55 }, 0.16, true);
    const stemMat = clayMaterial({ color: "#277d3e", roughness: 0.65 }, 0.1);
    mats.push(leafMat, stemMat);

    const capGeo = new T.ConeGeometry(0.46, 0.24, 14);
    const stemGeo = new T.CylinderGeometry(0.025, 0.035, 0.22, 6);
    geos.push(capGeo, stemGeo);

    const cap = new T.Mesh(capGeo, leafMat);
    cap.position.set(0.3, 1.37, 0);
    const stem = new T.Mesh(stemGeo, stemMat);
    stem.position.set(0.28, 1.54, 0);
    stem.rotation.z = 0.22;
    group.add(cap, stem);
  } else if (variant === 2) {
    // 2: Sky-Blue Swim / Snorkel Goggles on Forehead (Kính bơi)
    const strapMat = clayMaterial({ color: "#243b55", roughness: 0.6 }, 0.08);
    const rimMat = clayMaterial({ color: "#ff9f1c", roughness: 0.42 }, 0.18, true);
    const lensMat = clayMaterial({ color: "#64dfdf", roughness: 0.18, metalness: 0.15 }, 0.26, true);
    mats.push(strapMat, rimMat, lensMat);

    const strapGeo = new T.TorusGeometry(0.41, 0.045, 8, 22);
    strapGeo.rotateX(Math.PI / 2);
    const rimGeo = new T.TorusGeometry(0.115, 0.032, 8, 14);
    rimGeo.rotateY(Math.PI / 2);
    const lensGeo = new T.CylinderGeometry(0.1, 0.1, 0.04, 12);
    lensGeo.rotateZ(Math.PI / 2);
    geos.push(strapGeo, rimGeo, lensGeo);

    const strap = new T.Mesh(strapGeo, strapMat);
    strap.position.set(0.36, 1.19, 0);
    group.add(strap);
    for (const lz of [-0.15, 0.15]) {
      const rim = new T.Mesh(rimGeo, rimMat);
      rim.position.set(0.68, 1.21, lz);
      const lens = new T.Mesh(lensGeo, lensMat);
      lens.position.set(0.69, 1.21, lz);
      group.add(rim, lens);
    }
  } else if (variant === 3) {
    // 3: Fiery Red Headband with Trailing Ninja Tails (Băng đô chiến binh)
    const redMat = clayMaterial({ color: "#e63946", roughness: 0.5 }, 0.18, true);
    mats.push(redMat);

    const bandGeo = new T.TorusGeometry(0.415, 0.055, 8, 24);
    bandGeo.rotateX(Math.PI / 2);
    const tailGeo = new T.BoxGeometry(0.34, 0.07, 0.05);
    geos.push(bandGeo, tailGeo);

    const band = new T.Mesh(bandGeo, redMat);
    band.position.set(0.36, 1.17, 0);
    group.add(band);
    for (const tz of [-0.08, 0.08]) {
      const t = new T.Mesh(tailGeo, redMat);
      t.position.set(-0.16, 1.15, tz);
      t.rotation.set(0, tz * 2.2, -0.25);
      group.add(t);
    }
  } else if (variant === 4) {
    // 4: Sporty Sun Cap (Mũ lưỡi trai)
    const capMat = clayMaterial({ color: "#2563eb", roughness: 0.5 }, 0.18, true);
    const brimMat = clayMaterial({ color: "#fbbf24", roughness: 0.45 }, 0.2, true);
    mats.push(capMat, brimMat);

    const domeGeo = new T.SphereGeometry(0.34, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const brimGeo = new T.BoxGeometry(0.32, 0.045, 0.42);
    geos.push(domeGeo, brimGeo);

    const dome = new T.Mesh(domeGeo, capMat);
    dome.position.set(0.34, 1.18, 0);
    const brim = new T.Mesh(brimGeo, brimMat);
    brim.position.set(0.58, 1.22, 0);
    brim.rotation.z = -0.15;
    group.add(dome, brim);
  } else if (variant === 5) {
    // 5: Cute Big Ribbon Bow (Nơ hồng xinh)
    const bowMat = clayMaterial({ color: "#ff4d8d", roughness: 0.45 }, 0.22, true);
    mats.push(bowMat);

    const knotGeo = new T.SphereGeometry(0.085, 10, 8);
    const wingGeo = new T.ConeGeometry(0.14, 0.24, 8);
    geos.push(knotGeo, wingGeo);

    const knot = new T.Mesh(knotGeo, bowMat);
    knot.position.set(0.3, 1.35, 0);
    const wL = new T.Mesh(wingGeo, bowMat);
    wL.position.set(0.3, 1.37, -0.16);
    wL.rotation.x = Math.PI / 2;
    const wR = new T.Mesh(wingGeo, bowMat);
    wR.position.set(0.3, 1.37, 0.16);
    wR.rotation.x = -Math.PI / 2;
    group.add(knot, wL, wR);
  } else if (variant === 6) {
    // 6: Puffy White Chef Hat (Mũ đầu bếp)
    const whiteMat = clayMaterial({ color: "#ffffff", roughness: 0.52 }, 0.16, true);
    mats.push(whiteMat);

    const bandGeo = new T.CylinderGeometry(0.22, 0.2, 0.18, 12);
    const puffGeo = new T.SphereGeometry(0.17, 10, 8);
    geos.push(bandGeo, puffGeo);

    const band = new T.Mesh(bandGeo, whiteMat);
    band.position.set(0.32, 1.34, 0);
    group.add(band);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const p = new T.Mesh(puffGeo, whiteMat);
      p.position.set(0.32 + Math.cos(a) * 0.11, 1.48, Math.sin(a) * 0.11);
      group.add(p);
    }
  } else {
    // 7: Spinning Propeller Beanie (Mũ chong chóng!)
    const capMat = clayMaterial({ color: "#f97316", roughness: 0.5 }, 0.18, true);
    const bladeMat = clayMaterial({ color: "#fde047", roughness: 0.38 }, 0.22, true);
    mats.push(capMat, bladeMat);

    const domeGeo = new T.SphereGeometry(0.29, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54);
    const bladeGeo = new T.BoxGeometry(0.48, 0.03, 0.1);
    const hubGeo = new T.SphereGeometry(0.06, 8, 6);
    geos.push(domeGeo, bladeGeo, hubGeo);

    const dome = new T.Mesh(domeGeo, capMat);
    dome.position.set(0.32, 1.22, 0);
    group.add(dome);

    const spin = new T.Group();
    spin.position.set(0.32, 1.54, 0);
    const b1 = new T.Mesh(bladeGeo, bladeMat);
    const b2 = new T.Mesh(bladeGeo, bladeMat);
    b2.rotation.y = Math.PI / 2;
    const hub = new T.Mesh(hubGeo, capMat);
    spin.add(b1, b2, hub);
    group.add(spin);
    propeller = spin;
  }

  return {
    group,
    propeller,
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
