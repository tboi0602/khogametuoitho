export function synth(ctx: AudioContext) {
  const master = ctx.createGain();
  master.gain.value = 0.46;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -17;
  limiter.ratio.value = 3;
  master.connect(limiter);
  limiter.connect(ctx.destination);
  const room = ctx.createConvolver(),
    impulse = ctx.createBuffer(
      2,
      Math.floor(ctx.sampleRate * 0.68),
      ctx.sampleRate,
    );
  for (let ch = 0; ch < 2; ch++) {
    const a = impulse.getChannelData(ch);
    for (let i = 0; i < a.length; i++)
      a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / a.length, 4);
  }
  room.buffer = impulse;
  const echo = ctx.createGain();
  echo.gain.value = 0.13;
  room.connect(echo);
  echo.connect(master);
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  function envelope(
    source: AudioNode,
    time: number,
    length: number,
    volume: number,
    attack = 0.008,
  ) {
    const gain = ctx.createGain();
    source.connect(gain);
    gain.connect(master);
    gain.connect(room);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(
      volume,
      time + Math.min(attack, length * 0.35),
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, time + length);
  }
  function note(
    from: number,
    to: number,
    len: number,
    vol: number,
    type: OscillatorType = "sine",
    delay = 0,
    attack = 0.01,
  ) {
    const osc = ctx.createOscillator(),
      now = ctx.currentTime + delay;
    osc.type = type;
    osc.frequency.setValueAtTime(from, now);
    osc.frequency.exponentialRampToValueAtTime(to, now + len);
    envelope(osc, now, len, vol, attack);
    osc.start(now);
    osc.stop(now + len);
  }
  function noise(
    hz: number,
    len: number,
    vol: number,
    delay = 0,
    attack = 0.008,
  ) {
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      now = ctx.currentTime + delay;
    src.buffer = buffer;
    src.loop = true;
    filter.type = "bandpass";
    filter.frequency.value = hz;
    filter.Q.value = 0.8;
    src.connect(filter);
    envelope(filter, now, len, vol, attack);
    src.start(now, Math.random());
    src.stop(now + len);
  }
  return {
    master,
    note,
    noise,
    mute(value: boolean) {
      master.gain.setTargetAtTime(value ? 0 : 0.46, ctx.currentTime, 0.03);
    },
  };
}
