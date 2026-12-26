export type AudioLevels = {
  /** Background music volume (0–100). */
  music: number;
  /** Sound effects & ambience volume (0–100). */
  effects: number;
};

export const AUDIO_KEY = "kgt:lat-dat:audio";
export const DEFAULT_LEVELS: AudioLevels = { music: 42, effects: 82 };

const clampLevel = (v: unknown, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : fallback;

export function readAudioLevels(): AudioLevels {
  try {
    const raw = JSON.parse(localStorage.getItem(AUDIO_KEY) ?? "null");
    if (raw && typeof raw === "object") {
      return {
        music: clampLevel((raw as Partial<AudioLevels>).music, DEFAULT_LEVELS.music),
        effects: clampLevel((raw as Partial<AudioLevels>).effects, DEFAULT_LEVELS.effects),
      };
    }
  } catch {
    /* Private browsing or SSR: fall back to defaults. */
  }
  return { ...DEFAULT_LEVELS };
}

type Listener = (levels: AudioLevels) => void;
const listeners = new Set<Listener>();
let lastAudible: AudioLevels = { ...DEFAULT_LEVELS };

export function saveAudioLevels(next: AudioLevels): AudioLevels {
  const clean: AudioLevels = {
    music: clampLevel(next.music, DEFAULT_LEVELS.music),
    effects: clampLevel(next.effects, DEFAULT_LEVELS.effects),
  };
  if (clean.music > 0 || clean.effects > 0) lastAudible = clean;
  try {
    localStorage.setItem(AUDIO_KEY, JSON.stringify(clean));
  } catch {
    /* Storage disabled: keep in memory for this session. */
  }
  for (const fn of listeners) fn(clean);
  return clean;
}

export function toggleMute(current: AudioLevels): AudioLevels {
  if (current.music > 0 || current.effects > 0) {
    lastAudible = current;
    return saveAudioLevels({ music: 0, effects: 0 });
  }
  return saveAudioLevels(lastAudible.music || lastAudible.effects ? lastAudible : DEFAULT_LEVELS);
}

export function subscribeAudioLevels(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
