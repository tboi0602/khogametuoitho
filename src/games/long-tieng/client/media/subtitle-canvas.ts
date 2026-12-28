/** Burns the Vietnamese subtitles being said into a frame of the merged video, stacked. */
export function drawSubtitle(ctx: CanvasRenderingContext2D, width: number, height: number, said: readonly { text: string; speaker?: string }[]) {
  const shown = said.filter(s => s.text);
  if (!shown.length) return;
  const size = Math.round(Math.max(16, height * 0.052));
  ctx.save();
  ctx.font = `800 ${size}px system-ui, "Segoe UI", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.lineJoin = "round";
  const rows: string[] = [];
  for (const { text, speaker } of shown) {
    const words = (speaker ? speaker + ": " : "").concat(text).split(" ");
    let row = "";
    for (const word of words) {
      const next = row ? row + " " + word : word;
      if (ctx.measureText(next).width > width * 0.86 && row) { rows.push(row); row = word; } else row = next;
    }
    if (row) rows.push(row);
  }
  const lineHeight = size * 1.25;
  // At most six rows, so three people talking at once still fit.
  rows.slice(-6).reverse().forEach((r, i) => {
    const y = height - size * 0.9 - i * lineHeight;
    ctx.lineWidth = size * 0.22;
    ctx.strokeStyle = "rgba(20, 22, 44, .92)";
    ctx.strokeText(r, width / 2, y);
    ctx.fillStyle = "#fff";
    ctx.fillText(r, width / 2, y);
  });
  ctx.restore();
}
