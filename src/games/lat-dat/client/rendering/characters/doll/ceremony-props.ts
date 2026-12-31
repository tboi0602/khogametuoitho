import * as T from "three";
import { ARM_SCALE, PART_INDEX } from "../../../../logic/ragdoll/anatomy";
import type { CeremonyRole } from "../../../../logic/solo/hide-seek/ceremony";
import type { DollModel } from "./body";
import { mergeClay } from "./merge-clay";
import { HEAD_CENTER, HEAD_R, HEAD_STRETCH } from "./proportions";

export type CeremonyGear = {
  update(time: number, animateFlag?: boolean): void;
  dispose(): void;
};

/** Exact visual palm center in `sockets[PART_INDEX.lowerArmL/R]` local space (accounts for `ARM_SCALE`). */
const HAND_SOCKET_Y = -(0.35 * ARM_SCALE - 0.15);

type SharedAssets = {
  beret: T.Group;
  pole: T.Group;
  snareDrum: T.Group;
  bassDrum: T.Group;
  stickL: T.Group;
  stickR: T.Group;
  malletL: T.Group;
  malletR: T.Group;
  trumpet: T.Group;
};

let cachedAssets: SharedAssets | null = null;

function bakeSingle(group: T.Group): T.Group {
  const baked = mergeClay([group]);
  baked.traverse((o) => {
    o.castShadow = false;
  });
  group.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.geometry.dispose();
      (o.material as T.Material).dispose();
    }
  });
  return baked;
}

function buildDrumArchetype(bigDrum: boolean): T.Group {
  const blueShell = new T.MeshStandardMaterial({ color: "#155eef", roughness: 0.36, metalness: 0.22 });
  const headSkin = new T.MeshStandardMaterial({ color: "#ffffff", roughness: 0.58 });
  const chrome = new T.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.24, metalness: 0.82 });
  const strapMat = new T.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.76 });

  const drumGroup = new T.Group();
  // Trống cái (`bigDrum`) is ~2x wider & deeper and slung prominently diagonally across the chest/waist,
  // while the 4 side `trống con` are compact & level (matching the THCS Nguyễn Thái Bình ceremony photo!).
  const radius = bigDrum ? 0.36 : 0.19;
  const height = bigDrum ? 0.38 : 0.17;
  drumGroup.position.set(0, bigDrum ? -0.06 : -0.22, bigDrum ? 0.74 : 0.57);
  drumGroup.rotation.set(bigDrum ? 0.58 : 0.18, bigDrum ? 0.08 : 0, bigDrum ? -0.34 : 0);

  const shell = new T.Mesh(new T.CylinderGeometry(radius, radius, height, 20, 1, true), blueShell);
  const topHead = new T.Mesh(new T.CylinderGeometry(radius * 0.99, radius * 0.99, 0.018, 20), headSkin);
  topHead.position.y = height / 2;
  const botHead = new T.Mesh(new T.CylinderGeometry(radius * 0.99, radius * 0.99, 0.018, 20), headSkin);
  botHead.position.y = -height / 2;
  drumGroup.add(shell, topHead, botHead);

  for (const s of [-1, 1]) {
    const rim = new T.Mesh(new T.TorusGeometry(radius + 0.01, bigDrum ? 0.02 : 0.014, 7, 20), chrome);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = s * (height / 2 - 0.006);
    drumGroup.add(rim);
  }

  const lugCount = bigDrum ? 10 : 6;
  for (let i = 0; i < lugCount; i++) {
    const a = (i / lugCount) * Math.PI * 2;
    const lug = new T.Mesh(new T.CylinderGeometry(0.01, 0.01, height * 0.92, 6), chrome);
    lug.position.set(Math.sin(a) * (radius + 0.013), 0, Math.cos(a) * (radius + 0.013));
    drumGroup.add(lug);
  }

  // Neat white shoulder harness tucked cleanly behind the drum shell (never sticking out over drumhead!)
  for (const s of bigDrum ? [-1, 1] : [1]) {
    const strap = new T.Mesh(new T.BoxGeometry(0.048, 0.44, 0.014), strapMat);
    strap.position.set(s * (bigDrum ? 0.16 : 0.1), 0.12, -radius * 0.88);
    strap.rotation.set(0.55, 0, -s * 0.25);
    drumGroup.add(strap);
  }
  return bakeSingle(drumGroup);
}

function buildStickArchetype(inward: number, bassMallet: boolean): T.Group {
  const stickMat = new T.MeshStandardMaterial({ color: "#d6a46c", roughness: 0.65 });
  const tipMat = new T.MeshStandardMaterial({ color: "#ffffff", roughness: 0.58 });
  const stick = new T.Group();
  stick.position.set(0, HAND_SOCKET_Y, 0);
  stick.rotation.set(bassMallet ? -0.18 : -0.26, 0, inward);
  const len = bassMallet ? 0.42 : 0.38;
  const shaft = new T.Mesh(new T.CylinderGeometry(0.014, 0.017, len, 7), stickMat);
  shaft.position.y = -len * 0.44;
  const tip = new T.Mesh(new T.SphereGeometry(bassMallet ? 0.045 : 0.023, 8, 7), tipMat);
  tip.position.y = -len * 0.92;
  stick.add(shaft, tip);
  return bakeSingle(stick);
}

function getSharedAssets(): SharedAssets {
  if (cachedAssets) return cachedAssets;

  const redFelt = new T.MeshStandardMaterial({ color: "#b91c2c", roughness: 0.78 });
  const redTrim = new T.MeshStandardMaterial({ color: "#d62839", roughness: 0.62 });
  const gold = new T.MeshStandardMaterial({ color: "#f6c945", roughness: 0.26, metalness: 0.76 });
  const wood = new T.MeshStandardMaterial({ color: "#8c562c", roughness: 0.72 });

  // 1. Burgundy-red ceremonial beret (`mũ nồi đỏ`) -> 1 draw call shared across all 13 members
  const beretHolder = new T.Group();
  beretHolder.position.set(HEAD_CENTER[0], HEAD_CENTER[1], HEAD_CENTER[2]);
  const beret = new T.Group();
  beret.position.set(0.015, HEAD_R * HEAD_STRETCH * 0.76, -0.02);
  beret.rotation.set(-0.2, 0, -0.14);
  const beretBand = new T.Mesh(new T.CylinderGeometry(HEAD_R * 1.07, HEAD_R * 1.03, HEAD_R * 0.28, 20), redTrim);
  const beretCrown = new T.Mesh(new T.SphereGeometry(HEAD_R * 1.24, 20, 12), redFelt);
  beretCrown.scale.set(1.04, 0.36, 1.02);
  beretCrown.position.set(-0.02, HEAD_R * 0.22, -0.01);
  const beretPin = new T.Mesh(new T.CylinderGeometry(0.012, 0.015, 0.05, 6), redFelt);
  beretPin.position.set(-0.02, HEAD_R * 0.44, -0.01);
  const badge = new T.Mesh(new T.CircleGeometry(0.052, 10), gold);
  badge.position.set(0.07, 0.02, HEAD_R * 1.075);
  beret.add(beretBand, beretCrown, beretPin, badge);
  beretHolder.add(beret);

  // 2. Wooden flagpole + golden finial -> 1 draw call
  const poleGroup = new T.Group();
  poleGroup.position.set(0, HAND_SOCKET_Y, 0);
  poleGroup.rotation.set(Math.PI / 2, 0, 0);
  const poleMesh = new T.Mesh(new T.CylinderGeometry(0.026, 0.03, 2.8, 10), wood);
  poleMesh.position.y = 0.36;
  const finial = new T.Mesh(new T.SphereGeometry(0.06, 10, 8), gold);
  finial.position.y = 1.8;
  poleGroup.add(poleMesh, finial);

  // 3. Gleaming golden brass bugle/trumpet (`kèn đồng`) mounted directly at the trumpeter's mouth
  //    pointing 100% HORIZONTALLY STRAIGHT FORWARD (+Z) in unison while both raised hands cradle underneath!
  const bugle = new T.Group();
  bugle.position.set(HEAD_CENTER[0], HEAD_CENTER[1] - 0.11, HEAD_CENTER[2] + HEAD_R * 0.94);
  const mouthpiece = new T.Mesh(new T.CylinderGeometry(0.022, 0.014, 0.06, 8), gold);
  mouthpiece.rotation.x = Math.PI / 2;
  mouthpiece.position.z = 0.03;
  const tube = new T.Mesh(new T.CylinderGeometry(0.022, 0.038, 0.46, 12), gold);
  tube.rotation.x = Math.PI / 2;
  tube.position.z = 0.27;
  const bell = new T.Mesh(new T.CylinderGeometry(0.118, 0.036, 0.19, 16, 1, true), gold);
  bell.rotation.x = Math.PI / 2;
  bell.position.z = 0.58;
  const bellInside = new T.Mesh(
    new T.CircleGeometry(0.112, 16),
    new T.MeshStandardMaterial({ color: "#854d0e", roughness: 0.45, metalness: 0.65 }),
  );
  bellInside.position.z = 0.665;
  const bellRim = new T.Mesh(new T.TorusGeometry(0.118, 0.013, 6, 16), gold);
  bellRim.position.z = 0.675;
  const loop = new T.Mesh(new T.TorusGeometry(0.068, 0.016, 6, 14), gold);
  loop.rotation.y = Math.PI / 2;
  loop.position.set(0, -0.068, 0.28);
  const tasselCord = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 0.11, 6), redTrim);
  tasselCord.position.set(0, -0.08, 0.45);
  const tassel = new T.Mesh(new T.ConeGeometry(0.038, 0.12, 8), redTrim);
  tassel.position.set(0, -0.175, 0.45);
  bugle.add(mouthpiece, tube, bell, bellInside, bellRim, loop, tasselCord, tassel);

  cachedAssets = {
    beret: bakeSingle(beretHolder),
    pole: bakeSingle(poleGroup),
    snareDrum: buildDrumArchetype(false),
    bassDrum: buildDrumArchetype(true),
    stickL: buildStickArchetype(-0.32, false),
    stickR: buildStickArchetype(0.32, false),
    malletL: buildStickArchetype(-0.24, true),
    malletR: buildStickArchetype(0.24, true),
    trumpet: bakeSingle(bugle),
  };
  return cachedAssets;
}

function cloneBaked(template: T.Group): T.Group {
  const copy = template.clone(true);
  copy.traverse((o) => {
    o.castShadow = false;
  });
  return copy;
}

function makeFlagTexture() {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 176;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#df1b29";
  ctx.fillRect(0, 0, 256, 176);
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 7;
  ctx.strokeRect(5, 5, 246, 166);
  ctx.fillStyle = "#fde047";
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    const r = i % 2 ? 23 : 56;
    const px = 128 + Math.sin(a) * r;
    const py = 88 - Math.cos(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/**
 * Attaches merged, shared-geometry Vietnamese Đội Nghi Lễ props onto a ragdoll `DollModel`'s
 * mounted skeleton sockets (~1 draw call per instrument, zero redundant material allocations!).
 */
export function attachCeremonyGear(model: DollModel, role: CeremonyRole, bigDrum = false): CeremonyGear {
  const assets = getSharedAssets();
  const attached: { parent: T.Object3D; node: T.Object3D }[] = [];
  const ownedGeos: T.BufferGeometry[] = [];
  const ownedMats: T.Material[] = [];
  const ownedTexs: T.Texture[] = [];

  const addTo = (partIndex: number, node: T.Object3D) => {
    const socket = model.sockets[partIndex];
    socket.add(node);
    attached.push({ parent: socket, node });
  };

  // 1. Burgundy-red ceremonial beret on head socket (1 draw call)
  addTo(PART_INDEX.head, cloneBaked(assets.beret));

  let flagCloth: T.Mesh | null = null;
  let flagBasePos: Float32Array | null = null;
  let lastWaveAt = -1;

  // 2. Role-specific merged instrument / flag prop
  if (role === "flag") {
    addTo(PART_INDEX.lowerArmR, cloneBaked(assets.pole));

    const clothAnchor = new T.Group();
    clothAnchor.position.set(0, HAND_SOCKET_Y, 0);
    clothAnchor.rotation.set(Math.PI / 2, 0, 0);

    const flagTex = makeFlagTexture();
    if (flagTex) ownedTexs.push(flagTex);
    const flagGeo = new T.PlaneGeometry(1.06, 0.7, 8, 3);
    flagGeo.translate(0.53, 0, 0);
    ownedGeos.push(flagGeo);
    flagBasePos = new Float32Array(flagGeo.attributes.position.array);
    const flagMat = new T.MeshStandardMaterial({
      ...(flagTex ? { map: flagTex } : { color: "#df1b29" }),
      roughness: 0.72,
      side: T.DoubleSide,
    });
    ownedMats.push(flagMat);
    flagCloth = new T.Mesh(flagGeo, flagMat);
    flagCloth.castShadow = false;
    flagCloth.position.set(0.02, 1.38, 0);
    flagCloth.rotation.y = Math.PI * 0.45;
    clothAnchor.add(flagCloth);
    addTo(PART_INDEX.lowerArmR, clothAnchor);
  } else if (role === "drum") {
    addTo(PART_INDEX.chest, cloneBaked(bigDrum ? assets.bassDrum : assets.snareDrum));
    addTo(PART_INDEX.lowerArmL, cloneBaked(bigDrum ? assets.malletL : assets.stickL));
    addTo(PART_INDEX.lowerArmR, cloneBaked(bigDrum ? assets.malletR : assets.stickR));
  } else if (role === "trumpet") {
    addTo(PART_INDEX.head, cloneBaked(assets.trumpet));
  }

  return {
    update(time: number, animateFlag = true) {
      if (!flagCloth || !flagBasePos || !animateFlag) return;
      // 30Hz flag ripple keeps cloth silky while halving dynamic vertex uploads
      if (lastWaveAt >= 0 && Math.abs(time - lastWaveAt) < 1 / 30) return;
      lastWaveAt = time;
      const pos = flagCloth.geometry.attributes.position as T.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const bx = flagBasePos[i * 3];
        const by = flagBasePos[i * 3 + 1];
        const u = Math.max(0, bx / 1.06);
        pos.setZ(i, Math.sin(u * 5.2 - time * 4.2 + by * 2.0) * 0.1 * u);
      }
      pos.needsUpdate = true;
    },
    dispose() {
      for (const { parent, node } of attached) parent.remove(node);
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
      for (const t of ownedTexs) t.dispose();
    },
  };
}
