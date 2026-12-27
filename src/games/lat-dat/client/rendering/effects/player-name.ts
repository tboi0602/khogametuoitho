/** A fine outline keeps the letters readable over sky and dark scenery. */
export function drawPlayerName(
  c: CanvasRenderingContext2D, name: string, x: number, y: number, color = "#fff", maxWidth = 158,
) {
  c.lineJoin = "round";
  c.lineWidth = 3;
  c.strokeStyle = "#102334e6";
  c.strokeText(name, x, y, maxWidth);
  c.fillStyle = color;
  c.fillText(name, x, y, maxWidth);
}
