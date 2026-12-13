// Render once. Two low-pass stages soften the rush, then remove low rumble.
export function streamBed(ctx: AudioContext) {
  const rate = 16000;
  const buffer = ctx.createBuffer(1, rate * 6, rate);
  const data = buffer.getChannelData(0);
  let flow = 0,
    smooth = 0,
    rumble = 0,
    swell = 0.8;
  for (let i = 0; i < data.length; ) {
    const target = 0.65 + Math.random() * 0.35;
    const span = Math.floor(rate * (0.25 + 0.55 * Math.random()));
    const slope = (target - swell) / span;
    const end = Math.min(data.length, i + span);
    for (; i < end; i++) {
      flow += (2 * Math.random() - 1 - flow) * 0.36;
      smooth += (flow - smooth) * 0.34;
      rumble += (smooth - rumble) * 0.055;
      swell += slope;
      data[i] = (smooth - rumble) * 0.53 * swell;
    }
  }
  // Short upward glides give the current a few irregular ripples.
  for (
    let i = 0;
    i < data.length;
    i += 300 + Math.floor(Math.random() * 2100)
  ) {
    const hz = 380 + Math.random() * 1020;
    const amplitude = 0.035 + Math.random() * 0.09;
    for (let j = 0; j < 960; j++) {
      const t = j / rate;
      data[(i + j) % data.length] +=
        amplitude *
        Math.min(1, j / 50) *
        Math.exp(-84 * t) *
        Math.sin(2 * Math.PI * hz * t * (1 + t * 2));
    }
  }
  for (let i = 0; i < 96; i++) {
    data[i] *= i / 96;
    data[data.length - 1 - i] *= i / 96;
  }
  return buffer;
}
