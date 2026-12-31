import { expect, it } from "vitest";
import { parseProtocolMessage, PROTOCOL_VERSION } from "@/core/protocol/messages";
import { setAppearance, type RoomState } from "@/core/room/room";
import {
  adventureCut,
  adventureTop,
  animeFace,
  animeHair,
  animeParts,
  animeTop,
  costumes,
  extraHat,
  festivalCut,
  festivalHat,
  festivalTop,
  hatTheme,
  NO_PANTS,
  NO_SHIRT,
  parseLook,
  shirtTheme,
} from "../../logic/look";
import { festivalCuts, festivalHats, festivalTops } from "../../logic/festival-pieces";
import { anime, cartoons, cuteCollection, outfits, presetGroups } from "./wardrobe";
import { festivalGroups } from "./festival-presets";
import { adventurePresets } from "./adventure-presets";

const room: RoomState = {
  gameId: "lat-dat", code: "1234", sessionId: "test", inLounge: true, phase: "waiting",
  minPlayers: 2, maxPlayers: 10,
  members: ["host", "guest"].map((id, seat) => ({ id, name: id, host: seat === 0, seat, connected: true })),
};

it("keeps the cartoon sets complete and accepts mixing their pieces independently", () => {
  expect(cartoons.map(({ look }) => hatTheme(look.hat))).toEqual(costumes.map(c => c.id));
  for (const [i, { look }] of cartoons.entries()) {
    expect(shirtTheme(look.outfit)).toBe(hatTheme(look.hat));
    const mixed = { ...look, hat: cartoons[(i + 1) % cartoons.length].look.hat, cut: cartoons[(i + 2) % cartoons.length].look.cut };
    expect(parseLook(mixed)).toEqual(mixed);
  }
});

it("preserves the six anime outfits and keeps their parts interchangeable", () => {
  expect(anime.map(p => p.name)).toEqual(["Luffy", "Zoro", "Sanji", "Naruto", "Sasuke", "Sakura"]);
  for (const [i, { look }] of anime.entries()) {
    expect(animeHair(look.style)).toBe(animeParts[i].id);
    expect(animeFace(look.face)).toBe(animeParts[i].id);
    expect(animeTop(look.outfit)).toBe(animeParts[i].id);
    const mixed = { ...look, hat: cartoons[i].look.hat, cut: cartoons[i].look.cut };
    expect(parseLook(JSON.parse(JSON.stringify(mixed)))).toEqual(mixed);
  }
});

it("preserves all three festival collections without changing existing saved item IDs", () => {
  const presets = festivalGroups.flatMap(group => group.items);
  expect(presetGroups.slice(1, 4)).toEqual(festivalGroups);
  expect(festivalGroups.map(group => group.items.length)).toEqual([8, 8, 8]);
  expect(extraHat(20)).toBe("Lưỡi trai");
  expect(extraHat(29)).toBe("Khăn kính xạ thủ");
  expect(adventureCut(15)).toBe("fringe");
  expect(adventureTop(30)).toBe("winter");
  expect(presets.map(p => festivalTop(p.look.outfit))).toEqual(festivalTops.map(([id]) => id));
  expect(new Set(presets.map(p => festivalHat(p.look.hat)).filter(Boolean))).toEqual(new Set(festivalHats.map(([id]) => id)));
  expect(new Set(presets.map(p => festivalCut(p.look.cut)).filter(Boolean))).toEqual(new Set(festivalCuts.map(([id]) => id)));
  for (const [i, { look }] of presets.entries()) {
    const mixed = { ...look, hat: presets[(i + 7) % presets.length].look.hat, cut: presets[(i + 3) % presets.length].look.cut };
    expect(parseLook(JSON.parse(JSON.stringify(mixed)))).toEqual(mixed);
  }
});

it("supports each reference outfit and independently clearing either piece in saved looks", () => {
  expect(adventurePresets).toHaveLength(13);
  expect(new Set(outfits.map(p => p.name)).size).toBe(67);
  const original = presetGroups.slice(1 + festivalGroups.length);
  expect(presetGroups[0]).toEqual({ title: "Dễ thương (Nam & Nữ)", items: cuteCollection });
  expect(original.map((g) => [g.title, g.items.map((p) => p.name)])).toEqual([
    ["One Piece", ["Luffy", "Zoro", "Nami", "Usopp", "Sanji", "Nico Robin"]],
    ["Naruto", ["Naruto", "Sasuke", "Sakura", "Minato", "Hashirama", "Tobirama", "Madara"]],
    ["Attack on Titan", ["Eren", "Mikasa", "Armin", "Levi", "Hange", "Jean"]],
    ["Hoạt hình", cartoons.map((p) => p.name)],
    ["Phối sẵn", original[4].items.map((p) => p.name)],
  ]);
  for (const { look } of adventurePresets) {
    expect(adventureTop(look.outfit)).toBeDefined();
    expect(adventureCut(look.cut)).toBeDefined();
    for (const outfit of [look.outfit, NO_SHIRT]) for (const cut of [look.cut, NO_PANTS]) {
      const mixed = { ...look, outfit, cut };
      expect(parseLook(JSON.parse(JSON.stringify(mixed)))).toEqual(mixed);
    }
  }
});

it("shares only validated cosmetics for the sending seat and preserves readiness", () => {
  for (const { look } of outfits) {
    const msg = parseProtocolMessage({
      type: "SET_APPEARANCE", protocol: PROTOCOL_VERSION, sessionId: room.sessionId,
      payload: { appearance: { ...look, id: "host" } },
    });
    if (msg?.type !== "SET_APPEARANCE") throw new Error("Missing appearance message");
    const next = setAppearance(room, "guest", msg.payload.appearance, parseLook);
    expect(next.members[0]).toBe(room.members[0]);
    expect(next.members[1]).toEqual({ ...room.members[1], appearance: look });
    expect(setAppearance(next, "guest", look, parseLook)).toBe(next);
  }
});

it("ignores invalid looks, absent seats and changes after the lobby closes", () => {
  const look = outfits[0].look;
  expect(setAppearance(room, "guest", { ...look, hat: -1 }, parseLook)).toBe(room);
  expect(setAppearance(room, "missing", look, parseLook)).toBe(room);
  const playing = { ...room, phase: "playing" as const };
  expect(setAppearance(playing, "guest", look, parseLook)).toBe(playing);
});
