import type { V3 } from "../../../logic/math";

/** Project the halo above the head at its actual distance, including on the local doll. */
export function dizzyStars(c: CanvasRenderingContext2D, x: number, headY: number, head: V3,
  project: (p: V3) => number[] | undefined, time: number) {
  const top = project({ x: head.x, y: head.y + 0.85, z: head.z });
  const y = Math.min(headY - 26, top?.[1] ?? headY - 40);
  const radius = Math.min(36, Math.max(16, (headY - y) * 0.6));
  c.save();
  c.translate(top?.[0] ?? x, y);
  c.strokeStyle = "#fff2a0ba";
  c.lineWidth = 2;
  c.beginPath();
  c.ellipse(0, 0, radius, radius * 0.27, -0.14, 0, 2 * Math.PI);
  c.stroke();
  for (let j = 0; j < 3; j++) {
    const a = time * 5.7 + j * 2 * Math.PI / 3;
    const size = Math.min(11, radius * 0.38) * (1 + 0.14 * Math.sin(a));
    c.save();
    c.translate(Math.cos(a) * radius, Math.sin(a) * radius * 0.27 - Math.cos(a) * radius * 0.14);
    c.rotate(a * 1.52);
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const d = i % 2 ? size * 0.48 : size;
      c.lineTo(d * Math.sin(Math.PI * i / 5), -d * Math.cos(Math.PI * i / 5));
    }
    c.closePath();
    c.lineWidth = 2.2;
    c.strokeStyle = "#803d14";
    c.fillStyle = j === 0 ? "#fff9b5" : "#ffdc39";
    c.stroke();
    c.fill();
    c.restore();
  }
  c.restore();
  return y;
}
