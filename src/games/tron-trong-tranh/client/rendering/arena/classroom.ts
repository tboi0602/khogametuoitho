import { decorateCampus, directions } from "./campus-decor";
import { decorate } from "./decor";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { blocks } from "../../../logic/school";
import { colors } from "../../../logic/paint/skin";
export function classroom() {
  const room = new T.Group();
  const pieces: T.BufferGeometry[] = [];
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    angle = 0,
  ) {
    const g = new T.BoxGeometry(w, h, d);
    const c = new T.Color(colors[color]);
    const rgb = [];
    for (let i = 0; i < 24; i++) rgb.push(c.r, c.g, c.b);
    g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    g.rotateZ(angle);
    g.translate(x, y, z);
    pieces.push(g);
  }
  for (const b of blocks) box(b.x, b.y, b.z, b.w, b.h, b.d, b.color);
  for (let i = 0; i < 22; i++)
    for (let j = 0; j < 10; j++) {
      box(i - 6.5, 0.006, j - 4.5, 0.987, 0.008, 0.987, (i + j) % 2 ? 19 : 15);
    }
  for (const z of [-2.27, 0.08])
    for (const x of [-4.1, -1.7, 1.75, 4.15]) {
      box(x, 0.014, z, 1.54, 0.006, 0.82, 13);
      box(x, 0.68, z, 1.37, 0.052, 0.64, 14);
      box(x, 0.43, z, 1.29, 0.32, 0.631, 5);
      box(x + 0.05, 0.855, z, 0.28, 0.025, 0.028, 8);
    }
  for (const z of [-4.95, 4.95])
    for (const [x, w] of [
      [-1.5, 11],
      [10.8, 8.4],
    ])
      box(x, 0.085, z, w, 0.17, 0.08, 3);
  for (const x of [-6.95, 14.95])
    for (const z of [-3.2, 3.2]) box(x, 0.085, z, 0.08, 0.17, 3.6, 3);
  for (let i = 0; i < 22; i++) {
    const x = -6.5 + i;
    box(x, 3.37, -4.965, 0.98, 0.18, 0.05, 0);
    box(x, 3.11, -4.92, 0.29, 0.29, 0.02, [7, 9, 8, 2][i % 4], Math.PI / 4);
  }
  for (const z of [-2.9, 3.4]) {
    box(-6.78, 1, z, 0.27, 0.1, 2.48, 15);
    box(-6.8, 1.25, z, 0.08, 0.44, 2.26, 12);
    box(-6.7, 2.96, z, 0.14, 0.09, 2.55, 6);
  }
  for (const z of [-3, 0, 3])
    for (const x of [-3.6, 3.6, 9, 13]) {
      box(x, 3.54, z, 2, 0.09, 0.4, 13);
      box(x, 3.48, z, 1.9, 0.05, 0.32, 0);
    }
  for (let i = 0; i < 3; i++)
    box(-4 + i * 0.28, 0.757, -4.7, 0.21, 0.03, 0.032, [0, 8, 11][i]);
  decorate(box);
  decorateCampus(box);
  const merged = mergeGeometries(pieces);
  pieces.forEach((g) => g.dispose());
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    // Keep thin panel backs opaque at close range, including decorative trim.
    side: T.DoubleSide,
    shadowSide: T.BackSide,
    roughness: 1,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 roomPoint;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nroomPoint=position;",
      );
    shader.fragmentShader =
      "varying vec3 roomPoint;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        [
          "#include <color_fragment>",
          "float grain=fract(sin(dot(floor(roomPoint*280.),vec3(17.1,73.7,41.33)))*2987.5);",
          "diffuseColor.rgb*=.91+.15*grain;",
          "if(vColor.r>vColor.g*1.55&&vColor.b<vColor.g*.68){",
          " float ring=sin(roomPoint.y*176.+3.*sin(roomPoint.x*3.+roomPoint.z*9.)+sin(roomPoint.x*15.));",
          " diffuseColor.rgb*=.85+.12*ring+.04*sin(roomPoint.y*423.+ring*4.);",
          "}",
          "vec3 pRoom=roomPoint;",
          "float distGlass=min(abs(pRoom.x+7.),abs(15.-pRoom.x));",
          "float stripe=abs(mod(pRoom.z+1.55+.40*distGlass,3.1)-1.55);",
          "float sunPatch=(1.-smoothstep(.96,1.27,stripe))*smoothstep(.01,.11,stripe)*(1.-smoothstep(1.8,6.,distGlass));",
          "diffuseColor.rgb*=.86+vec3(.55,.45,.27)*sunPatch*(1.-smoothstep(1.6,2.8,pRoom.y));",
          "diffuseColor.rgb*=.68+.32*smoothstep(.0,.27,pRoom.y);",
          "if(pRoom.y<.013){",
          "if(pRoom.y<.007){",
          " vec2 tile=floor(pRoom.xz);vec2 uv=fract(pRoom.xz);",
          " float seam=smoothstep(0.,.017,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));",
          " diffuseColor.rgb*=mix(.62,.93+.07*mod(tile.x+tile.y,2.),seam);",
          " if(pRoom.z>5.)diffuseColor.rgb*=vec3(.97,.78,.6);",
          " else if(pRoom.z< -5.)diffuseColor.rgb*=vec3(.85,.92,1.26);",
          " else diffuseColor.rgb*=vec3(.66,.98,1.42);",
          "}",
          "float fleck=sin(26.*pRoom.x+sin(46.*pRoom.z+grain))+sin(6.*pRoom.z+grain*2.);",
          "diffuseColor.rgb*=.96+.038*fleck;",
          "}",
          "if(abs(pRoom.z)>5.2||pRoom.x< -7.2||pRoom.x>15.2){",
          "vec2 lamp=mod(pRoom.xz+vec2(1.,0.),vec2(6.,6.))-vec2(3.);",
          "diffuseColor.rgb*=1.06+.36*(1.-smoothstep(.3,3.8,length(lamp)));",
          "}",
          "if(distGlass<.16 && vColor.b>vColor.r*1.8 && pRoom.y>1.)diffuseColor.rgb+=vec3(.21,.29,.32)*smoothstep(1.,3.,pRoom.y);",
        ].join("\n"),
      );
  };
  const surface = new T.Mesh(merged, material);
  surface.castShadow = surface.receiveShadow = true;
  room.add(surface);
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = colors[16];
  ctx.fillRect(0, 0, 1024, 384);
  ctx.strokeStyle = colors[0];
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.font = "italic bold 64px Georgia";
  ctx.fillStyle = colors[0];
  ctx.fillText("Giờ ra chơi", 85, 119);
  ctx.stroke(
    new Path2D(
      "M80 143 Q260 129 434 143 M680 160 L920 52 L803 233 L776 161 L920 52 L743 145 Z M776 161 L748 193 L743 145",
    ),
  );
  ctx.font = "italic 48px Georgia";
  ctx.fillStyle = colors[1];
  ctx.fillText("2 + 3 = 5", 142, 282);
  ctx.setLineDash([13, 14]);
  ctx.beginPath();
  ctx.moveTo(500, 290);
  ctx.bezierCurveTo(715, 252, 458, 237, 688, 183);
  ctx.stroke();
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const board = new T.Mesh(
    new T.PlaneGeometry(4.6, 1.78),
    new T.MeshStandardMaterial({ map }),
  );
  board.position.set(-3.7, 1.66, -4.798);
  board.userData.board = ctx;
  room.add(board);
  directions(room);
  return room;
}
