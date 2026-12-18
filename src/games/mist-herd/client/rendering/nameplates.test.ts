import { expect, it } from "vitest";
import { rules } from "../../logic/rules";
import { settings } from "../../logic/settings";

it("enforces teammate (ally) and opponent (enemy) nameplate visibility for day and night", () => {
  const config = settings(null);
  config.rows[3] = { hunters: 2, npc: 10 }; // 5 players -> 2 hunters + 3 deer
  const s = rules.create({
    matchId: "markers",
    players: [
      { id: "p1", seat: 0, name: "Hùng" },
      { id: "p2", seat: 1, name: "Hải" },
      { id: "p3", seat: 2, name: "Đạt" },
      { id: "p4", seat: 3, name: "Dũng" },
      { id: "p5", seat: 4, name: "Dương" },
    ],
    random: () => 0,
    settings: { soloDeer: false, config },
  });
  s.hide = 0;
  const hunterIds = s.actors.slice(0, s.hunters).map((a) => a.owner!);
  const deerIds = s.actors
    .slice(s.hunters)
    .filter((a) => a.owner)
    .map((a) => a.owner!);
  expect(hunterIds.length).toBeGreaterThanOrEqual(2);
  expect(deerIds.length).toBeGreaterThanOrEqual(2);

  // Daytime: Hunter sees ONLY teammate hunter(s) (ally), NEVER deer.
  const hunterDay = rules.getPlayerView(s, hunterIds[0]);
  expect(hunterDay.markers).toHaveLength(hunterIds.length - 1);
  expect(hunterDay.markers.every((m) => m.tone === "ally")).toBe(true);
  expect(hunterDay.markers.every((m) => m.actor < s.hunters)).toBe(true);

  // Daytime: Deer sees teammate deer (ally) AND hunters (enemy).
  const deerDay = rules.getPlayerView(s, deerIds[0]);
  expect(deerDay.markers.filter((m) => m.tone === "ally")).toHaveLength(
    deerIds.length - 1,
  );
  expect(deerDay.markers.filter((m) => m.tone === "enemy")).toHaveLength(
    hunterIds.length,
  );

  // Night (Demon transformation):
  s.night = true;

  // Demon deer no longer sees hunter names, only demon teammates (ally).
  const deerNight = rules.getPlayerView(s, deerIds[0]);
  expect(deerNight.markers.filter((m) => m.tone === "enemy")).toHaveLength(0);
  expect(deerNight.markers.filter((m) => m.tone === "ally")).toHaveLength(
    deerIds.length - 1,
  );

  // Hunter now sees demon deer (enemy) AND teammate hunter (ally).
  const hunterNight = rules.getPlayerView(s, hunterIds[0]);
  expect(hunterNight.markers.filter((m) => m.tone === "ally")).toHaveLength(
    hunterIds.length - 1,
  );
  expect(hunterNight.markers.filter((m) => m.tone === "enemy")).toHaveLength(
    deerIds.length,
  );
});
