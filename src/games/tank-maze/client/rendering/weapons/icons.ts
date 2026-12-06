import type { WeaponKind } from "../../../logic/types";

export function drawWeaponIcon(context: CanvasRenderingContext2D, kind: WeaponKind) {
  context.lineWidth = 2.5;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = "#444";
  context.fillStyle = "#444";
  context.beginPath();
  if (kind === "laser") {
    context.moveTo(2, -11); context.lineTo(-8, 2); context.lineTo(-1, 2);
    context.lineTo(-3, 11); context.lineTo(9, -3); context.lineTo(2, -3); context.closePath(); context.fill();
  } else if (kind === "shotgun") {
    context.moveTo(-9, 6); context.lineTo(8, -8); context.moveTo(-6, 9); context.lineTo(11, -5); context.stroke();
    for (const [x, y] of [[-9, -8], [-4, -11], [-12, -3]]) { context.beginPath(); context.arc(x, y, 1.8, 0, Math.PI * 2); context.fill(); }
  } else if (kind === "gatling") {
    for (const x of [-7, 0, 7]) { context.beginPath(); context.roundRect(x - 2, -9, 4, 16, 2); context.fill(); }
    context.fillRect(-11, 4, 22, 4);
  } else if (kind === "frag") {
    for (let i = 0; i < 12; i += 1) {
      const angle = i * Math.PI / 6;
      const radius = i % 2 === 0 ? 12 : 5;
      if (i === 0) context.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
      else context.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    context.closePath(); context.fill();
  } else if (kind === "mine") {
    context.arc(0, 0, 7, 0, Math.PI * 2); context.fill();
    for (let i = 0; i < 8; i += 1) {
      const angle = i * Math.PI / 4;
      context.beginPath(); context.moveTo(Math.cos(angle) * 7, Math.sin(angle) * 7); context.lineTo(Math.cos(angle) * 12, Math.sin(angle) * 12); context.stroke();
    }
  } else if (kind === "deathray") {
    for (const y of [-7, 0, 7]) { context.beginPath(); context.moveTo(-11, y); context.lineTo(7, y); context.stroke(); }
    context.beginPath(); context.moveTo(3, -11); context.lineTo(12, 0); context.lineTo(3, 11); context.stroke();
  } else {
    context.moveTo(0, -12); context.bezierCurveTo(10, -3, 6, 5, 4, 8);
    context.lineTo(-4, 8); context.bezierCurveTo(-6, 5, -10, -3, 0, -12); context.fill();
    context.beginPath(); context.moveTo(-5, 3); context.lineTo(-10, 10); context.lineTo(-4, 8);
    context.moveTo(5, 3); context.lineTo(10, 10); context.lineTo(4, 8); context.stroke();
    context.fillStyle = "#aaa"; context.beginPath(); context.arc(0, -2, 2.5, 0, Math.PI * 2); context.fill();
  }
}
