export const qualityTiers = {
  low: {
    name: "Thấp",
    textureDir: "low",
    textureSize: 512,
    normalMaps: false,
    shadowSize: 512,
    glbShadows: false,
    maxLights: 2,
    aoScale: 0,
    aoSamples: 0,
    maxDpr: 1,
    minScale: 0.6,
    aniso: 2,
    envScale: 0.52,
  },
  medium: {
    name: "Trung bình",
    textureDir: "med",
    textureSize: 1024,
    normalMaps: true,
    shadowSize: 1024,
    glbShadows: false,
    maxLights: 3,
    aoScale: 0,
    aoSamples: 0,
    maxDpr: 1.1,
    minScale: 0.7,
    aniso: 4,
    envScale: 0.7,
  },
  high: {
    name: "Cao",
    textureDir: "high",
    textureSize: 2048,
    normalMaps: true,
    shadowSize: 1536,
    glbShadows: true,
    maxLights: 5,
    aoScale: 0.5,
    aoSamples: 4,
    maxDpr: 1.35,
    minScale: 0.8,
    aniso: 8,
    envScale: 0.85,
  },
} as const;

export type QualityTier = keyof typeof qualityTiers;
export type QualityMode = "auto" | QualityTier;
export const qualityModes: readonly QualityMode[] = [
  "auto",
  "low",
  "medium",
  "high",
];
export const qualityLabels: Record<QualityMode, string> = {
  auto: "Tự động",
  low: "Thấp",
  medium: "Trung bình",
  high: "Cao",
};

const storageKey = "tron-trong-tranh.quality";

export function qualityPreference(): QualityMode {
  try {
    const saved = localStorage.getItem(storageKey) as QualityMode | null;
    if (saved && qualityModes.includes(saved)) return saved;
  } catch {
    /* Storage may be unavailable. */
  }
  return "auto";
}

export function saveQualityMode(mode: QualityMode) {
  try {
    localStorage.setItem(storageKey, mode);
  } catch {
    /* Storage may be unavailable. */
  }
}
