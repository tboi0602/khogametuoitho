import * as T from "three";
import type { RelayGate } from "../../../logic/levels/cloud-isle";
import type { View } from "../../../logic/rules";
import { castInstancedShadow } from "../shadow-materials";
import type { Kit } from "./props";

const PRESSED = "#abef88";

/** The colour is the instance's; `glow` is how much of it shines by itself. */
function lightMaterial(kit: Kit) {
  const material = kit.material({});
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float glow;\nflat varying float vGlow;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow = glow;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nflat varying float vGlow;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor * vGlow;");
  };
  material.customProgramCacheKey = () => "lat-dat-gate-light";
  return material;
}

/**
 * The floor ring and the lamp of every relay socket, blue and gold, turning green while held.
 * All sockets on the route are drawn together: one instanced mesh of rings, one of lamps.
 */
export function gateLights(kit: Kit, gates: readonly RelayGate[]) {
  const sockets = gates.flatMap((gate) => [gate.blue, gate.gold].map((pad, i) => ({
    gate: gate.id, gold: i === 1, tint: new T.Color(i ? "#ffac37" : "#39cde1"),
    ring: new T.Matrix4().makeTranslation(pad[0], pad[1] + 0.177, pad[2]),
    lamp: new T.Matrix4().makeTranslation(pad[0], pad[1] + 2.4, gate.blue[2] + 3.4),
  })));
  const material = lightMaterial(kit);
  const glow = new T.InstancedBufferAttribute(new Float32Array(sockets.length), 1);
  const pressed = new T.Color(PRESSED);
  const instances = (geometry: T.BufferGeometry, at: "ring" | "lamp") => {
    geometry.setAttribute("glow", glow);
    // Through the kit, so the layer frees the geometry.
    const mesh = new T.InstancedMesh(kit.mesh(geometry, material).geometry, material, sockets.length);
    sockets.forEach((socket, i) => { mesh.setMatrixAt(i, socket[at]); mesh.setColorAt(i, socket.tint); });
    mesh.receiveShadow = true;
    return mesh;
  };
  const rings = instances(new T.RingGeometry(0.86, 1.08, 24).rotateX(-Math.PI / 2), "ring");
  const lamps = instances(new T.SphereGeometry(0.38, 12, 8), "lamp");
  lamps.castShadow = true;
  castInstancedShadow(lamps);
  return {
    meshes: [rings, lamps],
    update(view: View) {
      sockets.forEach((socket, i) => {
        const latch = view.latches[socket.gate];
        const on = socket.gold ? latch.locked || latch.far : latch.near;
        for (const mesh of [rings, lamps]) mesh.setColorAt(i, on ? pressed : socket.tint);
        glow.setX(i, on ? 1.2 : 0.2);
      });
      glow.needsUpdate = rings.instanceColor!.needsUpdate = lamps.instanceColor!.needsUpdate = true;
    },
    dispose() {
      rings.dispose();
      lamps.dispose();
    },
  };
}
