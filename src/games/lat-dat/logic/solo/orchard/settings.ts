export const gardenOptions = {
  duration: [60, 90, 120, 150, 180, 240, 300, 480, 600],
  goal: [3, 5, 8, 10, 15, 20, 30],
  keepers: [1, 2, 3],
  dogs: [0, 1, 2, 3, 4],
  jail: [0, 5, 8, 12, 20],
  width: [64, 80, 96],
};
export type GardenSettings = Record<keyof typeof gardenOptions, number>;

// A jail time of zero means only a rescue can release the prisoners.
export function gardenSettings(raw?: Partial<GardenSettings> | null): GardenSettings {
  const read = (key: keyof GardenSettings, fallback: number) =>
    gardenOptions[key].find((n) => n === raw?.[key]) ?? fallback;
  return {
    duration: read("duration", 150),
    goal: read("goal", 8),
    keepers: read("keepers", 1),
    dogs: read("dogs", 1),
    jail: read("jail", 0),
    width: read("width", 80),
  };
}
