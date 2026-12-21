import * as T from "three";
import type { Scenery } from "../scenery";
import { hotelSize, penguins } from "../../../../logic/maps/hotel";

// Penguin hotel dressing: penguin bellhops, an icicle chandelier, rugs,
// snowflake decals and paintings.
export function hotelDecor(room: T.Group, { box, beam }: Scenery) {
  const { height: h } = hotelSize;
  // Little penguins standing around (visual only, too small to hide behind).
  const penguin = (x: number, z: number, yaw: number) => {
    const g = new T.Group();
    const black = new T.MeshStandardMaterial({ color: 0x1f2530, roughness: 0.6 });
    const white = new T.MeshStandardMaterial({ color: 0xf5f5f0, roughness: 0.7 });
    const orange = new T.MeshStandardMaterial({ color: 0xf29a2e });
    const body = new T.Mesh(new T.SphereGeometry(0.22, 12, 10), black);
    body.scale.y = 1.4;
    body.position.y = 0.32;
    const belly = new T.Mesh(new T.SphereGeometry(0.17, 12, 10), white);
    belly.scale.y = 1.3;
    belly.position.set(0, 0.3, 0.08);
    const head = new T.Mesh(new T.SphereGeometry(0.14, 12, 10), black);
    head.position.y = 0.68;
    const beak = new T.Mesh(new T.ConeGeometry(0.04, 0.12, 6), orange);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.66, 0.16);
    const tie = new T.Mesh(new T.BoxGeometry(0.12, 0.05, 0.03), new T.MeshStandardMaterial({ color: 0xd6473b }));
    tie.position.set(0, 0.55, 0.17);
    g.add(body, belly, head, beak, tie);
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    room.add(g);
  };
  for (const [x, z, yaw] of penguins) penguin(x, z, yaw);
  // Rugs.
  box(0, 0.006, -2.4, 7, 0.008, 4.4, 0x2f6fae, "carpet");
  box(0, 0.007, -2.4, 6.2, 0.008, 3.6, 0x7fb5cf, "carpet");
  box(-12.6, 0.006, -6, 5, 0.008, 8, 0x8a5a36, "carpet");
  box(0, 0.006, 3.5, 30, 0.008, 2.2, 0x3a5f8f, "carpet"); // corridor runner
  // Ice-crystal chandelier.
  const ice = new T.MeshStandardMaterial({ color: 0xe8fbff, emissive: 0x9fd8ff, emissiveIntensity: 0.9, transparent: true, opacity: 0.85 });
  beam([0, h, -2.6], [0, h - 0.6, -2.6], 0.02, 0xc89a3a, "metal");
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2,
      r = i % 2 ? 0.7 : 0.45;
    const icicle = new T.Mesh(new T.ConeGeometry(0.06, 0.5 + (i % 3) * 0.15, 6), ice);
    icicle.rotation.x = Math.PI;
    icicle.position.set(Math.cos(a) * r, h - 0.85, -2.6 + Math.sin(a) * r);
    room.add(icicle);
  }
  // Snowflake decals and framed penguin portraits on the lobby walls.
  for (const [x, z] of [[-5, -13.9], [5, -13.9], [-8.88, -2.6], [8.88, -2.6]]) {
    const flake = new T.Mesh(new T.RingGeometry(0.2, 0.32, 6), new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide }));
    flake.position.set(x, 3.1, z);
    if (Math.abs(x) > 8) flake.rotation.y = Math.PI / 2;
    room.add(flake);
  }
  for (const x of [-12.75, -4.25, 4.25, 12.75]) {
    box(x, 2.3, 12.95, 1.2, 0.9, 0.04, 0xc89a3a, "wood");
    box(x, 2.3, 12.92, 1.0, 0.7, 0.02, 0x9fc6d6, "plaster");
    box(x, 2.2, 12.9, 0.3, 0.45, 0.02, 0x1f2530, "grain");
  }
  // Room numbers by the bedroom doors.
  for (const x of [-13, -4.5, 4.5, 13]) box(x + 1.1, 2, 4.88, 0.3, 0.2, 0.03, 0xc89a3a, "metal");
}
