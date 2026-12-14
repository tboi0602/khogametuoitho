function impulse(ctx: AudioContext, room: boolean) {
  const len = room ? 0.35 : 0.9;
  const b = ctx.createBuffer(
    2,
    Math.floor(ctx.sampleRate * len),
    ctx.sampleRate,
  );
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let low = 0;
    for (let i = 0; i < d.length; i++) {
      low += (Math.random() * 2 - 1 - low) * (room ? 0.54 : 0.14);
      d[i] = low * 0.075 * (1 - i / d.length) ** 3;
    }
    for (const t of room ? [0.011, 0.019, 0.031] : [0.041, 0.089, 0.132])
      d[Math.floor((t + c * 0.0017) * ctx.sampleRate)] +=
        0.53 * Math.exp(-6 * t);
  }
  return b;
}
export function reverbs(ctx: AudioContext, input: AudioNode, out: AudioNode) {
  const sends = [false, true].map((room) => {
    const con = ctx.createConvolver(),
      gain = ctx.createGain();
    con.buffer = impulse(ctx, room);
    gain.gain.value = room ? 0 : 0.105;
    input.connect(con).connect(gain).connect(out);
    return gain.gain;
  });
  let local = false;
  return (inside: boolean) => {
    if (inside === local) return;
    local = inside;
    sends.forEach((g, i) =>
      g.setTargetAtTime(
        Number(inside) === i ? (inside ? 0.18 : 0.105) : 0,
        ctx.currentTime,
        0.085,
      ),
    );
  };
}
