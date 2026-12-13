export function pitchSounds(ctx: AudioContext, output: AudioNode) {
  function tone(from: number, to: number, length: number, delay = 0, type: OscillatorType = "sine") {
    const start = ctx.currentTime + delay;
    const o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, start);
    o.frequency.exponentialRampToValueAtTime(to, start + length);
    g.gain.setValueAtTime(0.001, start);
    g.gain.linearRampToValueAtTime(0.14, start + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, start + length);
    o.connect(g).connect(output);
    o.start(start);
    o.stop(start + length);
  }

  let lastImpact = -1;
  return (sound: string) => {
    if (sound === "whistle" || sound === "end") {
      tone(1670, 1980, 0.32);
      tone(1760, 2000, 0.26, 0.06);
      if (sound === "end") tone(1980, 1650, 0.55, 0.36);
      return;
    }
    if (sound === "post") {
      tone(980, 810, 0.25);
      tone(1440, 1360, 0.17);
      return;
    }
    if (ctx.currentTime - lastImpact < 0.055) return;
    lastImpact = ctx.currentTime;
    tone(sound === "bounce" ? 120 : sound === "head" ? 290 : 205, 46, 0.15, 0, "triangle");
    if (sound === "kick") tone(380, 80, 0.065, 0, "triangle");
  };
}
