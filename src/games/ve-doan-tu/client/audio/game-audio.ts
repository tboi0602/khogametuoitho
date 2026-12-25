const key = "kgt:ve-doan-tu:volume";
const clips = ["sketchbook", "tick", "correct", "wrong", "secret", "win", "pencil"] as const;
type Clip = typeof clips[number];
export type Levels = { music: number; effects: number };
const defaults: Levels = { music: 24, effects: 60 };

export function readLevels(): Levels {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null");
    if ([saved?.music, saved?.effects].every(n => Number.isFinite(n) && n >= 0 && n <= 100)) return saved;
  } catch { /* Private storage may be disabled. */ }
  return defaults;
}

let mixer: ReturnType<typeof createMixer> | undefined;

function createMixer() {
  const ctx = new AudioContext();
  const music = ctx.createGain();
  const effects = ctx.createGain();
  music.connect(ctx.destination);
  effects.connect(ctx.destination);
  const buffers = new Map<Clip, AudioBuffer>();
  const controller = new AbortController();
  let pencilAt = -1;
  function set(levels: Levels) {
    music.gain.setTargetAtTime(levels.music / 100, ctx.currentTime, 0.015);
    effects.gain.setTargetAtTime(levels.effects / 100, ctx.currentTime, 0.015);
  }
  function play(clip: Clip) {
    const buffer = buffers.get(clip);
    if (!buffer) return;
    if (clip !== "sketchbook" && document.hidden) return;
    if (clip !== "sketchbook" && ctx.state !== "running" && !navigator.userActivation?.isActive) return;
    if (clip === "pencil") {
      if (ctx.currentTime - pencilAt < 0.29) return;
      pencilAt = ctx.currentTime;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = clip === "sketchbook";
    source.connect(source.loop ? music : effects);
    source.start();
  }
  const wake = () => {
    if (!document.hidden && ctx.state === "suspended") void ctx.resume().catch(() => {});
  };
  const visibility = () => {
    if (document.hidden) void ctx.suspend().catch(() => {});
    else wake();
  };
  const { signal } = controller;
  window.addEventListener("pointerdown", wake, { signal, capture: true });
  window.addEventListener("keydown", wake, { signal, capture: true });
  document.addEventListener("visibilitychange", visibility, { signal });
  set(readLevels());
  visibility();
  for (const clip of clips) {
    void fetch(`/games/ve-doan-tu/audio/${clip}.mp3`, { signal })
      .then(response => response.arrayBuffer())
      .then(bytes => ctx.decodeAudioData(bytes))
      .then(buffer => {
        if (signal.aborted) return;
        buffers.set(clip, buffer);
        if (clip === "sketchbook") play(clip);
      }).catch(() => { /* A missing clip must never interrupt a match. */ });
  }
  return { play, set, dispose() { controller.abort(); void ctx.close(); } };
}

let release: number | undefined;

export function startAudio() {
  if (!window.AudioContext) return;
  window.clearTimeout(release);
  mixer ??= createMixer();
  // Keep the same loop across the entry, lobby and match header handoff.
  return () => {
    release = window.setTimeout(() => { mixer?.dispose(); mixer = undefined; }, 200);
  };
}

export function changeLevels(levels: Levels) {
  mixer?.set(levels);
  try { localStorage.setItem(key, JSON.stringify(levels)); } catch { /* Session only. */ }
}

export function cue(clip: Exclude<Clip, "sketchbook">) { mixer?.play(clip); }
