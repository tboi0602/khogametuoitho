import * as T from "three";
import { unpackRotation } from "../../../../logic/snapshot";
import { SCHOOL_PROP_SPECS, type PackedSchoolProp, type SchoolPropKind } from "../../../../logic/solo/hide-seek/throwables";
import { mergeClay } from "../../characters/doll/merge-clay";

type SharedPropMeshes = Record<SchoolPropKind, T.Group>;
let cachedMeshes: SharedPropMeshes | null = null;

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

function buildBall(): T.Group {
  const g = new T.Group();
  const white = new T.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.52 });
  const navy = new T.MeshStandardMaterial({ color: "#1e293b", roughness: 0.58 });
  const r = 0.17;
  g.add(new T.Mesh(new T.SphereGeometry(r, 16, 12), white));
  const patchGeo = new T.CylinderGeometry(0.055, 0.055, 0.012, 5);
  for (const [dx, dy, dz] of [
    [0, 1, 0],
    [0, -1, 0],
    [0.85, 0.35, 0.35],
    [-0.85, 0.35, 0.35],
    [0, 0.35, -0.9],
    [0.55, -0.4, -0.7],
    [-0.55, -0.4, -0.7],
    [0, -0.35, 0.9],
  ]) {
    const len = Math.hypot(dx, dy, dz);
    const nx = dx / len,
      ny = dy / len,
      nz = dz / len;
    const patch = new T.Mesh(patchGeo, navy);
    patch.position.set(nx * (r - 0.002), ny * (r - 0.002), nz * (r - 0.002));
    patch.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(nx, ny, nz));
    g.add(patch);
  }
  return bakeSingle(g);
}

function buildEraser(): T.Group {
  const g = new T.Group();
  const wood = new T.MeshStandardMaterial({ color: "#c98b49", roughness: 0.72 });
  const handle = new T.MeshStandardMaterial({ color: "#a5692e", roughness: 0.76 });
  const felt = new T.MeshStandardMaterial({ color: "#334155", roughness: 0.92 });
  const top = new T.Mesh(new T.BoxGeometry(0.28, 0.07, 0.15), wood);
  top.position.y = 0.02;
  const grip = new T.Mesh(new T.BoxGeometry(0.18, 0.036, 0.075), handle);
  grip.position.y = 0.068;
  const pad = new T.Mesh(new T.BoxGeometry(0.276, 0.052, 0.146), felt);
  pad.position.y = -0.04;
  g.add(top, grip, pad);
  return bakeSingle(g);
}

function buildBookStack(): T.Group {
  const g = new T.Group();
  const pages = new T.MeshStandardMaterial({ color: "#fef9ef", roughness: 0.88 });
  const twine = new T.MeshStandardMaterial({ color: "#d6b37c", roughness: 0.85 });
  const covers = ["#2563eb", "#e11d48", "#16a34a"];
  covers.forEach((hex, i) => {
    const y = -0.05 + i * 0.05;
    const coverMat = new T.MeshStandardMaterial({ color: hex, roughness: 0.65 });
    const cover = new T.Mesh(new T.BoxGeometry(0.32, 0.044, 0.24), coverMat);
    cover.position.set(0, y, 0);
    cover.rotation.y = (i - 1) * 0.08;
    const paper = new T.Mesh(new T.BoxGeometry(0.295, 0.034, 0.228), pages);
    paper.position.set(0.015, y, 0);
    paper.rotation.y = (i - 1) * 0.08;
    g.add(cover, paper);
  });
  const band = new T.Mesh(new T.BoxGeometry(0.032, 0.162, 0.248), twine);
  g.add(band);
  return bakeSingle(g);
}

function buildBottle(): T.Group {
  const g = new T.Group();
  const bodyMat = new T.MeshStandardMaterial({ color: "#38bdf8", roughness: 0.28, metalness: 0.08 });
  const labelMat = new T.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.65 });
  const capMat = new T.MeshStandardMaterial({ color: "#1d4ed8", roughness: 0.4 });
  const body = new T.Mesh(new T.CylinderGeometry(0.072, 0.075, 0.23, 12), bodyMat);
  body.position.y = -0.03;
  const label = new T.Mesh(new T.CylinderGeometry(0.075, 0.075, 0.09, 12), labelMat);
  label.position.y = -0.025;
  const neck = new T.Mesh(new T.CylinderGeometry(0.034, 0.068, 0.055, 10), bodyMat);
  neck.position.y = 0.11;
  const cap = new T.Mesh(new T.CylinderGeometry(0.038, 0.038, 0.038, 10), capMat);
  cap.position.y = 0.15;
  g.add(body, label, neck, cap);
  return bakeSingle(g);
}

function buildCone(): T.Group {
  const g = new T.Group();
  const orange = new T.MeshStandardMaterial({ color: "#f97316", roughness: 0.55 });
  const stripe = new T.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.45 });
  const baseMat = new T.MeshStandardMaterial({ color: "#1e293b", roughness: 0.8 });
  const base = new T.Mesh(new T.BoxGeometry(0.34, 0.04, 0.34), baseMat);
  base.position.y = -0.19;
  const cone = new T.Mesh(new T.ConeGeometry(0.145, 0.38, 14), orange);
  cone.position.y = 0.02;
  const band = new T.Mesh(new T.CylinderGeometry(0.062, 0.092, 0.085, 14), stripe);
  band.position.y = 0.035;
  g.add(base, cone, band);
  return bakeSingle(g);
}

function buildSlipper(): T.Group {
  const g = new T.Group();
  // Iconic Vietnamese yellow honeycomb slipper (`dép tổ ong`)
  const yellow = new T.MeshStandardMaterial({ color: "#f5d76e", roughness: 0.78 });
  const trim = new T.MeshStandardMaterial({ color: "#d9b44a", roughness: 0.82 });
  const sole = new T.Mesh(new T.BoxGeometry(0.15, 0.036, 0.33), yellow);
  sole.position.y = -0.022;
  const strap = new T.Mesh(new T.CylinderGeometry(0.078, 0.078, 0.13, 12, 1, false, 0, Math.PI), yellow);
  strap.rotation.z = Math.PI / 2;
  strap.rotation.y = Math.PI / 2;
  strap.scale.set(1, 1, 0.72);
  strap.position.set(0, -0.004, 0.035);
  const heel = new T.Mesh(new T.BoxGeometry(0.138, 0.014, 0.12), trim);
  heel.position.set(0, -0.002, -0.095);
  g.add(sole, strap, heel);
  return bakeSingle(g);
}

function buildStone(): T.Group {
  const g = new T.Group();
  const rock = new T.MeshStandardMaterial({ color: "#8c939a", roughness: 0.9, flatShading: true });
  const pebble = new T.Mesh(new T.DodecahedronGeometry(0.125, 0), rock);
  pebble.scale.set(1.12, 0.86, 0.98);
  g.add(pebble);
  return bakeSingle(g);
}

function getSharedMeshes(): SharedPropMeshes {
  if (cachedMeshes) return cachedMeshes;
  cachedMeshes = {
    ball: buildBall(),
    eraser: buildEraser(),
    book: buildBookStack(),
    bottle: buildBottle(),
    cone: buildCone(),
    slipper: buildSlipper(),
    stone: buildStone(),
  };
  return cachedMeshes;
}

/**
 * Renders every scattered pickupable & throwable school prop (soccer ball, chalkboard eraser,
 * textbook stack, water bottle, PE cone, honeycomb slipper, stone) using shared 1-draw-call meshes!
 */
export function schoolThrowables(scene: T.Scene) {
  const templates = getSharedMeshes();
  const nodes = new Map<
    number,
    { kind: SchoolPropKind; mesh: T.Group; shadow: T.Mesh; lastX: number; lastY: number; lastZ: number; lastQ: number }
  >();
  const shadowGeo = new T.CircleGeometry(0.22, 14);
  const shadowMat = new T.MeshBasicMaterial({ color: 0x352f22, transparent: true, opacity: 0.22, depthWrite: false });
  const seen = new Set<number>();

  return {
    draw(props: readonly PackedSchoolProp[], camPos?: T.Vector3) {
      seen.clear();
      for (const p of props) {
        seen.add(p.id);
        let entry = nodes.get(p.id);
        if (!entry || entry.kind !== p.kind) {
          if (entry) scene.remove(entry.mesh, entry.shadow);
          const mesh = templates[p.kind].clone(true);
          mesh.traverse((o) => {
            o.castShadow = false;
          });
          const shadow = new T.Mesh(shadowGeo, shadowMat);
          shadow.rotation.x = -Math.PI / 2;
          const rScale = Math.max(0.75, Math.max(...SCHOOL_PROP_SPECS[p.kind].size) * 2.5);
          shadow.scale.setScalar(rScale);
          scene.add(mesh, shadow);
          entry = { kind: p.kind, mesh, shadow, lastX: NaN, lastY: NaN, lastZ: NaN, lastQ: -1 };
          nodes.set(p.id, entry);
        }

        const far = !!camPos && (p.x - camPos.x) ** 2 + (p.z - camPos.z) ** 2 > 5625;
        entry.mesh.visible = !far;
        if (far) {
          entry.shadow.visible = false;
          continue;
        }

        if (
          entry.lastX !== p.x ||
          entry.lastY !== p.y ||
          entry.lastZ !== p.z ||
          entry.lastQ !== p.q
        ) {
          entry.mesh.position.set(p.x, p.y, p.z);
          const [qx, qy, qz, qw] = unpackRotation(p.q);
          entry.mesh.quaternion.set(qx, qy, qz, qw);
          entry.lastX = p.x;
          entry.lastY = p.y;
          entry.lastZ = p.z;
          entry.lastQ = p.q;
        }
        const halfH = SCHOOL_PROP_SPECS[p.kind].size[1] / 2;
        entry.shadow.visible = !p.held && p.y < 6;
        if (entry.shadow.visible) {
          entry.shadow.position.set(p.x, Math.max(0.02, p.y - halfH + 0.015), p.z);
        }
      }

      for (const [id, entry] of nodes) {
        if (!seen.has(id)) {
          scene.remove(entry.mesh, entry.shadow);
          nodes.delete(id);
        }
      }
    },
    dispose() {
      for (const entry of nodes.values()) {
        scene.remove(entry.mesh, entry.shadow);
      }
      nodes.clear();
      shadowGeo.dispose();
      shadowMat.dispose();
    },
  };
}
