import { describe, expect, it } from "vitest";
import { classifyHardware } from "./detect";
import { qualityTiers, qualityModes } from "./tiers";

describe("quality tier detection and presets", () => {
  it("maps software and low-end hardware to low", () => {
    expect(classifyHardware({ renderer: "Google SwiftShader" })).toBe("low");
    expect(classifyHardware({ renderer: "Intel HD Graphics 4000", memoryGb: 4 })).toBe("low");
    expect(classifyHardware({ mobile: true, cores: 8 })).toBe("low");
  });

  it("maps integrated modern GPUs to medium and discrete/Apple Silicon to high", () => {
    expect(classifyHardware({ renderer: "Intel(R) Iris(R) Xe Graphics", cores: 8, memoryGb: 8 })).toBe("medium");
    expect(classifyHardware({ renderer: "NVIDIA GeForce RTX 4060", cores: 12, memoryGb: 16 })).toBe("high");
    expect(classifyHardware({ renderer: "Apple M3 Pro", cores: 11, memoryGb: 16 })).toBe("high");
  });

  it("orders shadow resolution, light count, AO and texture sizes strictly from low to high", () => {
    expect(qualityModes).toEqual(["auto", "low", "medium", "high"]);
    expect(qualityTiers.low.textureSize).toBeLessThan(qualityTiers.medium.textureSize);
    expect(qualityTiers.medium.textureSize).toBeLessThan(qualityTiers.high.textureSize);
    expect(qualityTiers.low.shadowSize).toBeLessThan(qualityTiers.medium.shadowSize);
    expect(qualityTiers.medium.shadowSize).toBeLessThan(qualityTiers.high.shadowSize);
    expect(qualityTiers.low.maxLights).toBeLessThan(qualityTiers.medium.maxLights);
    expect(qualityTiers.medium.maxLights).toBeLessThan(qualityTiers.high.maxLights);
    expect(qualityTiers.low.aoScale).toBe(0);
    expect(qualityTiers.medium.aoScale).toBe(0);
    expect(qualityTiers.high.aoScale).toBe(0.5);
  });
});
