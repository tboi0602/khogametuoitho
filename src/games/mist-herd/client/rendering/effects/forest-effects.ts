import { contactLight } from "./contact-light";
import { forageTells } from "./forage-tells";
import { barricadeSplinters } from "./barricade-splinters";
import { gasTrails } from "./gas";
import * as T from "three";
import type { View } from "../../../logic/rules";
import type { Tier } from "../quality/tiers";
import { arrowLength, rangerArrow } from "../characters/hunter/archery";
import { embeddedArrows } from "./embedded-arrows";
export function forestEffects(land: T.Object3D, walls: T.Mesh, panel: T.Mesh) {
  const root = new T.Group(),
    arrow = rangerArrow();
  // Flight and collision coordinates track the point, not the nock.
  arrow.geometry.translate(0, -arrowLength, 0).rotateX(-Math.PI / 2);
  arrow.material.emissive.setHex(0x261105);
  const sparks = contactLight(root);
  const rustle = forageTells(root);
  const splinters = barricadeSplinters(root);
  const marks = embeddedArrows(arrow, root, land, walls, panel);
  const trail = new T.Mesh(
    new T.ConeGeometry(0.061, 2.3, 6),
    new T.MeshBasicMaterial({
      color: 0xffdc79,
      transparent: true,
      blending: T.AdditiveBlending,
      opacity: 0.35,
      depthWrite: false,
    }),
  );
  trail.material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying float tailFade;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n tailFade=clamp(.5-position.y/2.3,0.,1.);",
      );
    shader.fragmentShader =
      "varying float tailFade;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        "diffuseColor.a*=tailFade;\n#include <opaque_fragment>",
      );
  };
  trail.rotation.x = Math.PI / 2;
  trail.position.z = 1.72;
  arrow.add(trail);
  const arrows = Array.from({ length: 9 }, () => arrow.clone());
  root.add(...arrows);
  return {
    gas: gasTrails(root),
    root,
    update(v: View, t: number, tier: Tier = "medium") {
      sparks(v, t);
      rustle(v, t);
      splinters(v, t, tier);
      marks(v.marks);
      arrows.forEach((arrow, i) => {
        const f = v.flights[i];
        arrow.visible = !!f;
        if (!f) return;
        const offset = Math.max(0, 1 - f.age * 3);
        arrow.rotation.set(f.pitch, -f.yaw, 0, "YXZ");
        arrow.position.set(f.x, f.y - 0.13 * offset, f.z);
        arrow.translateX(-0.2 * offset);
      });
    },
  };
}
