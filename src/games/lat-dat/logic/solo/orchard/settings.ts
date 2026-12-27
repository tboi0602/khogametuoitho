export const gardenOptions = {
  duration: [60, 90, 120, 150, 180, 240, 300, 480, 600],
  goal: [3, 5, 8, 10, 15, 20, 30],
  keepers: [1, 2, 3],
  dogs: [0, 1, 2, 3, 4],
  jail: [0, 5, 8, 12, 20],
  width: [64, 80, 96],
};
export const gardenRanges = {
  duration: [30, 1800],
  goal: [1, 500],
  keepers: [1, 9],
  dogs: [0, 8],
  jail: [0, 120],
  width: [64, 96],
} as const;
export type GardenSettings = Record<keyof typeof gardenOptions, number>;

// A jail time of zero means only a rescue can release the prisoners.
export function gardenSettings(raw?: Partial<GardenSettings> | null): GardenSettings {
  const read = (key: keyof GardenSettings, fallback: number) => {
    const n = raw?.[key];
    const [min, max] = gardenRanges[key];
    return typeof n === "number" && Number.isInteger(n) && n >= min && n <= max ? n : fallback;
  };
  return {
    duration: read("duration", 150),
    goal: read("goal", 8),
    keepers: read("keepers", 1),
    dogs: read("dogs", 1),
    jail: read("jail", 0),
    width: read("width", 80),
  };
}
