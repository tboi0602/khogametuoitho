export const JOURNEY = 180;
export const REVIVE = 10;
export const trainOptions = { duration: [60, 120, JOURNEY, 300, 600], revive: [3, 5, REVIVE, 15, 20] };
export const trainRanges = { duration: [30, 1800], revive: [1, 120] } as const;
export type TrainSettings = Record<keyof typeof trainOptions, number>;
export function trainSettings(raw?: Partial<TrainSettings>): TrainSettings {
  const read = (key: keyof TrainSettings, fallback: number) => {
    const n = raw?.[key];
    const [min, max] = trainRanges[key];
    return typeof n === "number" && Number.isInteger(n) && n >= min && n <= max ? n : fallback;
  };
  return { duration: read("duration", JOURNEY), revive: read("revive", REVIVE) };
}
