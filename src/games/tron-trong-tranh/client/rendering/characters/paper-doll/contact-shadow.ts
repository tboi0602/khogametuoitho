import { shadowRig } from "./gait";
import * as T from "three";
import {
  activePose,
  poses,
  localBones,
  poseCenter,
  type Body,
} from "../../../../logic/doll";
import { world } from "../../../../logic/maps/world";

const capacity = Math.max(...poses.map((_, i) => localBones(i).length));
// Sized for the unified 1.48 m clay figure (scales down automatically in Petit).
const baseShadowExtent = 1.08;

// Project a short-range ambient shadow onto the supporting floor and the
// nearest wall. Limit it to that face, including on thin freestanding art.
export function contactShadow(group: T.Group) {
  const ends = Array.from({ length: capacity }, () => new T.Vector4());
  const starts = ends.map(() => new T.Vector4());
  const count = { value: 0 };
  function plane(opacity: number) {
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        starts: { value: starts },
        ends: { value: ends },
        count,
        opacity: { value: opacity },
        faceNormal: { value: new T.Vector3(0, 1, 0) },
      },
      vertexShader: `
      varying vec3 worldPoint;
      void main(){
        vec4 point = modelMatrix * vec4(position,1.);
        worldPoint = point.xyz;
        gl_Position = projectionMatrix * viewMatrix * point;
      }`,
      // Flatten every limb onto the receiving face, then soften and fade it by
      // how far that limb floats above the face. Taking the strongest limb (not
      // the nearest surface point in 3D) keeps the silhouette evenly dark
      // instead of pooling behind whichever part happens to touch the wall.
      fragmentShader: `
      varying vec3 worldPoint;
      uniform vec4 starts[${capacity}],ends[${capacity}];
      uniform vec3 faceNormal;
      uniform int count;
      uniform float opacity;
      void main(){
        float shade=0.;
        for(int i=0;i<${capacity};i++){
          if(i>=count)break;
          vec3 a=starts[i].xyz-worldPoint, d=ends[i].xyz;
          float ha=dot(a,faceNormal), hd=dot(d,faceNormal);
          vec3 a2=a-faceNormal*ha, d2=d-faceNormal*hd;
          float len=dot(d2,d2);
          float t=len>1e-6?clamp(-dot(a2,d2)/len,0.,1.):0.;
          float lift=max(0.,ha+t*hd-starts[i].w);
          float gap=length(a2+t*d2)-starts[i].w;
          float soft=.025+lift*.18;
          float limb=(1.-smoothstep(-.015,soft,gap))*(1.-smoothstep(.01,.12,lift));
          shade=max(shade,limb);
        }
        gl_FragColor=vec4(.055,.026,.019,opacity*shade);
      }`,
    });
    const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), material);
    mesh.matrixAutoUpdate = false;
    mesh.visible = false;
    group.add(mesh);
    return mesh;
  }
  // Keep feet grounded without drawing a dark outline around a hidden player.
  const floor = plane(0.17),
    wall = plane(0.08);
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
    (mesh.material as T.ShaderMaterial).uniforms.faceNormal.value.set(nx, ny, nz);
    rotation.compose(position.set(x, y, z), q, size.set(w, h, 1));
    mesh.matrix.multiplyMatrices(local, rotation);
    mesh.matrixWorldNeedsUpdate = true;
    mesh.visible = true;
  }
  return (p: Body, weights?: number[]) => {
    floor.visible = wall.visible = false;
    if (!p.mapId) return;
    const y = p.y ?? 0;
    const scale = p.scale ?? 1;
    const shadowExtent = baseShadowExtent * scale;
    const center = y + poseCenter(activePose(p), scale);
    group.updateMatrix();
    local.copy(group.matrix).invert();
    let leftEdge = p.x - shadowExtent,
      rightEdge = p.x + shadowExtent,
      frontEdge = p.z - shadowExtent,
      backEdge = p.z + shadowExtent;
    let support = 0,
      near = 0.34 * scale;
    for (const b of world(p.mapId).nearby(p.x, p.z)) {
      if (b.finish === "boundary") continue;
      const dx = p.x - b.x,
        dz = p.z - b.z;
      const gapX = Math.abs(dx) - b.w / 2,
        gapZ = Math.abs(dz) - b.d / 2;
      const top = b.y + b.h / 2;
      if (gapX <= 0 && gapZ <= 0 && top <= y + 0.002 && top > support) {
        support = top;
        leftEdge = Math.max(p.x - shadowExtent, b.x - b.w / 2);
        rightEdge = Math.min(p.x + shadowExtent, b.x + b.w / 2);
        frontEdge = Math.max(p.z - shadowExtent, b.z - b.d / 2);
        backEdge = Math.min(p.z + shadowExtent, b.z + b.d / 2);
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
      const left = Math.max(mid - shadowExtent, face - half),
        right = Math.min(mid + shadowExtent, face + half);
      const bottom = Math.max(y - 0.11, b.y - b.h / 2),
        ceiling = Math.min(y + 1.7, top);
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
