import { describe, expect, it } from "vitest";
import { CUTS, defaultLook, HATS, parseLook } from "./look";

describe("parseLook", () => {
  it("accepts a full look", () => {
    const look = { skin: 1, hair: 2, shirt: 3, pants: 1, style: 2, face: 3, hat: 2, outfit: 1, nose: 2, cut: 3, glasses: 4 };
    expect(parseLook(look)).toEqual(look);
  });

  it("fills accessories missing from a look saved by an older version", () => {
    expect(parseLook({ skin: 1, hair: 2, shirt: 3, pants: 1, style: 2 }))
      .toEqual({ skin: 1, hair: 2, shirt: 3, pants: 1, style: 2, face: 0, hat: 0, outfit: 0, nose: 0, cut: 0, glasses: 0 });
  });

  it("rejects out-of-range or missing required values", () => {
    expect(parseLook({ ...defaultLook(), cut: CUTS.length })).toBeNull();
    expect(parseLook({ ...defaultLook(), hat: HATS.length })).toBeNull();
    expect(parseLook({ ...defaultLook(), face: 1.5 })).toBeNull();
    expect(parseLook({ hair: 0, shirt: 0, pants: 0, style: 0 })).toBeNull();
    expect(parseLook({ ...defaultLook(), glasses: 999 })).toBeNull();
    expect(parseLook(null)).toBeNull();
  });

  it("keeps key order stable so looks compare equal as JSON", () => {
    expect(JSON.stringify(parseLook(defaultLook(2)))).toBe(JSON.stringify(defaultLook(2)));
  });
});
