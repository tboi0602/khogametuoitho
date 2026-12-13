import { expect, it } from "vitest";
import { nearestWater } from "./ambience";
import { surface } from "./surface";
import { lodge } from "../../../logic/forest";
import { stream } from "../../../logic/water";
it("distinguishes bridges, shallows, cabin and trails", () => {
  expect(nearestWater({ x: 0, z: -6 }, "snow")).toBeNull();
  expect(surface(lodge, "snow")).toBe("floor");
  expect(surface({ x: 0, z: stream(0) }, "oak")).toBe("bridge");
  expect(surface({ x: 7, z: stream(7) }, "oak")).toBe("water");
  expect(surface({ x: 7, z: stream(7) }, "snow")).toBe("snow");
  expect(surface({ x: 0, z: 0 }, "oak")).toBe("soil");
  expect(surface({ x: 10, z: 0 }, "oak")).toBe("grass");
  expect(surface({ x: 10, z: 0 }, "snow")).toBe("snow");
});
