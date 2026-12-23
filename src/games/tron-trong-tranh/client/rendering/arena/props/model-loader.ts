import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Solid } from "../../../../logic/maps/geometry";
import { fetchCachedArrayBuffer } from "../../cache/asset-cache";

function disposeObject(root: T.Object3D) {
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    o.geometry.dispose();
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      for (const v of Object.values(m))
        if (v instanceof T.Texture) v.dispose();
      m.dispose();
    }
  });
}

/**
 * Loads map prop GLBs with automatic GPU instancing:
 * - Folder-prefixed models (e.g. "mansion/horse_statue") load PBR GLBs from
 *   `/games/tron-trong-tranh/models/<name>.glb` and batch all repeated placements
 *   of the same variant into `THREE.InstancedMesh`es (collapsing ~250+ draw calls
 *   into ~20 draw calls with frozen static matrices).
 * - Bare names (legacy "wardrobe", "can", ...) merge into a single vertex-coloured mesh.
 * - Reports incremental loading progress via `room.userData.onPropProgress`.
 */
export function loadProps(room: T.Group, items: Solid[]) {
  const loader = new GLTFLoader();
  const legacyMat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.78,
    side: T.DoubleSide,
  });
  const groups = new Map<string, Solid[]>();
  for (const item of items) {
    if (!item.model) continue;
    const list = groups.get(item.model) ?? [];
    list.push(item);
    groups.set(item.model, list);
  }

  const pbrTemplates: T.Object3D[] = [];
  const clonedMaterials: T.Material[] = [];
  let disposed = false;

  room.userData.disposeProps = () => {
    disposed = true;
    legacyMat.dispose();
    for (const m of clonedMaterials) m.dispose();
    for (const tpl of pbrTemplates) disposeObject(tpl);
  };

  const totalGroups = groups.size;
  let loadedGroups = 0;
  room.userData.propTotal = totalGroups;
  room.userData.propLoaded = 0;

  function markLoaded() {
    loadedGroups++;
    room.userData.propLoaded = loadedGroups;
    const cb = room.userData.onPropProgress as
      | ((loaded: number, total: number) => void)
      | undefined;
    cb?.(loadedGroups, totalGroups);
  }

  const loadGltfCached = async (url: string) => {
    const buf = await fetchCachedArrayBuffer(url);
    if (!buf) return null;
    try {
      return await loader.parseAsync(buf, "");
    } catch {
      return null;
    }
  };

  room.userData.ready = Promise.all(
    Array.from(groups, async ([name, placements]) => {
      try {
        const isPbr = name.includes("/");
        const url = isPbr
          ? `/games/tron-trong-tranh/models/${name}.glb`
          : `/games/tron-trong-tranh/models/sand/${name}.glb`;

        // Legacy path: single vertex-coloured merged mesh
        if (!isPbr) {
          const fallback = new T.BoxGeometry();
          fallback.setAttribute(
            "color",
            new T.Float32BufferAttribute(
              Array.from({ length: 24 }, () => [0.68, 0.34, 0.12]).flat(),
              3,
            ),
          );
          function batch(source: T.BufferGeometry, detailed = false) {
            const size = new T.Box3()
              .setFromBufferAttribute(
                source.getAttribute("position") as T.BufferAttribute,
              )
              .getSize(new T.Vector3());
            const pieces = placements.map((p) => {
              const g = source.clone();
              if (p.yaw) g.rotateY(p.yaw);
              return g
                .scale(
                  p.w / size.x,
                  (p.h + (detailed ? (p.legHeight ?? 0) : 0)) / size.y,
                  p.d / size.z,
                )
                .translate(
                  p.x,
                  p.y - (detailed ? (p.legHeight ?? 0) : 0) / 2,
                  p.z,
                );
            });
            const mesh = new T.Mesh(mergeGeometries(pieces), legacyMat);
            pieces.forEach((g) => g.dispose());
            mesh.castShadow = mesh.receiveShadow = true;
            mesh.matrixAutoUpdate = false;
            mesh.updateMatrix();
            room.add(mesh);
            return mesh;
          }
          const proxy = batch(fallback);
          fallback.dispose();
          const gltf = await loadGltfCached(url);
          if (!gltf) return;
          gltf.scene.traverse((child) => {
            if (!(child instanceof T.Mesh)) return;
            if (!disposed) {
              child.geometry.computeVertexNormals();
              batch(child.geometry, true);
              room.remove(proxy);
              proxy.geometry.dispose();
              room.userData.refreshShadow = true;
            }
            child.geometry.dispose();
            for (const m of [child.material].flat()) m.dispose();
          });
          return;
        }

        // PBR GLB path: preserve photographic PBR textures & batch placements into InstancedMeshes!
        const gltf = await loadGltfCached(url);
        if (!gltf) return;
        if (disposed) {
          disposeObject(gltf.scene);
          return;
        }
        const root = gltf.scene;
        root.updateMatrixWorld(true);
        const bounds = new T.Box3().setFromObject(root);
        const size = bounds.getSize(new T.Vector3());
        const center = bounds.getCenter(new T.Vector3());
        if (size.x < 1e-4 || size.y < 1e-4 || size.z < 1e-4) {
          disposeObject(root);
          return;
        }
        // Shift template so its local origin sits at bottom-centre (x=0, y=minY, z=0).
        root.position.set(-center.x, -bounds.min.y, -center.z);
        root.updateMatrixWorld(true);

        const shadowEligible =
          name.endsWith("bookshelf") ||
          name.endsWith("horse_statue") ||
          name.endsWith("drawer_cabinet") ||
          name.endsWith("armchair") ||
          name.endsWith("round_table");

        const parts: {
          geometry: T.BufferGeometry;
          material: T.Material | T.Material[];
          localMatrix: T.Matrix4;
        }[] = [];

        root.traverse((o) => {
          if (!(o instanceof T.Mesh)) return;
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
            if (m instanceof T.MeshStandardMaterial) {
              m.userData.baseEnv = m.metalness > 0.3 ? 1.05 : 0.65;
              m.envMapIntensity = m.userData.baseEnv;
            }
          }
          parts.push({
            geometry: o.geometry,
            material: o.material,
            localMatrix: o.matrixWorld.clone(),
          });
        });
        pbrTemplates.push(root);

        const variantCache = new Map<string, Map<T.Material, T.Material>>();
        function tinted(base: T.Material, p: Solid): T.Material {
          if (!p.variant && (p.color === 0xffffff || p.color === 0)) return base;
          const key = `${p.variant ?? ""}:${p.color}`;
          let map = variantCache.get(key);
          if (!map) {
            map = new Map();
            variantCache.set(key, map);
          }
          let m = map.get(base);
          if (!m) {
            m = base.clone();
            if (m instanceof T.MeshStandardMaterial) {
              if (p.variant === "marble_white") {
                m.map = null;
                m.color.setHex(0xe8e4da);
                m.roughness = 0.32;
                m.metalness = 0.05;
              } else if (p.variant === "bronze") {
                m.color.setHex(0x8a5828);
                m.metalness = Math.max(0.75, m.metalness);
                m.roughness = Math.min(0.32, m.roughness);
              } else if (p.color !== 0xffffff && p.color !== 0) {
                m.color.multiply(new T.Color(p.color));
              }
            }
            clonedMaterials.push(m);
            map.set(base, m);
          }
          return m;
        }

        // Partition placements by variant/tint so every identical group renders in ONE InstancedMesh
        const byVariant = new Map<string, Solid[]>();
        for (const p of placements) {
          const vKey =
            !p.variant && (p.color === 0xffffff || p.color === 0)
              ? ""
              : `${p.variant ?? ""}:${p.color}`;
          const list = byVariant.get(vKey) ?? [];
          list.push(p);
          byVariant.set(vKey, list);
        }

        const worldMat = new T.Matrix4();
        const instMat = new T.Matrix4();
        const quat = new T.Quaternion();
        const pos = new T.Vector3();
        const scl = new T.Vector3();
        const yAxis = new T.Vector3(0, 1, 0);

        for (const list of byVariant.values()) {
          const sample = list[0];
          for (const part of parts) {
            const mat = Array.isArray(part.material)
              ? part.material.map((m) => tinted(m, sample))
              : tinted(part.material, sample);

            const inst = new T.InstancedMesh(part.geometry, mat, list.length);
            for (let i = 0; i < list.length; i++) {
              const p = list[i];
              const yaw = p.yaw ?? 0;
              const c = Math.abs(Math.cos(yaw));
              const s = Math.abs(Math.sin(yaw));
              // Map world-space collision bounds (p.w, p.d) into the model's local XZ
              // before rotating by yaw: exact 1:1 match at 0/±90°/180°, and inscribed
              // inside (p.w, p.d) at diagonal angles so meshes never poke through walls.
              const localW = c * c * p.w + s * s * p.d;
              const localD = s * s * p.w + c * c * p.d;
              const rotW = localW * c + localD * s;
              const rotD = localW * s + localD * c;
              const fit = Math.min(
                1,
                rotW > 1e-5 ? p.w / rotW : 1,
                rotD > 1e-5 ? p.d / rotD : 1,
              );
              pos.set(p.x, p.y - p.h / 2, p.z);
              quat.setFromAxisAngle(yAxis, yaw);
              scl.set((localW * fit) / size.x, p.h / size.y, (localD * fit) / size.z);
              worldMat.compose(pos, quat, scl);
              instMat.multiplyMatrices(worldMat, part.localMatrix);
              inst.setMatrixAt(i, instMat);
            }
            inst.instanceMatrix.needsUpdate = true;
            inst.computeBoundingSphere();
            inst.userData.glbProp = true;
            inst.userData.shadowEligible = shadowEligible;
            inst.castShadow = false;
            inst.receiveShadow = true;
            inst.matrixAutoUpdate = false;
            inst.updateMatrix();
            room.add(inst);
          }
        }
        room.userData.refreshShadow = true;
      } finally {
        markLoaded();
      }
    }),
  );
}
