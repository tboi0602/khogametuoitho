import { createBgm, type MusicTrack } from "./bgm";
import { readAudioLevels, subscribeAudioLevels, type AudioLevels } from "./settings";
import { createSfx } from "./sfx";
import { createTrainAmbience } from "./train-ambience";

type Mixer = ReturnType<typeof createMixer>;

function createMixer() {
  let ctx: AudioContext | null = null;
  let musicGain: GainNode | null = null;
  let effectsGain: GainNode | null = null;
  let levels: AudioLevels = readAudioLevels();
  let disposed = false;

  const controller = new AbortController();

  function ensure() {
    if (disposed || typeof window === "undefined" || typeof AudioContext === "undefined") return null;
    if (!ctx) {
      ctx = new AudioContext();
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -10;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.14;
      compressor.connect(ctx.destination);

      musicGain = ctx.createGain();
      effectsGain = ctx.createGain();
      musicGain.connect(compressor);
      effectsGain.connect(compressor);
      apply(levels);
    }
    if (!document.hidden && ctx.state === "suspended") {
      void ctx.resume().then(() => bgm.tick()).catch(() => {});
    }
    return ctx;
  }

  function apply(next: AudioLevels) {
    levels = next;
    if (!ctx || !musicGain || !effectsGain) return;
    const now = ctx.currentTime;
    // Gentle perceptual curve so 40–50% BGM leaves generous headroom for punchy SFX.
    musicGain.gain.setTargetAtTime((next.music / 100) ** 1.35 * 0.55, now, 0.02);
    effectsGain.gain.setTargetAtTime((next.effects / 100) ** 1.15 * 0.95, now, 0.02);
  }

  const bgm = createBgm(
    () => (ctx && !document.hidden ? ctx : null),
    () => musicGain,
  );
  const resolveEffects = () => {
    const c = ensure();
    if (!c || !effectsGain || document.hidden || levels.effects <= 0) return null;
    return { ctx: c, out: effectsGain };
  };
  const sfx = createSfx(resolveEffects);
  const train = createTrainAmbience(resolveEffects);

  const wake = () => {
    const c = ensure();
    if (c && c.state === "running") {
      bgm.tick();
      train.tick();
    }
  };
  const onVisibility = () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend().catch(() => {});
    else
      void ctx
        .resume()
        .then(() => {
          bgm.tick();
          train.tick();
        })
        .catch(() => {});
  };

  if (typeof window !== "undefined") {
    const { signal } = controller;
    window.addEventListener("pointerdown", wake, { signal, capture: true });
    window.addEventListener("keydown", wake, { signal, capture: true });
    document.addEventListener("visibilitychange", onVisibility, { signal });
  }
  const unsubscribe = subscribeAudioLevels(apply);

  return {
    sfx,
    train,
    unlock: wake,
    setTrack(track: MusicTrack | null) {
      if (track) ensure();
      bgm.setTrack(track);
      sfx.setAmbience(track !== null && track !== "lobby");
      if (track !== "coal-express") train.silence();
    },
    dispose() {
      disposed = true;
      unsubscribe();
      controller.abort();
      bgm.dispose();
      train.dispose();
      sfx.dispose();
      if (ctx) {
        void ctx.close().catch(() => {});
        ctx = null;
        musicGain = null;
        effectsGain = null;
      }
    },
  };
}

let shared: Mixer | null = null;
let releaseTimer: ReturnType<typeof setTimeout> | null = null;

function getShared(): Mixer | null {
  if (typeof window === "undefined") return null;
  if (releaseTimer !== null) {
    clearTimeout(releaseTimer);
    releaseTimer = null;
  }
  shared ??= createMixer();
  return shared;
}

/**
 * Claim the shared Lật Đật audio engine for a screen (lobby or match) with seamless
 * track handoff when transitioning from Preparation -> SoloGame.
 */
export function claimAudioSession(track: MusicTrack) {
  const engine = getShared();
  engine?.setTrack(track);
  return {
    sfx: engine?.sfx ?? null,
    train: engine?.train ?? null,
    unlock: () => engine?.unlock(),
    release() {
      if (releaseTimer !== null) clearTimeout(releaseTimer);
      // Brief grace period keeps the AudioContext alive across Preparation -> SoloGame mount.
      releaseTimer = setTimeout(() => {
        shared?.dispose();
        shared = null;
        releaseTimer = null;
      }, 250);
    },
  };
}

/** Play a lightweight UI sound (click / pop / shuffle) from any lobby or wardrobe button. */
export function playUi(kind: "click" | "pop" | "shuffle") {
  const engine = getShared();
  if (!engine) return;
  engine.unlock();
  if (kind === "click") engine.sfx.uiClick();
  else if (kind === "pop") engine.sfx.uiPop();
  else engine.sfx.uiShuffle();
}
