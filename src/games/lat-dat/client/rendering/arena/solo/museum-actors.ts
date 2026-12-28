import * as T from "three";
import type { Look } from "../../../../logic/look";
import { HAND_LOCAL, PART_INDEX } from "../../../../logic/ragdoll/anatomy";
import { readBody } from "../../../../logic/snapshot";
import { ART_PALETTE, ARTWORKS } from "../../../../logic/solo/museum/artworks";
import type { MuseumView } from "../../../../logic/solo/museum/simulation";
import type { SoloView } from "../../../../logic/solo/snapshot";
import { buildDoll, type DollModel } from "../../characters/doll/body";
import type { DollMesh } from "../../characters/doll/doll-mesh";
import type { DollVisibility } from "../../characters/doll/visibility";
import { placeNode } from "../../stage";

const UV_STAIN_TINT = new T.Color("#f0abfc");

function sameLook(a: Look, b: Look): boolean {
  return (
    a.skin === b.skin &&
    a.hair === b.hair &&
    a.style === b.style &&
    a.shirt === b.shirt &&
    a.pants === b.pants &&
    a.outfit === b.outfit &&
    a.cut === b.cut &&
    a.face === b.face &&
    a.nose === b.nose &&
    a.hat === b.hat &&
    a.glasses === b.glasses
  );
}

/** Disable shadow-map rendering on background visitor NPCs to keep 60 FPS silky smooth. */
function disableShadows(root: T.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof T.Mesh) obj.castShadow = false;
  });
}

/**
 * Manages live 3D museum actors:
 * - Full physics-ragdoll Lật Đật dolls for all gallery NPC visitors & extra AI Police officers
 *   (rendered directly from Rapier 11-body snapshots so NPCs walk, sway, climb stairs, and admire identically to players!)
 * - Volumetric purple UV flashlight cones (pure GPU-cheap translucent beams, zero extra PointLights!)
 * - Floating golden keys on keyholders & glowing neon paint-stain aura on stained thieves
 */
export function createMuseumActors(parent: T.Group) {
  const npcDolls = new Map<string, { doll: DollModel; look: Look; visitor: boolean }>();

  // UV handheld flashlight + volumetric cone pool (up to 9 simultaneous officers — pure GPU-cheap beam!)
  const coneGeo = new T.ConeGeometry(2, 5.2, 14, 1, true);
  coneGeo.translate(0, -2.6, 0);
  coneGeo.rotateX(-Math.PI / 2);
  const coneMat = new T.MeshBasicMaterial({
    color: "#b366ff",
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
  });
  const torchBodyGeo = new T.CylinderGeometry(0.042, 0.036, 0.28, 10).rotateX(Math.PI / 2);
  const torchBodyMat = new T.MeshStandardMaterial({ color: "#1e293b", roughness: 0.35, metalness: 0.7 });
  const torchHeadGeo = new T.CylinderGeometry(0.068, 0.044, 0.09, 10).rotateX(Math.PI / 2);
  const torchHeadMat = new T.MeshStandardMaterial({ color: "#334155", roughness: 0.3, metalness: 0.75 });
  const torchLensGeo = new T.CircleGeometry(0.06, 10);
  const torchLensMat = new T.MeshBasicMaterial({ color: "#e879f9" });
  const cones = Array.from({ length: 9 }, () => {
    const rig = new T.Group();
    const body = new T.Mesh(torchBodyGeo, torchBodyMat);
    const head = new T.Mesh(torchHeadGeo, torchHeadMat);
    head.position.z = 0.16;
    const lens = new T.Mesh(torchLensGeo, torchLensMat);
    lens.position.z = 0.208;
    const beam = new T.Mesh(coneGeo, coneMat);
    beam.position.z = 0.21;
    rig.add(body, head, lens, beam);
    rig.visible = false;
    parent.add(rig);
    return {rig, beam};
  });

  // Floating golden Key indicators (up to 4 holders)
  const keyGeo = new T.TorusGeometry(0.14, 0.04, 8, 14);
  const keyShaftGeo = new T.BoxGeometry(0.06, 0.24, 0.05);
  const keyMat = new T.MeshStandardMaterial({
    color: "#ffd54a",
    emissive: "#b87900",
    emissiveIntensity: 0.4,
    roughness: 0.35,
    metalness: 0.6,
  });
  const keys = Array.from({ length: 4 }, () => {
    const g = new T.Group();
    const ring = new T.Mesh(keyGeo, keyMat);
    ring.position.y = 0.14;
    const shaft = new T.Mesh(keyShaftGeo, keyMat);
    shaft.position.y = -0.05;
    g.add(ring, shaft);
    g.visible = false;
    parent.add(g);
    return g;
  });

  // Neon UV paint-stain glow spheres on stained thieves' hands
  const stainGeo = new T.SphereGeometry(0.2, 10, 8);
  const stains = Array.from({ length: 6 }, () => {
    const mat = new T.MeshBasicMaterial({ color: "#f472b6", transparent: true, opacity: 0.72, depthWrite: false });
    const mesh = new T.Mesh(stainGeo, mat);
    mesh.visible = false;
    parent.add(mesh);
    return { mesh, mat };
  });

  // 3D Heist Props: Camera + Flash burst (Stage 1: photo) & Paintbrush (Stage 2: draw)!
  const camBodyGeo = new T.BoxGeometry(0.28, 0.18, 0.12);
  const camBodyMat = new T.MeshStandardMaterial({ color: "#1e293b", roughness: 0.4, metalness: 0.4 });
  const camLensGeo = new T.CylinderGeometry(0.06, 0.06, 0.08, 10).rotateX(Math.PI / 2);
  const camLensMat = new T.MeshStandardMaterial({ color: "#38bdf8", emissive: "#0284c7", emissiveIntensity: 0.5 });
  const flashGeo = new T.SphereGeometry(0.32, 10, 8);
  const cameras = Array.from({ length: 3 }, () => {
    const g = new T.Group();
    const body = new T.Mesh(camBodyGeo, camBodyMat);
    const lens = new T.Mesh(camLensGeo, camLensMat);
    lens.position.z = 0.08;
    const flashMat = new T.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0, depthWrite: false });
    const flash = new T.Mesh(flashGeo, flashMat);
    flash.position.z = 0.2;
    g.add(body, lens, flash);
    g.visible = false;
    parent.add(g);
    return { group: g, flash, flashMat };
  });

  const brushShaftGeo = new T.CylinderGeometry(0.02, 0.025, 0.36, 8);
  const brushShaftMat = new T.MeshStandardMaterial({ color: "#b45309", roughness: 0.6 });
  const brushTipGeo = new T.ConeGeometry(0.036, 0.1, 8);
  const brushTipMat = new T.MeshStandardMaterial({ color: "#facc15", roughness: 0.4 });
  const brushes = Array.from({ length: 3 }, () => {
    const g = new T.Group();
    const shaft = new T.Mesh(brushShaftGeo, brushShaftMat);
    const tip = new T.Mesh(brushTipGeo, brushTipMat);
    tip.position.y = 0.22;
    g.add(shaft, tip);
    g.visible = false;
    parent.add(g);
    return g;
  });

  // 3D Thief Loot Bag + Rolled Canvas prop for Step 3b (`bag`: stashing real painting into bag!)
  const sackGeo = new T.SphereGeometry(0.24, 10, 8).scale(0.95, 1.15, 0.78);
  const sackMat = new T.MeshStandardMaterial({ color: "#27272a", roughness: 0.8 });
  const sackCollarGeo = new T.TorusGeometry(0.14, 0.032, 6, 12).rotateX(Math.PI / 2);
  const sackCollarMat = new T.MeshStandardMaterial({ color: "#facc15", roughness: 0.45 });
  const stashCanvasGeo = new T.BoxGeometry(0.42, 0.34, 0.045);
  const stashCanvasMat = new T.MeshStandardMaterial({ color: "#d4af37", roughness: 0.5 });
  const lootBags = Array.from({ length: ARTWORKS.length }, () => {
    const g = new T.Group();
    const sack = new T.Mesh(sackGeo, sackMat);
    const collar = new T.Mesh(sackCollarGeo, sackCollarMat);
    collar.position.y = 0.22;
    const canvasProp = new T.Mesh(stashCanvasGeo, stashCanvasMat);
    canvasProp.position.set(0, 0.44, 0.06);
    g.add(sack, collar, canvasProp);
    g.visible = false;
    parent.add(g);
    return { group: g, canvasProp };
  });

  // 3D Floating Police Head Indicator (flashing red-blue siren bar + gold sheriff emblem) so Police keep their chosen Skin A!
  const barBaseGeo = new T.BoxGeometry(0.46, 0.08, 0.14);
  const barBaseMat = new T.MeshStandardMaterial({ color: "#0f172a", roughness: 0.35, metalness: 0.65 });
  const domeGeo = new T.BoxGeometry(0.16, 0.1, 0.12);
  const starGeo = new T.OctahedronGeometry(0.085);
  const starMat = new T.MeshStandardMaterial({
    color: "#facc15",
    emissive: "#ca8a04",
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.75,
  });
  const redBeaconMat = new T.MeshStandardMaterial({
    color: "#ef4444",
    emissive: "#ef4444",
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });
  const blueBeaconMat = new T.MeshStandardMaterial({
    color: "#3b82f6",
    emissive: "#3b82f6",
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });
  const policeMarks = Array.from({ length: 10 }, () => {
    const g = new T.Group();
    const base = new T.Mesh(barBaseGeo, barBaseMat);
    const red = new T.Mesh(domeGeo, redBeaconMat);
    red.position.set(-0.14, 0.07, 0);
    const blue = new T.Mesh(domeGeo, blueBeaconMat);
    blue.position.set(0.14, 0.07, 0);
    const star = new T.Mesh(starGeo, starMat);
    star.position.set(0, 0.09, 0);
    g.add(base, red, blue, star);
    g.visible = false;
    parent.add(g);
    return { group: g, star };
  });

  function sync(
    m: MuseumView,
    view: SoloView,
    visibility: DollVisibility,
    mesh: DollMesh,
    dt: number,
  ) {
    // 1. Sync physics-driven NPC visitor & AI officer Lật Đật dolls from their live Rapier bodies!
    const liveIds = new Set(m.npcs.map((n) => n.id));
    for (const [id, entry] of npcDolls) {
      if (!liveIds.has(id)) {
        parent.remove(entry.doll.root);
        entry.doll.dispose();
        npcDolls.delete(id);
      }
    }
    for (const npc of m.npcs) {
      if (!npc.b.length) continue;
      const isVisitor = npc.kind === "visitor";
      let entry = npcDolls.get(npc.id);
      if (!entry) {
        const doll = buildDoll(npc.look, mesh);
        if (isVisitor) disableShadows(doll.root);
        parent.add(doll.root);
        entry = { doll, look: { ...npc.look }, visitor: isVisitor };
        npcDolls.set(npc.id, entry);
      } else if (!sameLook(entry.look, npc.look)) {
        entry.doll.setLook(npc.look);
        if (entry.visitor) disableShadows(entry.doll.root);
        entry.look = { ...npc.look };
      }
      const root = entry.doll.root;
      const poseDt = root.visible ? dt : 0;
      root.visible = visibility.needsPose(npc.b, !isVisitor);
      if (!root.visible) continue;
      entry.doll.parts.forEach((part, i) => placeNode(part, npc.b, i));
      entry.doll.update(poseDt);
    }

    // 2. Position 3D Handheld UV Flashlight + Beam right in every active Police officer's right hand!
    const tmpQuat = new T.Quaternion();
    const palmOff = new T.Vector3();
    let coneIdx = 0;
    for (const light of m.beams) {
      if (coneIdx >= cones.length) break;
      const f = view.fighters.find(x => x.id === light.id && !x.out) ?? m.npcs.find(n => n.id === light.id);
      if (!f?.b.length) continue;
      const arm = readBody(f.b, PART_INDEX.lowerArmR);
      tmpQuat.set(arm.qx, arm.qy, arm.qz, arm.qw);
      palmOff.set(...HAND_LOCAL).applyQuaternion(tmpQuat);
      const { rig, beam } = cones[coneIdx++];
      rig.position.set(arm.x + palmOff.x, arm.y + palmOff.y, arm.z + palmOff.z);
      rig.rotation.set(-light.pitch, light.yaw, 0, "YXZ");
      beam.scale.setScalar(Math.max(0, light.range - 0.21) / 5.2);
      rig.visible = true;
    }
    for (let i = coneIdx; i < cones.length; i++) cones[i].rig.visible = false;

    // 3. Position floating golden Keys on keyholders (3D pelvis position!)
    let keyIdx = 0;
    for (const holderId of m.keyHolders) {
      if (keyIdx >= keys.length) break;
      const f = view.fighters.find((x) => x.id === holderId && !x.out && x.b.length);
      if (!f) continue;
      const p = readBody(f.b, PART_INDEX.pelvis);
      const k = keys[keyIdx++];
      k.position.set(p.x + Math.cos(f.yaw) * 0.42, p.y + 0.15 + Math.sin(view.seconds * 4) * 0.06, p.z - Math.sin(f.yaw) * 0.42);
      k.rotation.y = view.seconds * 2.2;
      k.visible = true;
    }
    for (const npc of m.npcs) {
      if (npc.kind !== "officer" || !npc.hasKey || !npc.b.length || keyIdx >= keys.length) continue;
      const p = readBody(npc.b, PART_INDEX.pelvis);
      const k = keys[keyIdx++];
      k.position.set(p.x + Math.cos(npc.yaw) * 0.42, p.y + 0.15 + Math.sin(view.seconds * 4) * 0.06, p.z - Math.sin(npc.yaw) * 0.42);
      k.rotation.y = view.seconds * 2.2;
      k.visible = true;
    }
    for (let i = keyIdx; i < keys.length; i++) keys[i].visible = false;

    // 4. Position neon UV paint stains on thieves' hands when revealed
    let stainIdx = 0;
    for (const s of m.stained) {
      if (stainIdx >= stains.length) break;
      const f = view.fighters.find((x) => x.id === s.id && !x.out && x.b.length);
      if (!f) continue;
      const hand = readBody(f.b, PART_INDEX.lowerArmR);
      const st = stains[stainIdx++];
      st.mat.color.set(ART_PALETTE[s.color] ?? "#ec4899").lerp(UV_STAIN_TINT, 0.45);
      st.mesh.position.set(hand.x, hand.y - 0.15, hand.z);
      st.mesh.scale.setScalar(0.85 + 0.25 * Math.sin(view.seconds * 8));
      st.mesh.visible = true;
    }
    for (let i = stainIdx; i < stains.length; i++) stains[i].mesh.visible = false;

    // 5. Position 3D Heist Props (Camera during `photo`, Paintbrush during `draw`, Loot Bag + Canvas during `bag`!)
    let camIdx = 0;
    let brushIdx = 0;
    let bagIdx = 0;
    for (const h of m.heists) {
      const f = view.fighters.find((x) => x.id === h.id && !x.out && x.b.length);
      if (!f) continue;
      if (h.stage === "photo" && camIdx < cameras.length) {
        const head = readBody(f.b, PART_INDEX.head);
        const cam = cameras[camIdx++];
        cam.group.position.set(head.x + Math.sin(f.yaw) * 0.42, head.y - 0.06, head.z + Math.cos(f.yaw) * 0.42);
        cam.group.rotation.set(0, f.yaw, 0);
        cam.flash.visible = false;
        cam.group.visible = true;
      } else if (h.stage === "draw" && brushIdx < brushes.length) {
        const hand = readBody(f.b, PART_INDEX.lowerArmR);
        const br = brushes[brushIdx++];
        br.position.set(hand.x + Math.sin(f.yaw) * 0.12, hand.y - 0.04, hand.z + Math.cos(f.yaw) * 0.12);
        br.rotation.set(Math.PI * 0.35, f.yaw, Math.sin(view.seconds * 9) * 0.35);
        br.visible = true;
      } else if (h.stage === "bag" && bagIdx < lootBags.length) {
        const pelvis = readBody(f.b, PART_INDEX.pelvis);
        const bag = lootBags[bagIdx++];
        // Position bag on right hip & slide the detached painting cleanly down into the sack!
        bag.group.position.set(
          pelvis.x - Math.cos(f.yaw) * 0.36 + Math.sin(f.yaw) * 0.2,
          pelvis.y - 0.12,
          pelvis.z + Math.sin(f.yaw) * 0.36 + Math.cos(f.yaw) * 0.2,
        );
        bag.group.rotation.set(0, f.yaw, 0);
        const tuck = Math.max(0, Math.min(1, h.progress));
        bag.canvasProp.position.set(0, 0.46 - tuck * 0.34, 0.05);
        bag.canvasProp.scale.setScalar(1 - tuck * 0.62);
        bag.group.visible = true;
      }
    }
    for (const item of m.bags) {
      if (bagIdx >= lootBags.length) break;
      const bag = lootBags[bagIdx++];
      const owner = view.fighters.find(f => f.id === item.carrier) ?? m.npcs.find(n => n.id === item.carrier);
      if (item.at) {
        bag.group.position.copy(item.at);
        bag.group.rotation.set(0, 0, 0);
      } else if (owner?.b.length) {
        const hip = readBody(owner.b, PART_INDEX.pelvis);
        bag.group.position.set(hip.x - Math.sin(owner.yaw) * 0.37,
          hip.y + 0.28 + Math.sin(view.seconds * 6) * 0.025, hip.z - Math.cos(owner.yaw) * 0.37);
        bag.group.rotation.set(0, owner.yaw, 0);
      } else {
        bag.group.visible = false;
        continue;
      }
      bag.canvasProp.position.set(0, 0.29, 0);
      bag.canvasProp.scale.setScalar(0.55);
      bag.group.visible = true;
    }
    for (let i = camIdx; i < cameras.length; i++) cameras[i].group.visible = false;
    for (let i = brushIdx; i < brushes.length; i++) brushes[i].visible = false;
    for (let i = bagIdx; i < lootBags.length; i++) lootBags[i].group.visible = false;

    // 6. Position 3D Floating Police Head Siren/Badge above EVERY Police officer (preserves player's chosen Skin A!)
    const flash = Math.sin(view.seconds * 11) >= 0;
    redBeaconMat.emissiveIntensity = flash ? 1.8 : 0.25;
    blueBeaconMat.emissiveIntensity = flash ? 0.25 : 1.8;
    const bob = Math.sin(view.seconds * 3.6) * 0.04;
    let markIdx = 0;
    for (const copId of m.police) {
      if (markIdx >= policeMarks.length) break;
      const f = view.fighters.find((x) => x.id === copId && !x.out && x.b.length);
      if (!f) continue;
      const head = readBody(f.b, PART_INDEX.head);
      const mk = policeMarks[markIdx++];
      mk.group.position.set(head.x, head.y + 0.56 + bob, head.z);
      mk.group.rotation.set(0, f.yaw, 0);
      mk.star.rotation.y = view.seconds * 3.0;
      mk.group.visible = true;
    }
    for (const npc of m.npcs) {
      if (npc.kind !== "officer" || !npc.b.length || markIdx >= policeMarks.length) continue;
      const head = readBody(npc.b, PART_INDEX.head);
      const mk = policeMarks[markIdx++];
      mk.group.position.set(head.x, head.y + 0.56 + bob, head.z);
      mk.group.rotation.set(0, npc.yaw, 0);
      mk.star.rotation.y = view.seconds * 3.0;
      mk.group.visible = true;
    }
    for (let i = markIdx; i < policeMarks.length; i++) policeMarks[i].group.visible = false;
  }

  return {
    sync,
    dispose() {
      for (const entry of npcDolls.values()) {
        parent.remove(entry.doll.root);
        entry.doll.dispose();
      }
      npcDolls.clear();
      coneGeo.dispose();
      coneMat.dispose();
      torchBodyGeo.dispose();
      torchBodyMat.dispose();
      torchHeadGeo.dispose();
      torchHeadMat.dispose();
      torchLensGeo.dispose();
      torchLensMat.dispose();
      keyGeo.dispose();
      keyShaftGeo.dispose();
      keyMat.dispose();
      stainGeo.dispose();
      for (const s of stains) s.mat.dispose();
      camBodyGeo.dispose();
      camBodyMat.dispose();
      camLensGeo.dispose();
      camLensMat.dispose();
      flashGeo.dispose();
      for (const c of cameras) c.flashMat.dispose();
      brushShaftGeo.dispose();
      brushShaftMat.dispose();
      brushTipGeo.dispose();
      brushTipMat.dispose();
      sackGeo.dispose();
      sackMat.dispose();
      sackCollarGeo.dispose();
      sackCollarMat.dispose();
      stashCanvasGeo.dispose();
      stashCanvasMat.dispose();
      barBaseGeo.dispose();
      barBaseMat.dispose();
      domeGeo.dispose();
      starGeo.dispose();
      starMat.dispose();
      redBeaconMat.dispose();
      blueBeaconMat.dispose();
    },
  };
}
