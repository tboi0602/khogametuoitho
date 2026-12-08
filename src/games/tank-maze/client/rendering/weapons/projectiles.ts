import type { TankMazeView } from "../../../logic/types";

export function drawProjectiles(context: CanvasRenderingContext2D, view: TankMazeView) {
  for (const bullet of view.bullets) {
    context.save();
    context.translate(bullet.x, bullet.y);
    context.rotate(Math.atan2(bullet.vy, bullet.vx));
    if (bullet.flameKick) {
      const progress = Math.min(1, bullet.age / .38);
      const sweep = -1.18 + progress * 2.36;
      const tangent = Math.atan2(28 * Math.cos(sweep), -9 * Math.sin(sweep));
      context.rotate((bullet.flameKickAngle ?? 0) + tangent);
      const pulse = 1 + Math.sin(bullet.age * 28) * .1;
      // Compact fire-punch silhouette: a hot core with three knuckle tips.
      context.shadowColor = "#ff3b20"; context.shadowBlur = 14;
      context.fillStyle = "#d9221f"; context.strokeStyle = "#ffb52e"; context.lineWidth = 1.1;
      context.beginPath();
      context.moveTo(17 * pulse, 0);
      context.lineTo(10, -7 * pulse); context.lineTo(6, -4 * pulse);
      context.lineTo(2, -10 * pulse); context.lineTo(-2, -5 * pulse);
      context.lineTo(-8, -9 * pulse); context.lineTo(-11, -2 * pulse);
      context.quadraticCurveTo(-16, 0, -11, 2 * pulse);
      context.lineTo(-8, 9 * pulse); context.lineTo(-2, 5 * pulse);
      context.lineTo(2, 10 * pulse); context.lineTo(6, 4 * pulse);
      context.lineTo(10, 7 * pulse); context.closePath();
      context.fill(); context.stroke(); context.shadowBlur = 0;
      context.fillStyle = "#ffe08a";
      context.beginPath(); context.moveTo(12, 0); context.quadraticCurveTo(4, -5, -7, -3); context.quadraticCurveTo(-12, 0, -7, 3); context.quadraticCurveTo(4, 5, 12, 0); context.fill();
      context.fillStyle = "#ff6a2a";
      context.globalAlpha = .85 * (1 - progress * .35);
      context.beginPath(); context.moveTo(-8, -4); context.lineTo(-25, -12); context.lineTo(-16, -2); context.closePath(); context.fill();
      context.beginPath(); context.moveTo(-9, 4); context.lineTo(-26, 12); context.lineTo(-16, 2); context.closePath(); context.fill();
    } else if (bullet.crescent) {
      context.fillStyle = "#35c759";
      context.strokeStyle = "#d9ffd7";
      context.lineWidth = 1.25;
      context.shadowColor = "#22c55e";
      context.shadowBlur = 9;
      context.beginPath();
      // A longer crescent-shaped blade, clearly stronger than a normal round.
      context.arc(0, 0, 11, -1.08, 1.08);
      context.arc(4, 0, 9, 1.08, -1.08, true);
      context.closePath();
      context.fill("evenodd");
      context.stroke();
      context.shadowBlur = 0;
    } else if (bullet.kind === "teleport") {
      context.fillStyle = "#7c4dff"; context.strokeStyle = "#ddd0ff"; context.lineWidth = 1;
      context.beginPath(); context.moveTo(7, 0); context.lineTo(-5, -4); context.lineTo(-3, 0); context.lineTo(-5, 4); context.closePath(); context.fill(); context.stroke();
    } else if (bullet.kind === "cloaked") {
      const phase = bullet.age % 1.1;
      context.globalAlpha = phase < .22 ? 1 : 0;
      context.fillStyle = "#38bdf8"; context.shadowColor = "#38bdf8"; context.shadowBlur = 8;
      context.beginPath(); context.arc(0, 0, 5, 0, Math.PI * 2); context.fill();
    } else if (bullet.kind === "ricochet") {
      context.fillStyle = "#f59e0b"; context.strokeStyle = "#fff2b2"; context.lineWidth = 1;
      context.beginPath(); context.moveTo(7, 0); context.lineTo(0, -5); context.lineTo(-7, 0); context.lineTo(0, 5); context.closePath(); context.fill(); context.stroke();
    } else if (bullet.fragment) {
      if (!bullet.stopped) context.rotate(bullet.age * ((bullet.id % 2 ? 1 : -1) * (5 + bullet.id % 7)));
      context.scale(.75 + bullet.id % 5 * .12, .7 + bullet.id % 3 * .2);
      context.fillStyle = "#272727";
      context.beginPath(); context.moveTo(4, 0); context.lineTo(-3, -2.5); context.lineTo(-2, 3); context.closePath(); context.fill();
      context.strokeStyle = bullet.stopped ? "#efac53" : "#8b8174"; context.lineWidth = .7; context.stroke();
    } else if (bullet.kind === "frag") {
      context.fillStyle = "#252525"; context.strokeStyle = "#777"; context.lineWidth = 1;
      context.beginPath(); context.arc(0, 0, 6.5, 0, Math.PI * 2); context.fill(); context.stroke();
      context.fillStyle = "#b4b4b4"; context.beginPath(); context.arc(-2, -2, 1.7, 0, Math.PI * 2); context.fill();
    } else if (bullet.kind === "homing") {
      // Homing missiles use a neutral military palette so the projectile is
      // not confused with either player's team color.
      context.fillStyle = "#f97316";
      context.beginPath(); context.moveTo(-7, -3); context.lineTo(-19, 0); context.lineTo(-7, 3); context.fill();
      context.fillStyle = "#7c2d12";
      context.beginPath(); context.moveTo(-7, -3); context.lineTo(-12, -8); context.lineTo(-11, 8); context.lineTo(-7, 3); context.fill();
      context.fillStyle = "#fff7ed"; context.strokeStyle = "#9a3412"; context.lineWidth = 2;
      context.beginPath(); context.moveTo(11, 0); context.quadraticCurveTo(4, -7, -8, -4); context.lineTo(-8, 4); context.quadraticCurveTo(4, 7, 11, 0); context.fill(); context.stroke();
      context.fillStyle = "#c2410c"; context.fillRect(0, -4, 3, 8);
    } else {
      context.fillStyle = "#252525";
      context.beginPath(); context.arc(0, 0, bullet.kind === "gatling" ? 2.5 : bullet.kind === "shotgun" ? 2.8 : 4, 0, Math.PI * 2); context.fill();
      context.fillStyle = "#888";
      context.beginPath(); context.arc(-1, -1, 1, 0, Math.PI * 2); context.fill();
    }
    context.restore();
  }
  // A fixed neutral lock-on marker shows which tank the missile is currently
  // pursuing without inheriting either player's red/green color.
  for (const bullet of view.bullets) {
    if (bullet.kind !== "homing" || bullet.targetSeat === undefined) continue;
    const target = view.tanks.find((tank) => tank.alive && tank.seat === bullet.targetSeat);
    if (!target) continue;
    context.save(); context.translate(target.x, target.y); context.strokeStyle = "#f97316"; context.lineWidth = 1.5; context.globalAlpha = .9;
    context.setLineDash([3, 3]); context.beginPath(); context.arc(0, 0, 18 + Math.sin(bullet.age * 8) * 2, 0, Math.PI * 2); context.stroke();
    context.setLineDash([]); context.beginPath(); context.moveTo(-24, 0); context.lineTo(-17, 0); context.moveTo(17, 0); context.lineTo(24, 0); context.moveTo(0, -24); context.lineTo(0, -17); context.moveTo(0, 17); context.lineTo(0, 24); context.stroke(); context.restore();
  }
}
