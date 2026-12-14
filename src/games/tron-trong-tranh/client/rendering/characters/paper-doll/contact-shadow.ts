import { shadowRig } from "./gait";
import * as T from "three";
import {
  poses,
  localBones,
  poseCenter,
  type Body,
} from "../../../../logic/doll";
import { world } from "../../../../logic/maps/world";

const capacity = Math.max(...poses.map((_, i) => localBones(i).length));

// Project a short-range ambient shadow onto the supporting floor and the
// nearest wall. Limit it to that face, including on thin freestanding art.
export function contactShadow(group: T.Group) {
  const ends = Array.from({ length: capacity }, () => new T.Vector4());
  const starts = ends.map(() => new T.Vector4());
  const count = { value: 0 };
  function plane() {
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { starts: { value: starts }, ends: { value: ends }, count },
      vertexShader: `
      varying vec3 worldPoint;
      void main(){
        vec4 point = modelMatrix * vec4(position,1.);
        worldPoint = point.xyz;
        gl_Position = projectionMatrix * viewMatrix * point;
      }`,
      fragmentShader: `
      varying vec3 worldPoint;
      uniform vec4 starts[${capacity}],ends[${capacity}];
      uniform int count;
      void main(){
        float gap=1.;
        for(int i=0;i<${capacity};i++){
          if(i>=count)break;
          vec3 p=worldPoint-starts[i].xyz, d=ends[i].xyz;
          float t=clamp(dot(p,d)*ends[i].w,0.,1.);
          gap=min(gap,length(p-t*d)-starts[i].w);
        }
        float weight=1.-smoothstep(0.,.115,gap);
        gl_FragColor=vec4(.055,.026,.019,.34*weight*weight);
      }`,
    });
    const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), material);
    mesh.matrixAutoUpdate = false;
    mesh.visible = false;
    group.add(mesh);
    return mesh;
  }
  const floor = plane(),
    wall = plane();
  const local = new T.Matrix4();
  const rotation = new T.Matrix4();
  const normal = new T.Vector3();
  const up = new T.Vector3(0, 0, 1);
  const q = new T.Quaternion();
  const position = new T.Vector3(),
    size = new T.Vector3();
  function place(
    mesh: typeof floor,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    nx: number,
    ny: number,
    nz: number,
  ) {
    if (w <= 0 || h <= 0) return;
    q.setFromUnitVectors(up, normal.set(nx, ny, nz));
    rotation.compose(position.set(x, y, z), q, size.set(w, h, 1));
    mesh.matrix.multiplyMatrices(local, rotation);
    mesh.matrixWorldNeedsUpdate = true;
    mesh.visible = true;
  }
  return (p: Body, weights?: number[]) => {
    floor.visible = wall.visible = false;
    if (!p.mapId) return;
    const y = p.y ?? 0;
    const center = y + poseCenter(p.crouch ? 1 : p.pose);
    group.updateMatrix();
    local.copy(group.matrix).invert();
    let leftEdge = p.x - 0.56,
      rightEdge = p.x + 0.56,
      frontEdge = p.z - 0.56,
      backEdge = p.z + 0.56;
    let support = 0,
      near = 0.22;
    for (const b of world(p.mapId).nearby(p.x, p.z)) {
      if (b.finish === "boundary") continue;
      const dx = p.x - b.x,
        dz = p.z - b.z;
      const gapX = Math.abs(dx) - b.w / 2,
        gapZ = Math.abs(dz) - b.d / 2;
      const top = b.y + b.h / 2;
      if (gapX <= 0 && gapZ <= 0 && top <= y + 0.002 && top > support) {
        support = top;
        leftEdge = Math.max(p.x - 0.56, b.x - b.w / 2);
        rightEdge = Math.min(p.x + 0.56, b.x + b.w / 2);
        frontEdge = Math.max(p.z - 0.56, b.z - b.d / 2);
        backEdge = Math.min(p.z + 0.56, b.z + b.d / 2);
      }
      if (Math.abs(center - b.y) > b.h / 2) continue;
      const side = gapX > 0;
      const dist = side ? gapX : gapZ;
      if (dist <= 0 || dist >= near || (side && gapZ > 0)) continue;
      near = dist;
      const sign = Math.sign(side ? dx : dz);
      const mid = side ? p.z : p.x,
        face = side ? b.z : b.x,
        half = (side ? b.d : b.w) / 2;
      const left = Math.max(mid - 0.56, face - half),
        right = Math.min(mid + 0.56, face + half);
      const bottom = Math.max(y - 0.11, b.y - b.h / 2),
        ceiling = Math.min(y + 0.87, top);
      const along = (left + right) / 2;
      place(
        wall,
        side ? p.x - sign * (dist - 0.005) : along,
        (bottom + ceiling) / 2,
        side ? along : p.z - sign * (dist - 0.005),
        right - left,
        ceiling - bottom,
        side ? sign : 0,
        0,
        side ? 0 : sign,
      );
    }
    if (y - support < 0.115)
      place(
        floor,
        (leftEdge + rightEdge) / 2,
        support + 0.014,
        (frontEdge + backEdge) / 2,
        rightEdge - leftEdge,
        backEdge - frontEdge,
        0,
        1,
        0,
      );
    if (!floor.visible && !wall.visible) return;
    const rig = shadowRig(p, weights);
    count.value = rig.length;
    rig.forEach((b, i) => {
      starts[i].set(b.x, b.y, b.z, b.r);
      ends[i].set(
        b.dx,
        b.dy,
        b.dz,
        1 / (b.dx * b.dx + b.dy * b.dy + b.dz * b.dz),
      );
    });
  };
}
