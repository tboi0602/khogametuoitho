import { expect, it } from "vitest";
import { parseProtocolMessage, PROTOCOL_VERSION } from "@/core/protocol/messages";
import { setAppearance, type RoomState } from "@/core/room/room";
import { animeFace, animeHair, animeParts, animeTop, costumes, hatTheme, parseLook, shirtTheme } from "../../logic/look";
import { anime, cartoons, outfits, presetGroups } from "./wardrobe";
import { adventurePresets } from "./adventure-presets";
import { adventureCut, adventureTop, NO_PANTS, NO_SHIRT } from "../../logic/look";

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

it("supports each reference outfit and independently clearing either piece in saved looks", () => {
  expect(adventurePresets).toHaveLength(13);
  expect(new Set(outfits.map(p => p.name)).size).toBe(35);
  expect(presetGroups.map((g) => [g.title, g.items.map((p) => p.name)])).toEqual([
    ["One Piece", ["Luffy", "Zoro", "Nami", "Usopp", "Sanji", "Nico Robin"]],
    ["Naruto", ["Naruto", "Sasuke", "Sakura", "Minato", "Hashirama", "Tobirama", "Madara"]],
    ["Attack on Titan", ["Eren", "Mikasa", "Armin", "Levi", "Hange", "Jean"]],
    ["Hoạt hình", cartoons.map((p) => p.name)],
    ["Phối sẵn", presetGroups[4].items.map((p) => p.name)],
  ]);
  for (const {look} of adventurePresets) {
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
