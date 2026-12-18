import * as T from "three";
import { cabin } from "./cabin";
import { oak } from "./vegetation/trees/oak";
import { foliageAtlas } from "./vegetation/foliage";
import { outcrop } from "./vegetation/stone";
import { shapes } from "../shapes";
import { consolePosition } from "../../../logic/lounge-world";

export function loungeRoom() {
  const group = new T.Group(),
    atlas = foliageAtlas();
  const ground = new T.Mesh(
    new T.CircleGeometry(80, 96),
    new T.MeshLambertMaterial({ color: 0x91a854 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.08;
  ground.receiveShadow = true;
  group.add(ground);
  const clearing = new T.Mesh(
    new T.CircleGeometry(23.5, 64),
    new T.MeshLambertMaterial({ color: 0xb9af73 }),
  );
  clearing.rotation.x = -Math.PI / 2;
  clearing.position.y = -0.05;
  clearing.receiveShadow = true;
  group.add(clearing);
  const house = cabin("oak");
  house.group.position.set(-11, 0, -13);
  house.group.rotation.y = Math.PI;
  group.add(house.group);
  const trees = [0, 1, 2].map((k) => oak("oak", k, false, k === 1, atlas));
  for (let i = 0; i < 42; i++) {
    const a = i * 2.39996,
      r = 25 + (i % 4) * 4;
    const tree = trees[i % 3].clone();
    tree.position.set(Math.sin(a) * r, 0, Math.cos(a) * r);
    tree.rotation.y = i * 0.73;
    tree.scale.setScalar(0.9 + (i % 5) * 0.12);
    group.add(tree);
  }
  const stone = new T.MeshLambertMaterial({ vertexColors: true });
  for (let i = 0; i < 18; i++) {
    const a = i * 2.39996,
      r = 24.5 + (i % 3) * 0.8;
    const rock = new T.Mesh(outcrop(i, false, 0x6d7964, 0x8a9a58), stone);
    rock.position.set(Math.sin(a) * r, -0.3, Math.cos(a) * r);
    rock.scale.set(1.6, 1 + (i % 3) * 0.3, 1.3);
    group.add(rock);
  }
  const props = shapes(true);
  // Timber rails make the playable perimeter readable from eye level.
  for (let i = 0; i < 48; i++) {
    const a = (i * Math.PI) / 24,
      b = ((i + 1) * Math.PI) / 24;
    const x = Math.sin(a) * 23.5,
      z = Math.cos(a) * 23.5;
    props.rod(0x775433, [x, 0, z], [x, 1.05, z], 0.09);
    props.rod(
      0xa57c45,
      [x, 0.7, z],
      [Math.sin(b) * 23.5, 0.7, Math.cos(b) * 23.5],
      0.065,
    );
  }
  // Reuse warm stone and timber around a sheltered campfire.
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    props.gem(
      0x737b68,
      -7 + Math.sin(a),
      0.15,
      4 + Math.cos(a),
      0.65,
      0.4,
      0.55,
    );
  }
  for (const a of [-0.6, 0.6]) {
    props.rod(0x623d22, [-8, 0.23, 4 + a], [-6, 0.23, 4 - a], 0.16);
  }
  for (const x of [-9.7, -4.3]) {
    props.rod(0x98643b, [x, 0.5, 2.8], [x, 0.5, 5.2], 0.3);
  }
  const fire = new T.Mesh(
    new T.ConeGeometry(0.45, 1.1, 7),
    new T.MeshBasicMaterial({ color: 0xffb63f }),
  );
  fire.position.set(-7, 0.65, 4);
  group.add(fire);
  const glow = new T.PointLight(0xffa43d, 10, 7);
  glow.position.set(-7, 1, 4);
  group.add(glow);
  // Three archery targets use the same timber palette as the lodge.
  for (const [x, z] of [
    [11, -8],
    [15, -7],
    [18, -4],
  ]) {
    props.rod(0x74472c, [x, 0, z], [x, 2.3, z], 0.12);
    for (const [r, color] of [
      [0.72, 0xe9cd8c],
      [0.52, 0x91593d],
      [0.32, 0xe9cd8c],
      [0.12, 0xbe5638],
    ]) {
      const disk = new T.Mesh(
        new T.CircleGeometry(r, 24),
        new T.MeshLambertMaterial({ color, side: T.DoubleSide }),
      );
      disk.position.set(x, 1.8, z + 0.02 * (0.8 - r));
      group.add(disk);
    }
  }
  const { x, z } = consolePosition;
  props.box(0x5e402c, x, 0.62, z, 1.9, 1.24, 0.9);
  props.box(0xbd9654, x, 1.26, z, 2.2, 0.12, 1.1);
  props.box(0x543b2a, x, 1.8, z - 0.28, 1.9, 1.1, 0.15);
  props.box(0x8bc4a5, x, 1.8, z - 0.18, 1.68, 0.86, 0.05);
  for (let i = -2; i <= 2; i++)
    props.gem(0xffcb68, x + i * 0.28, 1.36, z + 0.28, 0.14, 0.08, 0.14);
  const furniture = props.mesh();
  furniture.castShadow = furniture.receiveShadow = true;
  group.add(furniture);
  const signCanvas = document.createElement("canvas");
  signCanvas.width = 1024;
  signCanvas.height = 256;
  const ctx = signCanvas.getContext("2d")!;
  ctx.fillStyle = "#fff0c8";
  ctx.textAlign = "center";
  ctx.font = "bold 54px sans-serif";
  ctx.fillText("TRẠM KHỞI HÀNH", 512, 100);
  ctx.font = "32px sans-serif";
  ctx.fillText("CHỦ PHÒNG · NHẤN E", 512, 164);
  const sign = new T.Mesh(
    new T.PlaneGeometry(3.2, 0.8),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(signCanvas),
      transparent: true,
      side: T.DoubleSide,
    }),
  );
  sign.position.set(0, 3, -8.3);
  group.add(sign);
  return {
    group,
    animate(t: number) {
      house.animate(t, true);
      fire.scale.y = 1 + 0.1 * Math.sin(t * 13);
      glow.intensity = 9 + Math.sin(t * 9);
    },
  };
}
