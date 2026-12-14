import { it, expect, vi } from "vitest";
import { defaults, readLevels, saveLevels } from "./settings";
it("clamps saved volumes and recovers from storage failure", () => {
  const setItem = vi.fn();
  vi.stubGlobal("localStorage", {
    getItem: () => JSON.stringify({ music: 500, effects: -1, others: false }),
    setItem,
  });
  try {
    expect(readLevels()).toEqual({ music: 100, effects: 0, others: false });
    saveLevels(defaults);
    expect(setItem).toHaveBeenCalledWith(
      "mist-herd.audio",
      JSON.stringify(defaults),
    );
    vi.stubGlobal("localStorage", { getItem: () => "{broken" });
    expect(readLevels()).toEqual(defaults);
  } finally {
    vi.unstubAllGlobals();
  }
});
