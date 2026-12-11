import type { CaroMark, CaroView } from "../../logic/types";
import { cellKey, parseCellKey } from "../../logic/types";

export type Camera = { x: number; y: number; zoom: number };
const COLORS = { x: "#e5484d", o: "#2878d7" };

export function drawBoard(canvas: HTMLCanvasElement, view: CaroView | null, camera: Camera, hover: { x: number; y: number } | null, showPreview: boolean) {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const width = Math.max(1, Math.floor(rect.width * dpr));
  const height = Math.max(1, Math.floor(rect.height * dpr));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, rect.width, rect.height);
  ctx.fillStyle = "#f3f0e3";
  ctx.fillRect(0, 0, rect.width, rect.height);

  const cell = 38 * camera.zoom;
  const ox = rect.width / 2 - (camera.x + .5) * cell;
  const oy = rect.height / 2 - (camera.y + .5) * cell;
  if (view?.lastMove) {
    const { x, y } = parseCellKey(view.lastMove);
    const inset = Math.max(1, cell * .055);
    const size = cell - inset * 2;
    ctx.fillStyle = "#ffdd87";
    ctx.fillRect(ox + x * cell + inset, oy + y * cell + inset, size, size);
    ctx.strokeStyle = "#ad7018";
    ctx.lineWidth = Math.max(1, cell * .045);
    ctx.strokeRect(ox + x * cell + inset, oy + y * cell + inset, size, size);
  }

  ctx.strokeStyle = "rgba(59,67,77,.17)";
  ctx.lineWidth = 1;
  const startX = Math.floor(-ox / cell) - 1, endX = Math.ceil((rect.width - ox) / cell) + 1;
  const startY = Math.floor(-oy / cell) - 1, endY = Math.ceil((rect.height - oy) / cell) + 1;
  for (let x = startX; x <= endX; x++) {
    const px = ox + x * cell;
    ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, rect.height); ctx.stroke();
  }
  for (let y = startY; y <= endY; y++) {
    const py = oy + y * cell;
    ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(rect.width, py); ctx.stroke();
  }
  const drawStone = (x: number, y: number, mark: CaroMark, alpha = 1) => {
    const px = ox + (x + .5) * cell, py = oy + (y + .5) * cell;
    const radius = Math.max(10, cell * .3);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = COLORS[mark];
    ctx.lineWidth = Math.max(3, cell * .1);
    ctx.lineCap = "round";
    ctx.beginPath();
    if (mark === "o") ctx.arc(px, py, radius, 0, Math.PI * 2);
    else {
      const arm = radius * .82;
      ctx.moveTo(px - arm, py - arm); ctx.lineTo(px + arm, py + arm);
      ctx.moveTo(px + arm, py - arm); ctx.lineTo(px - arm, py + arm);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  };
  if (!view) return;
  if (showPreview && hover && view.phase === "playing" && !view.marks[cellKey(hover.x, hover.y)]) {
    drawStone(hover.x, hover.y, view.players.findIndex((p) => p.id === view.currentPlayerId) === 0 ? "x" : "o", .5);
  }
  for (const [key, mark] of Object.entries(view.marks)) {
    const { x, y } = parseCellKey(key);
    drawStone(x, y, mark);
  }
  if (view.winningLine.length) {
    const first = parseCellKey(view.winningLine[0]);
    const last = parseCellKey(view.winningLine[view.winningLine.length - 1]);
    ctx.strokeStyle = "#f0a51a";
    ctx.lineWidth = Math.max(3, cell * .12);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(ox + (first.x + .5) * cell, oy + (first.y + .5) * cell);
    ctx.lineTo(ox + (last.x + .5) * cell, oy + (last.y + .5) * cell);
    ctx.stroke();
  }
}
