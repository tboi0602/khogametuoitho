import { expect, it } from "vitest";
import { Checkpoints, statePacket, validState } from "./checkpoints";

const baseline = [1,54,1000,100,71,50,870,125,560,50];
const drift = [1,54,1000,100,71,50,800,105,599,50];

it("does not wait for reports or apply late samples on a healthy connection", () => {
  const c = new Checkpoints();
  c.observe(0,10,baseline,13);
  c.observe(1,10,baseline,14);
  c.observe(0,20,baseline,20);
  c.observe(1,20,drift,33);
  expect(c.before(40,100)).toEqual([]);
});

it.each([0,1])("repairs at a future tick using fresh values in either order (%i)", first => {
  const c = new Checkpoints();
  const states = [baseline, drift];
  c.observe(first,10,states[first],13);
  c.observe(1-first,10,states[1-first],15);
  expect(c.before(19,100)).toEqual([]);
  expect(c.before(20,135)).toBeNull();
  const changed = [1,53,950,110,75,50,830,130,570,50];
  c.observe(1,20,changed,20);
  c.observe(1,20,baseline,20);
  expect(c.before(20,160)).toBeNull();
  c.observe(0,20,baseline,20);
  const fresh = c.before(20,180)!;
  expect(fresh).toEqual([1,53,1000,100,71,50,830,130,570,50]);
  const bytes = Buffer.from(statePacket(20,fresh).slice(1) as number[]);
  expect(bytes.length).toBe(38);
  expect(bytes.readUInt16BE(1)).toBe(20);
  expect(bytes.readFloatBE(22)).toBe(830);
  expect(c.before(21,220)).toEqual([]);
});

it("bounds a missing checkpoint across frame wrap and rejects invalid state", () => {
  const c = new Checkpoints();
  expect(validState([...drift.slice(0,9),Infinity])).toBe(false);
  c.observe(0,65530,baseline,65531);
  c.observe(1,65530,drift,65533);
  expect(c.before(10,100)).toBeNull();
  expect(c.before(10,450)).toEqual([]);
});

it("does not pair orphaned reports from different counter cycles", () => {
  const c = new Checkpoints();
  c.observe(0,10,baseline,12);
  c.before(0,100);
  c.observe(1,10,drift,12);
  expect(c.before(20,200)).toEqual([]);
});
