import { expect, it } from "vitest";
import * as T from "three";
import { grove } from "./grove";
import { forage } from "../../../logic/forest";
import { flightVisibility } from "../flight-visibility";
import { stylized } from "../materials/stylized";
import { rock } from "./vegetation/rocks";

it("keeps stems and foliage when a visible berry cluster is harvested", () => {
  const world = grove("bloom", { value: 0 });
  const bushes = world.group.getObjectByName(
    "Forage foliage",
  ) as T.InstancedMesh;
  const berries = world.group.getObjectByName(
    "Ripe berries",
  ) as T.InstancedMesh;
  const camera = new T.PerspectiveCamera();
  const food = forage.bloom.map(() => true);
  const update = (visible: boolean) =>
    world.update(
      camera,
      { seen: () => visible, update: () => {} },
      "high",
      100,
      food,
    );
  update(true);
  expect(bushes.count).toBe(food.length);
  expect(berries.count).toBe(food.length);
  food[0] = false;
  update(true);
  expect(berries.count).toBe(food.length - 1);
  expect(bushes.count).toBe(food.length);
  const stem = new T.Matrix4(),
    cluster = new T.Matrix4();
  bushes.getMatrixAt(1, stem);
  berries.getMatrixAt(0, cluster);
  expect(cluster.equals(stem)).toBe(true);
  update(false);
  expect(bushes.count + berries.count).toBe(0);
  world.dispose();
});

it("retains stone grain when the camera dissolve and lighting hooks are applied", () => {
  const stone = rock("bloom", 1, false);
  flightVisibility(stone, new T.Group());
  stylized(stone, { value: 0 });
  const shader = { ...T.ShaderLib.lambert, uniforms: {} };
  stone.material.onBeforeCompile(
    shader as T.WebGLProgramParametersWithUniforms,
    {} as T.WebGLRenderer,
  );
  expect(shader.fragmentShader).toContain("flightCut");
  expect(shader.fragmentShader).toContain("mineral(");
  expect(shader.fragmentShader).toContain("meadowHeight");
});
