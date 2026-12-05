import type { TankMazeView } from "./types";

const COLORS = {
  floor: "#141712",
  grid: "rgba(232,236,220,.045)",
  wall: "#353a30",
  wallEdge: "#4b5144",
  players: ["#b8de32", "#df695c"],
  bullet: "#f5f6e8",
};

export function renderTankMaze(context: CanvasRenderingContext2D, view: TankMazeView, width: number, height: number) {
  const { maze } = view;
  const scale = Math.min(width / maze.width, height / maze.height);
  const offsetX = (width - maze.width * scale) / 2;
  const offsetY = (height - maze.height * scale) / 2;
  context.clearRect(0, 0, width, height);
  context.fillStyle = COLORS.floor;
  context.fillRect(0, 0, width, height);
  context.save();
  context.translate(offsetX, offsetY);
  context.scale(scale, scale);

  context.strokeStyle = COLORS.grid;
  context.lineWidth = 1 / scale;
  for (let x = 0; x <= maze.width; x += maze.cellSize) { context.beginPath(); context.moveTo(x, 0); context.lineTo(x, maze.height); context.stroke(); }
  for (let y = 0; y <= maze.height; y += maze.cellSize) { context.beginPath(); context.moveTo(0, y); context.lineTo(maze.width, y); context.stroke(); }

  for (const wall of maze.walls) {
    context.fillStyle = COLORS.wall;
    context.fillRect(wall.x + 2, wall.y + 2, wall.width - 4, wall.height - 4);
    context.strokeStyle = COLORS.wallEdge;
    context.lineWidth = 1;
    context.strokeRect(wall.x + 2.5, wall.y + 2.5, wall.width - 5, wall.height - 5);
  }

  for (const bullet of view.bullets) {
    context.fillStyle = COLORS.bullet;
    context.beginPath();
    context.arc(bullet.x, bullet.y, 4.5, 0, Math.PI * 2);
    context.fill();
  }

  for (const tank of view.tanks) {
    context.save();
    context.translate(tank.x, tank.y);
    context.rotate(tank.angle);
    context.globalAlpha = tank.alive ? 1 : .16;
    context.fillStyle = COLORS.players[tank.seat % COLORS.players.length];
    context.fillRect(-13, -10, 26, 20);
    context.fillStyle = COLORS.floor;
    context.fillRect(-9, -5, 12, 10);
    context.fillStyle = COLORS.players[tank.seat % COLORS.players.length];
    context.fillRect(0, -3, 22, 6);
    context.restore();
  }
  context.restore();
}
