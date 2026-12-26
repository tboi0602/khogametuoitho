import * as T from "three";
import type { extraHat } from "../../../../logic/look";
import { clayMaterial } from "./material";
import { HEAD_R } from "./proportions";

export function streetHat(id: ReturnType<typeof extraHat>, shirt: T.Color) {
  const group = new T.Group();
  group.scale.setScalar(HEAD_R);
  const gold = 0xffb72f, navy = 0x23375c, red = 0xed354b;
  function part(shape: T.BufferGeometry, color: T.ColorRepresentation, x: number, y: number, z = 0) {
    const m = new T.Mesh(shape, clayMaterial({ color }));
    m.position.set(x, y, z);
    group.add(m);
    return m;
  }
  function oval(color: T.ColorRepresentation, x: number, y: number, z: number, w: number, h: number, d: number) {
    return part(new T.SphereGeometry(1, 18, 10).scale(w,h,d), color, x,y,z);
  }
  function disc(color: T.ColorRepresentation, r: number, y: number, h: number, top = r) {
    return part(new T.CylinderGeometry(top, r, h, 32), color, 0, y);
  }
  if (id === "Khăn kính xạ thủ") {
    oval(0xd1a346, 0, 0.46, 0, 1.121, 0.823, 1.12);
    disc(0x725435, 1.12, 0.596, 0.146, 1.087);
    for (const s of [-1,1]) {
      const x = s * 0.386;
      oval(0x293343, x, 0.631, 1.01, 0.342, 0.317, 0.164);
      part(new T.TorusGeometry(0.24,0.047,6,20),gold,x,0.635,1.139);
      oval(0x4b94b6,x,0.635,1.15,0.208,0.205,0.074);
      oval(0xe1fbff,x-0.055,0.697,1.222,0.067,0.04,0.014);
    }
    oval(gold, 0, 0.652, 1.14, 0.124, 0.04, 0.042);
  } else if (id === "Nơ đỏ") {
    for (const s of [-1,1]) oval(red, s * 0.306, 1.195, 0.267, 0.366, 0.281, 0.178).rotation.z = s * 0.39;
    oval(0xc81346, 0, 1.163, 0.377, 0.157, 0.155, 0.164);
    group.rotation.z = 0.259;
  } else if (id === "Tai thỏ") {
    for (const s of [-1,1]) {
      oval(0xfff1e7, s * 0.49, 1.193, 0, 0.221, 0.627, 0.155).rotation.z = -s * 0.276;
      oval(0xff98ac, s * 0.503, 1.242, 0.078, 0.129, 0.415, 0.095).rotation.z = -s * 0.276;
    }
  } else if (id === "Mũ ảo thuật" || id === "Cao bồi" || id === "Mũ cao bồi trắng") {
    const tall = id === "Mũ ảo thuật";
    const white = id === "Mũ cao bồi trắng";
    const base = tall ? 0x3c3159 : white ? 0xfff9fb : 0xb7682e;
    const brim = disc(base, tall ? 1.26 : 1.448, 0.63, 0.097);
    if (!tall) {
      const p = brim.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 0.114 * p.getX(i) ** 2);
      brim.geometry.computeVertexNormals();
    }
    disc(base, 0.994, tall ? 1.146 : 0.987, tall ? 1.006 : 0.729, tall ? 1.072 : 0.79);
    disc(tall ? red : white ? 0x7a5a99 : 0x603327, 1.019, 0.805, 0.208, tall ? 1.035 : 0.959);
    oval(gold, 0, 0.812, 1, 0.127, 0.113, 0.049);
  } else {
    const train = id === "Mũ trưởng tàu", hard = id === "Mũ bảo hộ";
    const color = train ? navy : hard ? gold : shirt;
    if (train) {
      disc(navy, 1.04, 0.92, 0.738, 1.183);
      oval(navy, 0, 1.273, 0, 1.184, 0.137, 1.184);
      disc(gold, 1.074, 0.65, 0.081, 1.089);
    } else {
      oval(color, 0, 0.56, 0, 1.081, 0.795, 1.081);
      disc(color, 1.133, 0.509, 0.124);
      if (hard) oval(gold, 0, 0.811, 0, 0.133, 0.607, 0.931);
      else oval(navy, 0, 1.354, 0, 0.092, 0.057, 0.092);
    }
    oval(hard ? gold : navy, 0, 0.508, 0.856, 0.946, 0.076, 0.776).rotation.x = 0.09;
    oval(train ? gold : 0xfff6dc, 0, train ? 0.967 : 0.842, train ? 1.117 : 1.016, 0.186, 0.179, 0.063);
    if (id === "Lưỡi trai ngược") group.rotation.y = Math.PI;
  }
  return group;
}
