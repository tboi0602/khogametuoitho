import { expect, it } from "vitest";
import { fit720, sendsAsIs } from "./probe";

it("fits landscape, portrait and small clips inside 720p", () => {
  expect(fit720(1920, 1080)).toEqual({ width: 1280, height: 720 });
  expect(fit720(1080, 1920)).toEqual({ width: 720, height: 1280 });
  expect(fit720(640, 360)).toEqual({ width: 640, height: 360 });
  expect(sendsAsIs(1920, 1080)).toBe(true);
  expect(sendsAsIs(1080, 1920)).toBe(true);
  expect(sendsAsIs(2560, 1440)).toBe(false);
  expect(sendsAsIs(3840, 2160)).toBe(false);
});
