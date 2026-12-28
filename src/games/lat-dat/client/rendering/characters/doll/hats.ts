import * as T from "three";
import { animeGear, hatTheme } from "../../../../logic/look";
import { festivalHeadwear } from "./festival-headwear";
import { extraHat, festivalHat } from "../../../../logic/look";
import { streetHat } from "./street-hats";
import { animeHeadwear } from "./anime/headwear";
import { costumeHat } from "./costume-hats";
import { clayMaterial } from "./material";
import { HEAD_CENTER, HEAD_R as R, HEAD_STRETCH } from "./proportions";

/**
 * Hats by index of `HATS` (look.ts).
 * Built in the head bone's frame; each hat owns its materials (dispose with `disposeTree`).
 */

function mesh(geometry: T.BufferGeometry, material: T.Material) {
  const m = new T.Mesh(geometry, material);
  m.castShadow = true;
  return m;
}

function beanie(color: T.Color) {
  const knit = clayMaterial({ color, roughness: 0.9 });
  const group = new T.Group();
  const cover = 0.42 * Math.PI;
  const shellR = R * 1.12;
  const shell = new T.SphereGeometry(shellR, 32, 14, 0, Math.PI * 2, 0, cover);
  shell.scale(1, HEAD_STRETCH * 1.05, 1);
  const rimY = shellR * Math.cos(cover) * HEAD_STRETCH * 1.05;
  const rim = mesh(new T.TorusGeometry(shellR * Math.sin(cover), R * 0.12, 10, 36), knit);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = rimY;
  const pompom = mesh(new T.IcosahedronGeometry(R * 0.3, 1), clayMaterial({ color: "#fffaf2", roughness: 0.95, flatShading: true }));
  pompom.position.y = shellR * HEAD_STRETCH * 1.05 + R * 0.12;
  group.add(mesh(shell, knit), rim, pompom);
  // Pushed back so the knit sits above the brows.
  group.rotation.x = -0.25;
  return group;
}

/** Straw hat brim radius in head radii. */
const BRIM = 1.75;

function strawHat() {
  const straw = clayMaterial({ color: "#ecd08f", roughness: 0.9, side: T.DoubleSide, flatShading: true }, 0.15);
  const band = clayMaterial({ color: "#d9a35c", roughness: 0.8 });
  const group = new T.Group();
  const h = R * 1.0;
  const cone = new T.ConeGeometry(R * BRIM, h, 28, 3, true);
  cone.translate(0, h / 2, 0);
  group.add(mesh(cone, straw));
  // Woven rings around the cone.
  for (const t of [0.25, 0.55]) {
    const ring = mesh(new T.TorusGeometry(R * BRIM * (1 - t), R * 0.025, 6, 40), band);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = h * t;
    group.add(ring);
  }
  group.position.y = R * 0.5;
  group.rotation.x = -0.14;
  return group;
}

function paperCrown() {
  const paper = clayMaterial({ color: "#ffcf5c", roughness: 0.45, metalness: 0.15, side: T.DoubleSide, emissive: "#3a2600" }, 0.2);
  const group = new T.Group();
  const height = R * 0.58;
  const segments = 20;
  const band = new T.CylinderGeometry(R * 0.7, R * 0.64, height, segments, 1, true);
  // Notch every other top vertex into a zigzag.
  const pos = band.attributes.position;
  for (let i = 0; i <= segments; i++) if (i % 2 === 1) pos.setY(i, pos.getY(i) - R * 0.3);
  band.computeVertexNormals();
  group.add(mesh(band, paper));
  const gems = ["#ff8fab", "#7cc6fe", "#a8e5af"];
  gems.forEach((color, k) => {
    const a = Math.PI / 2 + (k - 1) * 0.55;
    const gem = mesh(new T.IcosahedronGeometry(R * 0.08, 0), clayMaterial({ color, roughness: 0.25, flatShading: true }, 0.1));
    gem.position.set(Math.cos(a) * R * 0.69, -height * 0.18, Math.sin(a) * R * 0.69);
    group.add(gem);
  });
  group.position.y = R * 1.067;
  group.scale.set(1.092, 1, 1.092);
  group.rotation.set(-0.1, 0, 0.12);
  return group;
}

function bucketHat(color: T.Color) {
  const cloth = clayMaterial({ color, roughness: 0.8, side: T.DoubleSide });
  const trim = clayMaterial({ color: color.clone().multiplyScalar(0.78), roughness: 0.8 });
  const group = new T.Group();
  const v = (x: number, y: number) => new T.Vector2(x * R, y * R);
  const crown = new T.LatheGeometry([v(1.04, 0), v(1.0, 0.4), v(0.86, 0.68), v(0.5, 0.8), v(0, 0.83)], 36);
  const brim = new T.LatheGeometry([v(1.02, 0.02), v(1.45, -0.2), v(1.56, -0.28)], 36);
  const ribbon = mesh(new T.TorusGeometry(R * 1.04, R * 0.07, 8, 36), trim);
  ribbon.rotation.x = Math.PI / 2;
  ribbon.position.y = R * 0.08;
  group.add(mesh(crown, cloth), mesh(brim, cloth), ribbon);
  group.position.y = R * 0.3;
  group.rotation.x = -0.12;
  return group;
}

function headband(kind: number, color: T.Color) {
  const group = new T.Group();
  const leaf = kind === 7;
  const outer = clayMaterial({ color: leaf ? "#73cc63" : color });
  const lining = clayMaterial({ color: "#ffb9ac" });
  for (const side of [-1, 1]) {
    const ear = new T.Group();
    if (leaf) {
      const blade = mesh(new T.SphereGeometry(R, 20, 12).scale(0.42, 0.17, 0.23), outer);
      blade.rotation.z = side * 0.52;
      ear.add(blade);
    } else {
      const shape = kind === 5 ? new T.SphereGeometry(R * 0.37, 24, 16) : new T.ConeGeometry(R * 0.41, R * 0.79, 12);
      shape.scale(1, 1, 0.52);
      const inside = mesh(shape.clone().scale(0.63, 0.65, 0.55), lining);
      inside.position.z = R * 0.125;
      ear.add(mesh(shape, outer), inside);
      ear.rotation.z = -side * 0.33;
    }
    ear.position.set(side * R * (leaf ? 0.3 : 0.72), R * (leaf ? 1.29 : 0.88), 0);
    group.add(ear);
  }
  if (leaf) {
    lining.dispose();
    const stem = mesh(new T.CylinderGeometry(0.014, 0.018, R * 0.38), outer);
    stem.position.y = R * 1.05;
    group.add(stem);
  }
  return group;
}

export function buildHat(hat: number, color: string): T.Object3D | null {
  const tint = new T.Color(color);
  const theme = hatTheme(hat);
  const gear = animeGear(hat);
  const extra = extraHat(hat);
  const special = festivalHat(hat);
  const built = special ? festivalHeadwear(special, tint) : extra ? streetHat(extra, tint) : gear ? animeHeadwear(gear) : theme ? costumeHat(theme, tint) : hat === 1 ? beanie(tint) : hat === 2 ? strawHat() : hat === 3 ? paperCrown() : hat === 4 ? bucketHat(tint) : hat >= 5 ? headband(hat, tint) : null;
  if (!built) return null;
  const holder = new T.Group();
  holder.position.set(...HEAD_CENTER);
  holder.add(built);
  return holder;
}
