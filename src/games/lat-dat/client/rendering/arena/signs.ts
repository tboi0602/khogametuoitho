import * as T from "three";
import type { Level } from "../../../logic/levels/cloud-isle";
import { kitMaterial, type Kit } from "../assets/kit";
import { SIGN_BOARD } from "../assets/kit-sizes";
import { SCENERY } from "./palette";

function boardTexture(lines: string[]) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const c = canvas.getContext("2d")!;
  // A pale card pinned to the planks, a little worn at the edges.
  c.fillStyle = SCENERY.signBoard;
  c.beginPath();
  c.roundRect(0, 0, 1024, 512, 24);
  c.fill();
  c.strokeStyle = "rgba(63, 53, 43, 0.25)";
  c.lineWidth = 10;
  c.beginPath();
  c.roundRect(18, 18, 988, 476, 16);
  c.stroke();
  c.fillStyle = SCENERY.signInk;
  c.textAlign = "center";
  c.textBaseline = "middle";
  const size = lines.some((l) => l.length > 30) ? 60 : 74;
  c.font = `800 ${size}px "Be Vietnam Pro", system-ui, "Segoe UI", sans-serif`;
  const gap = size * 1.3;
  lines.forEach((line, i) => c.fillText(line, 512, 262 + (i - (lines.length - 1) / 2) * gap));
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/**
 * Tutorial boards from the kit (planked board on two posts under a small roof), facing the
 * player walking up from −Z, with a painted card of dark text on the board.
 */
export function buildSigns(level: Level, kit: Kit) {
  const group = new T.Group();
  const disposables: { dispose(): void }[] = [];
  const keep = <D extends { dispose(): void }>(d: D) => (disposables.push(d), d);
  const wood = keep(kitMaterial());
  const face = keep(new T.PlaneGeometry(SIGN_BOARD.w, SIGN_BOARD.h));
  for (const sign of level.signs) {
    const holder = new T.Group();
    holder.position.set(...sign.at);
    holder.rotation.y = sign.yaw + Math.PI;
    const board = new T.Mesh(kit.get("sign"), wood);
    board.castShadow = board.receiveShadow = true;
    const text = new T.Mesh(face, keep(new T.MeshStandardMaterial({ map: keep(boardTexture(sign.lines)), roughness: 0.85 })));
    text.position.set(0, SIGN_BOARD.y, 0.075);
    text.receiveShadow = true;
    holder.add(board, text);
    group.add(holder);
  }
  return { group, dispose: () => disposables.forEach((d) => d.dispose()) };
}
