/** Deterministic PRNG (Mulberry32) so spray dots replay identically on every peer. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function drawSprayBurst(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  seed: number,
): void {
  const rand = mulberry32(seed);
  const density = Math.max(10, Math.round(radius * 1.4));
  ctx.fillStyle = color;
  for (let i = 0; i < density; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = Math.sqrt(rand()) * radius;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist;
    ctx.fillRect(x + dx, y + dy, 1.8, 1.8);
  }
}
