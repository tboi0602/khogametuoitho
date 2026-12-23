import * as T from "three";

// Small readable landmarks. Keep neighbouring walls plain for the paint tool.
export function placard(
  room: T.Group,
  label: string,
  x: number,
  y: number,
  z: number,
  width: number,
  bg: number,
  fg = 0xfff2cd,
  yaw = 0,
) {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 144;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#" + bg.toString(16).padStart(6, "0");
  ctx.fillRect(0, 0, 768, 144);
  ctx.fillStyle = ctx.strokeStyle = "#" + fg.toString(16).padStart(6, "0");
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, 752, 128);
  ctx.textAlign = "center";
  ctx.font = "bold 78px Arial";
  ctx.fillText(label, 384, 99, 700);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const mesh = new T.Mesh(
    new T.PlaneGeometry(width, (width * 144) / 768),
    new T.MeshBasicMaterial({ map }),
  );
  mesh.position.set(x, y, z);
  mesh.rotation.y = yaw;
  room.add(mesh);
}
