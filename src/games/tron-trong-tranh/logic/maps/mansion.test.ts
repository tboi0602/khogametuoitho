import { expect, it } from "vitest";
import { movePlayer, spawnMotion } from "../movement";
import { fits } from "../doll";
import { rules } from "../rules";
import { lobbySeconds, portalSeconds } from "../lobby";
import { areaHint } from "./locations";
import {
  stairX,
  stairZ,
  balconyY,
  laundryStairX,
  laundryStairZ,
  parlorLoftY,
  parlorStairX,
  parlorStairZ,
} from "./mansion";

it("walks up and down the Banquet Hall grand staircase as both hider and seeker", () => {
  for (const hiding of [false, true]) {
    const p = {
      ...spawnMotion(),
      x: stairX,
      z: stairZ + 0.6,
      yaw: 0,
      ...(hiding ? { pose: 0, turn: 0 } : {}),
    };
    function walk(dz: number) {
      for (let i = 0; i < 160; i++)
        movePlayer(
          p,
          { dx: 0, dz, ttl: 1, jump: false, run: false, crouch: false },
          [],
          [],
          1 / 60,
        );
    }
    walk(-1);
    expect(p.z).toBeLessThan(-14.2);
    expect(p.y).toBeCloseTo(balconyY, 2);
    expect(areaHint("mansion", p.x, p.z, p.y)).toBe("Ban công tiệc");
    walk(1);
    expect(p.z).toBeGreaterThan(stairZ);
    expect(p.y).toBeCloseTo(0, 2);
  }
});

it("walks up the corridor staircase into the Upper Red Laundry and back", () => {
  for (const hiding of [false, true]) {
    const p = {
      ...spawnMotion(),
      x: laundryStairX + 0.6,
      z: laundryStairZ,
      yaw: 0,
      ...(hiding ? { pose: 0, turn: 0 } : {}),
    };
    const walkX = (dx: number, frames = 160) => {
      for (let i = 0; i < frames; i++)
        movePlayer(
          p,
          { dx, dz: 0, ttl: 1, jump: false, run: false, crouch: false },
          [],
          [],
          1 / 60,
        );
    };
    walkX(-1);
    expect(p.x).toBeLessThan(-14.8);
    expect(p.y).toBeCloseTo(balconyY, 2);
    expect(areaHint("mansion", p.x, p.z, p.y)).toBe("Phòng giặt");
    walkX(1);
    expect(p.x).toBeGreaterThan(laundryStairX);
    expect(p.y).toBeCloseTo(0, 2);
  }
});

it("walks up the Blue Parlor staircase to the loft and back", () => {
  for (const hiding of [false, true]) {
    const p = {
      ...spawnMotion(),
      x: parlorStairX,
      z: parlorStairZ + 0.6,
      yaw: 0,
      ...(hiding ? { pose: 0, turn: 0 } : {}),
    };
    const walkZ = (dz: number) => {
      for (let i = 0; i < 140; i++)
        movePlayer(
          p,
          { dx: 0, dz, ttl: 1, jump: false, run: false, crouch: false },
          [],
          [],
          1 / 60,
        );
    };
    walkZ(-1);
    expect(p.z).toBeLessThan(-12.7);
    expect(p.y).toBeCloseTo(parlorLoftY, 2);
    expect(areaHint("mansion", p.x, p.z, p.y)).toBe("Gác phòng khách");
    walkZ(1);
    expect(p.z).toBeGreaterThan(parlorStairZ);
    expect(p.y).toBeCloseTo(0, 2);
  }
});

it("provides rich cover spots (>= 80) across the 8 Mansion rooms", () => {
  let valid = 0;
  for (let x = -15; x <= 15; x += 2) {
    for (let z = -15; z <= 13; z += 2) {
      if (fits({ mapId: "mansion", x, y: 0, z, pose: 15, turn: 0 }, [])) {
        valid++;
      }
    }
  }
  expect(valid).toBeGreaterThanOrEqual(80);
});

it("lets a hider walk straight from Banquet Hall red carpet through the Grand Portal into Green Corridor during hide phase", () => {
  const s = rules.create({
    matchId: "portal-walk",
    players: [{ seat: 0, id: "p1", name: "Tester" }],
    random: () => 0.5,
    settings: { round: 0, hide: 90, seek: 120, map: "mansion" },
  });
  for (const t of [lobbySeconds, portalSeconds]) rules.step(s, t, 0);
  expect(s.phase).toBe("hide");
  const hider = s.dolls[0];
  hider.x = 0;
  hider.z = -3.4;
  for (let i = 0; i < 180; i++) {
    rules.apply(
      s,
      "p1",
      {
        type: "move",
        dx: 0,
        dz: 1,
        run: false,
        jump: false,
        crouch: false,
        prone: false,
        yaw: 0,
        pitch: 0,
        third: true,
      },
      i * 16,
    );
    rules.step(s, 1 / 60, i * 16);
  }
  expect(hider.z).toBeGreaterThan(1.0);
  expect(areaHint("mansion", hider.x, hider.z, hider.y)).toBe("Hành lang xanh");
});
