import { it, expect } from "vitest";
import { chunks, viewVolume } from "./chunks";
import { placements } from "./vegetation/forest";
import { maps } from "../../../logic/maps";
import { border, obstacles } from "../../../logic/forest";
import { grove } from "./grove";
import * as T from "three";
import { stylized } from "../materials/stylized";
it.each(maps)(
  "keeps every $value collider in exactly one deterministic cell",
  ({ value }) => {
    const data = placements(value),
      all = chunks(data);
    expect(new Set(all.flatMap((c) => c.items)).size).toBe(data.length);
    for (const c of all)
      for (const p of c.items) {
        expect(Math.abs(p.x - c.x)).toBeLessThanOrEqual(5);
        expect(Math.abs(p.z - c.z)).toBeLessThanOrEqual(5);
      }
    expect(
      data.map((p) => [p.matrix.elements[12], p.matrix.elements[14], p.radius]),
    ).toEqual(
      [...obstacles[value], ...border].map((p) => [p.x, p.z, p.radius]),
    );
  },
);
it.each(maps)(
  "measures the visible vegetation budget of $value",
  ({ value }) => {
    const world = grove(value, { value: 0 }),
      cam = new T.PerspectiveCamera(65, 16 / 9, 0.04, 150),
      view = viewVolume();
    cam.position.set(0, 1.53, 10);
    const fruit = Array(27).fill(true);
    for (const tier of ["low", "medium", "high"] as const) {
      for (let i = 0; i < 16; i++) {
        cam.rotation.y = (i * Math.PI) / 8;
        view.update(cam);
        world.update(cam, view, tier, 65, fruit);
        let calls = 0,
          tris = 0;
        world.group.traverseVisible((m) => {
          if (!(m instanceof T.Mesh)) return;
          const g = m.geometry;
          const count =
            m instanceof T.InstancedMesh
              ? m.count
              : g.isInstancedBufferGeometry
                ? g.instanceCount
                : 1;
          if (count) {
            calls++;
            tris += ((g.index ?? g.attributes.position).count / 3) * count;
          }
        });
        expect(calls).toBeLessThanOrEqual(30);
        expect(tris).toBeLessThan(
          { low: 150000, medium: 300000, high: 540000 }[tier],
        );
      }
    }
  },
);
it("composes grass and canopy vertex hooks without duplicate uniforms", () => {
  const world = grove("oak", { value: 0 });
  stylized(world.group, { value: 0 });
  world.group.traverse((o) => {
    if (
      !(o instanceof T.Mesh) ||
      !(o.material instanceof T.MeshLambertMaterial)
    )
      return;
    const shader = { ...T.ShaderLib.lambert, uniforms: {} };
    o.material.onBeforeCompile(
      shader as T.WebGLProgramParametersWithUniforms,
      {} as T.WebGLRenderer,
    );
    expect(
      shader.vertexShader.match(/uniform float uWind/g)?.length ?? 0,
    ).toBeLessThanOrEqual(1);
    if (shader.vertexShader.includes("instanceMatrix["))
      expect(o).toBeInstanceOf(T.InstancedMesh);
  });
});
