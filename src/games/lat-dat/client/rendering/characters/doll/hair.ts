import * as T from "three";
import { HEAD_CENTER, HEAD_R as R, HEAD_STRETCH as STRETCH } from "./proportions";

function mesh(geometry: T.BufferGeometry, material: T.Material) {
  const m = new T.Mesh(geometry, material);
  m.castShadow = true;
  return m;
}

/** A smooth shell hugging the crown and back of the head, open toward the face. */
function cap(material: T.Material, cover = 0.6, puff = 1.09) {
  const g = new T.SphereGeometry(R * puff, 36, 24, 0, Math.PI * 2, 0, Math.PI * cover);
  g.scale(1, STRETCH, 1);
  const m = mesh(g, material);
  // Tilted back so it covers the nape and leaves the forehead clear.
  m.rotation.x = -0.62;
  m.position.set(0, 0.01, -0.012);
  return m;
}

/**
 * Hair styles by index of `HAIR_STYLES`: bald, short, bun, tousled. Built around the head
 * centre in the head bone's frame. Under a hat, pieces on the crown (bun, tufts) are left out.
 */
export function buildHair(style: number, material: T.Material, hatted = false): T.Object3D | null {
  if (style === 0) return null;
  const group = new T.Group();
  group.position.set(...HEAD_CENTER);
  group.add(cap(material));
  if (style === 1) {
    // A soft fringe sweeping over the forehead.
    const fringe = new T.SphereGeometry(R * 0.62, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
    fringe.scale(1.3, 0.42, 0.95);
    const m = mesh(fringe, material);
    m.position.set(0.035, R * 0.76, R * 0.42);
    m.rotation.set(0.5, 0, -0.2);
    group.add(m);
  }
  if (style === 2 && !hatted) {
    const bun = new T.SphereGeometry(R * 0.4, 24, 16);
    const b = mesh(bun, material);
    b.position.set(0, R * 1.05, -R * 0.55);
    const tie = mesh(new T.TorusGeometry(R * 0.3, R * 0.06, 8, 20), material);
    tie.position.set(0, R * 0.86, -R * 0.42);
    tie.rotation.x = 0.9;
    group.add(b, tie);
  }
  if (style === 3 && !hatted) {
    // Rounded tufts around the crown.
    const tuft = new T.SphereGeometry(R * 0.3, 16, 12);
    tuft.scale(1, 1.5, 1);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const t = mesh(tuft, material);
      t.position.set(Math.cos(a) * R * 0.55, R * 0.95 + Math.sin(i * 1.7) * 0.02, Math.sin(a) * R * 0.55 - R * 0.2);
      t.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
      group.add(t);
    }
  }
  return group;
}
