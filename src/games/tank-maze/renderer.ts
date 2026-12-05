import type { TankMazeView, WeaponKind } from "./types";
import { DEATH_RAY_FLASH_SECONDS, LASER_FLASH_SECONDS, traceDeathRay, traceLaser } from "./laser";

const COLORS = {
  floor: "#e7e7e7",
  grid: "rgba(232,236,220,.045)",
  wall: "#626262",
  wallEdge: "#4b5144",
  players: ["#e31c17", "#20c51a", "#153ddb"],
  bullet: "#252525",
};

type Smoke = { x: number; y: number; age: number; drift: number; size: number };
type Effects = { match: string; round: number; time: number; smoke: Smoke[]; missileTrails: Map<number, { x: number; y: number; age: number; color: string }[]>; explosions: { x: number; y: number; age: number; color: string }[]; tanks: Map<string, { x: number; y: number; angle: number; distance: number; alive: boolean }> };
const effects = new WeakMap<HTMLCanvasElement, Effects>();

function drawWeaponIcon(context: CanvasRenderingContext2D, kind: WeaponKind) {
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
  } else if (kind === "remote") {
    context.fillRect(-3, -10, 6, 20);
    for (const radius of [6, 11]) { context.beginPath(); context.arc(1, -1, radius, -Math.PI / 2, Math.PI / 3); context.stroke(); }
  } else {
    context.moveTo(0, -12); context.bezierCurveTo(10, -3, 6, 5, 4, 8);
    context.lineTo(-4, 8); context.bezierCurveTo(-6, 5, -10, -3, 0, -12); context.fill();
    context.beginPath(); context.moveTo(-5, 3); context.lineTo(-10, 10); context.lineTo(-4, 8);
    context.moveTo(5, 3); context.lineTo(10, 10); context.lineTo(4, 8); context.stroke();
    context.fillStyle = "#aaa"; context.beginPath(); context.arc(0, -2, 2.5, 0, Math.PI * 2); context.fill();
  }
}

export function renderTankMaze(context: CanvasRenderingContext2D, view: TankMazeView, width: number, height: number, animate = true) {
  const { maze } = view;
  const scale = Math.min(width / maze.width, height / maze.height);
  const offsetX = (width - maze.width * scale) / 2;
  const offsetY = height - maze.height * scale;
  context.clearRect(0, 0, width, height);
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  context.save();
  context.translate(offsetX, offsetY);
  context.scale(scale, scale);
  context.fillStyle = COLORS.floor;
  context.fillRect(0, 0, maze.width, maze.height);
  context.beginPath(); context.rect(0, 0, maze.width, maze.height); context.clip();

  const now = performance.now();
  let fx = effects.get(context.canvas);
  if (!fx || fx.match !== view.matchId || fx.round !== view.round) {
    fx = { match: view.matchId, round: view.round, time: now, smoke: [], missileTrails: new Map(), explosions: [], tanks: new Map() };
    effects.set(context.canvas, fx);
  }
  const dt = animate ? Math.min(.05, (now - fx.time) / 1000) : 0;
  fx.time = now;
  const reducedMotion = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  for (const tank of view.tanks) {
    const old = fx.tanks.get(tank.playerId);
    if (old?.alive && !tank.alive) fx.explosions.push({ x: tank.x, y: tank.y, age: 0, color: COLORS.players[tank.seat] });
    const distance = old ? Math.hypot(tank.x - old.x, tank.y - old.y) : 0;
    let accumulated = old?.distance ?? 0;
    if (animate && tank.alive && !reducedMotion && old && distance < 20) {
      accumulated += distance;
      if (accumulated >= 4) {
        const backwards = (tank.x - old.x) * Math.cos(tank.angle) + (tank.y - old.y) * Math.sin(tank.angle) < 0;
        const direction = backwards ? 1 : -1;
        fx.smoke.push({ x: tank.x + Math.cos(tank.angle) * 18 * direction, y: tank.y + Math.sin(tank.angle) * 18 * direction, age: 0, drift: Math.sin(now * .017) * 8, size: 3 + (fx.smoke.length % 3) });
        accumulated %= 4;
      }
    }
    fx.tanks.set(tank.playerId, { x: tank.x, y: tank.y, angle: tank.angle, distance: accumulated, alive: tank.alive });
  }
  fx.smoke = fx.smoke.filter((particle) => particle.age < .7).slice(-100);
  for (const particle of fx.smoke) {
    particle.age += dt;
    particle.x += particle.drift * dt;
    particle.y -= dt * 10;
    context.fillStyle = `rgba(90, 96, 104, ${Math.max(0, .28 * (1 - particle.age / .7))})`;
    context.beginPath(); context.arc(particle.x, particle.y, particle.size + particle.age * 11, 0, Math.PI * 2); context.fill();
  }

  for (const bullet of view.bullets) {
    if (bullet.kind !== "remote" && bullet.kind !== "homing") continue;
    const trail = fx.missileTrails.get(bullet.id) ?? [];
    const last = trail.at(-1);
    if (animate && (!last || Math.hypot(last.x - bullet.x, last.y - bullet.y) > 4)) {
      trail.push({ x: bullet.x, y: bullet.y, age: 0, color: bullet.targetSeat === undefined ? "#666" : COLORS.players[bullet.targetSeat] });
    }
    fx.missileTrails.set(bullet.id, trail.slice(-25));
  }
  for (const [id, trail] of fx.missileTrails) {
    const remaining = trail.filter((puff) => puff.age < .65);
    for (const puff of remaining) {
      puff.age += dt;
      context.save(); context.globalAlpha = Math.max(0, .35 * (1 - puff.age / .65));
      context.fillStyle = puff.color;
      context.beginPath(); context.arc(puff.x, puff.y, 2 + puff.age * 7, 0, Math.PI * 2); context.fill(); context.restore();
    }
    if (remaining.length) fx.missileTrails.set(id, remaining);
    else fx.missileTrails.delete(id);
  }

  for (const wall of maze.walls) {
    context.fillStyle = COLORS.wall;
    context.fillRect(wall.x, wall.y, wall.width, wall.height);
  }

  for (const mine of view.mines ?? []) {
    if (mine.age >= .8 && !mine.triggeredBy) continue;
    context.save();
    context.translate(mine.x, mine.y);
    context.globalAlpha = mine.triggeredBy ? 1 : Math.max(.1, 1 - mine.age / .8);
    context.fillStyle = "#777"; context.strokeStyle = "#333"; context.lineWidth = 1.5;
    context.beginPath(); context.arc(0, 0, 8, 0, Math.PI * 2); context.fill(); context.stroke();
    context.fillStyle = mine.triggeredBy ? "#e52222" : "#333";
    context.beginPath(); context.arc(0, 0, 3, 0, Math.PI * 2); context.fill();
    context.restore();
  }

  for (const blast of view.blasts ?? []) {
    context.save();
    const progress = blast.age / .6;
    context.globalAlpha = Math.max(0, 1 - progress);
    context.fillStyle = "#555";
    context.beginPath(); context.arc(blast.x, blast.y, 8 + progress * 28, 0, Math.PI * 2); context.fill();
    context.strokeStyle = "#999"; context.lineWidth = 2;
    context.beginPath(); context.arc(blast.x, blast.y, 8 + progress * 36, 0, Math.PI * 2); context.stroke();
    context.restore();
  }

  for (const blast of fx.explosions) {
    blast.age += dt;
    const progress = Math.min(1, blast.age / .9);
    context.save();
    context.globalAlpha = 1 - progress;
    for (let shard = 0; shard < 16; shard += 1) {
      const angle = shard * Math.PI * 2 / 16;
      const travel = (18 + shard % 4 * 9) * progress;
      context.fillStyle = shard % 3 === 0 ? blast.color : "#444";
      context.save();
      context.translate(blast.x + Math.cos(angle) * travel, blast.y + Math.sin(angle) * travel);
      context.rotate(angle + progress * 4);
      context.fillRect(-2, -2, 4, 4);
      context.restore();
    }
    context.fillStyle = `rgba(80,80,80,${.4 * (1 - progress)})`;
    context.beginPath(); context.arc(blast.x, blast.y, 10 + progress * 25, 0, Math.PI * 2); context.fill();
    context.restore();
  }
  fx.explosions = fx.explosions.filter((blast) => blast.age < .9);

  for (const pickup of view.pickups ?? []) {
    context.save();
    context.translate(pickup.x, pickup.y);
    context.rotate(((pickup.id % 5) - 2) * .17);
    const material = context.createLinearGradient(-12, -12, 12, 12);
    material.addColorStop(0, "#c4c4c4"); material.addColorStop(1, "#777");
    context.fillStyle = material;
    context.strokeStyle = "#999";
    context.lineWidth = 1;
    context.fillRect(-12, -12, 24, 24); context.strokeRect(-12, -12, 24, 24);
    context.strokeStyle = "#ddd";
    context.beginPath(); context.moveTo(-11, 10); context.lineTo(-11, -11); context.lineTo(10, -11); context.stroke();
    context.scale(.7, .7);
    drawWeaponIcon(context, pickup.kind);
    context.restore();
  }

  for (const bullet of view.bullets) {
    context.save();
    context.translate(bullet.x, bullet.y);
    context.rotate(Math.atan2(bullet.vy, bullet.vx));
    const color = COLORS.players[view.tanks.find((tank) => tank.playerId === bullet.ownerId)?.seat ?? 0];
    if (bullet.fragment) {
      context.fillStyle = "#272727";
      context.beginPath(); context.moveTo(4, 0); context.lineTo(-3, -2.5); context.lineTo(-2, 3); context.closePath(); context.fill();
    } else if (bullet.kind === "frag") {
      context.fillStyle = "#252525"; context.strokeStyle = "#777"; context.lineWidth = 1;
      context.beginPath(); context.arc(0, 0, 6.5, 0, Math.PI * 2); context.fill(); context.stroke();
      context.fillStyle = "#b4b4b4"; context.beginPath(); context.arc(-2, -2, 1.7, 0, Math.PI * 2); context.fill();
    } else if (bullet.kind === "homing" || bullet.kind === "remote") {
      context.fillStyle = "#e68522";
      context.beginPath(); context.moveTo(-7, -3); context.lineTo(-19, 0); context.lineTo(-7, 3); context.fill();
      context.fillStyle = "#414b55";
      context.beginPath(); context.moveTo(-7, -3); context.lineTo(-12, -8); context.lineTo(-11, 8); context.lineTo(-7, 3); context.fill();
      context.fillStyle = "#f7f7ee"; context.strokeStyle = color; context.lineWidth = 2;
      context.beginPath(); context.moveTo(11, 0); context.quadraticCurveTo(4, -7, -8, -4); context.lineTo(-8, 4); context.quadraticCurveTo(4, 7, 11, 0); context.fill(); context.stroke();
      context.fillStyle = color; context.fillRect(0, -4, 3, 8);
    } else {
      context.fillStyle = "#252525";
      context.beginPath(); context.arc(0, 0, bullet.kind === "gatling" ? 2.5 : bullet.kind === "shotgun" ? 2.8 : 4, 0, Math.PI * 2); context.fill();
      context.fillStyle = "#888";
      context.beginPath(); context.arc(-1, -1, 1, 0, Math.PI * 2); context.fill();
    }
    context.restore();
  }

  for (const beam of view.lasers ?? []) {
    context.save();
    context.globalAlpha = Math.max(0, 1 - beam.age / (beam.kind === "deathray" ? DEATH_RAY_FLASH_SECONDS : LASER_FLASH_SECONDS));
    context.lineJoin = "round";
    context.lineCap = "round";
    context.beginPath();
    beam.points.forEach((point, index) => { if (index === 0) context.moveTo(point.x, point.y); else context.lineTo(point.x, point.y); });
    context.strokeStyle = "#ddd"; context.lineWidth = beam.kind === "deathray" ? 18 : 9; context.stroke();
    context.strokeStyle = COLORS.players[view.tanks.find((tank) => tank.playerId === beam.ownerId)?.seat ?? 0]; context.lineWidth = beam.kind === "deathray" ? 11 : 5; context.stroke();
    context.strokeStyle = "#fff"; context.lineWidth = beam.kind === "deathray" ? 5 : 2; context.stroke();
    context.restore();
  }

  for (const tank of view.tanks) {
    if (!tank.alive) continue;
    if (tank.weapon === "deathray" && tank.charge > 0) {
      const guide = traceDeathRay(tank, maze, view.tanks);
      context.save();
      context.strokeStyle = COLORS.players[tank.seat]; context.lineWidth = 1;
      context.globalAlpha = .35 + (2 - tank.charge) * .2;
      context.setLineDash([2, 5]);
      context.beginPath(); context.moveTo(guide.points[0].x, guide.points[0].y); context.lineTo(guide.points[1].x, guide.points[1].y); context.stroke();
      context.fillStyle = COLORS.players[tank.seat];
      context.beginPath(); context.arc(guide.points[0].x, guide.points[0].y, 3 + (2 - tank.charge) * 4, 0, Math.PI * 2); context.fill();
      context.restore();
    }
    if (tank.alive && tank.weapon === "laser") {
      const guide = traceLaser(tank, maze, view.tanks);
      context.save();
      context.strokeStyle = COLORS.players[tank.seat];
      context.lineWidth = 1.5;
      context.setLineDash([4, 6]);
      context.beginPath();
      guide.points.forEach((point, index) => { if (index === 0) context.moveTo(point.x, point.y); else context.lineTo(point.x, point.y); });
      context.stroke();
      context.restore();
    }
    context.save();
    context.translate(tank.x, tank.y);
    context.rotate(tank.angle);
    context.globalAlpha = tank.alive ? 1 : .16;
    const color = COLORS.players[tank.seat % COLORS.players.length];
    context.strokeStyle = "#242424"; context.lineWidth = 1.8;
    context.fillStyle = "#292929";
    for (const y of [-12, 7]) {
      context.beginPath(); context.roundRect(-14, y, 28, 6, 2); context.fill();
      context.strokeStyle = "#777"; context.lineWidth = 1;
      for (let x = -11; x < 13; x += 5) { context.beginPath(); context.moveTo(x, y + 1); context.lineTo(x, y + 5); context.stroke(); }
    }
    const armor = context.createLinearGradient(0, -10, 0, 10);
    armor.addColorStop(0, color); armor.addColorStop(.45, color); armor.addColorStop(1, "#242424");
    context.fillStyle = armor; context.strokeStyle = "#333"; context.lineWidth = 1.5;
    context.beginPath(); context.roundRect(-13, -10, 26, 20, 3); context.fill(); context.stroke();
    context.strokeStyle = "#ffffff70";
    context.beginPath(); context.moveTo(-10, -7); context.lineTo(10, -7); context.stroke();
    context.fillStyle = color; context.strokeStyle = "#0006";
    context.beginPath(); context.arc(-2, 0, 7, 0, Math.PI * 2); context.fill(); context.stroke();
    context.fillStyle = armor; context.fillRect(0, -3.5, 23, 7); context.strokeRect(0, -3.5, 23, 7);
    context.fillStyle = "#222"; context.fillRect(21, -3, 3, 6);
    context.restore();
  }
  context.restore();
}
