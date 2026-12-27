import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, expect, it, vi } from "vitest";
import { initPhysics } from "../../logic/physics";
import { v3 } from "../../logic/math";
import { placeRagdoll } from "../../logic/ragdoll/body";
import { COOP } from "../../logic/solo/maps/orchard";
import { soloRules } from "../../logic/solo/rules";
import { gardenSettings } from "../../logic/solo/orchard/settings";
import { soloView, type SoloView } from "../../logic/solo/snapshot";
import { hudState, SoloHud } from "./SoloHud";

vi.mock("@phosphor-icons/react", () => ({
  Fire: () => null, Key: () => null, Palette: () => null, Skull: () => null, Trophy: () => null, WifiSlash: () => null,
}));

beforeAll(() => initPhysics());

function render(view: SoloView) {
  const hud = { ...hudState(view, "me"), avatars: new Map<string, string>() };
  return renderToStaticMarkup(createElement(SoloHud, { hud, self: "me" }));
}

it.each([0, 8])("groups teammates and puts bars on the jailed portrait until release (jail=%i)", (jail) => {
  const state = soloRules.create({
    matchId: "orchard-hud",
    settings: {
      mode: "solo", target: 3, maxHp: 100, map: "mango-orchard",
      orchard: gardenSettings({ keepers: 2, jail }),
    },
    random: () => 0,
    players: ["me", "Bảy", "Mận", "Cam", "Ổi"].map((id, seat) => ({ id, name: id, seat })),
  });
  try {
    const view = soloView(state, "me");
    view.phase = "fight";
    view.seconds = 12;
    view.orchard!.score = 4;
    view.fighters[2].out = { cause: "caught", by: "me", at: 11 };
    view.fighters[3].out = { cause: "fall", by: "", at: 11 };
    view.orchard!.delivery = { id: "Ổi", points: 3, time: 12 };
    const html = render(view);
    const [board, goal] = html.split("</aside>");
    const [thieves, neighbors] = board.split("</section>");
    expect(thieves).toContain('aria-label="Trộm"');
    expect(board).not.toContain("Điểm chung");
    expect(goal).toContain('aria-label="Điểm chung 4 trên 8"');
    expect(html).not.toMatch(/chuồng gà|rơi xuống mương|mang về|soi bụi|<kbd/);
    expect(thieves.match(/<li /g)).toHaveLength(3);
    expect(neighbors).toContain('aria-label="Hàng xóm"');
    expect(neighbors.match(/<li /g)).toHaveLength(2);
    expect(neighbors).toContain('title="me"');
    expect(neighbors).toContain('title="Bảy"');
    expect(board.match(/đang bị nhốt/g)).toHaveLength(1);
    expect(thieves).toContain('aria-label="Mận đang bị nhốt"');
    expect(thieves).toContain('aria-label="Hồi sinh sau 2 giây"');
    expect(thieves.includes('aria-label="Ra sau 7 giây"')).toBe(jail === 8);
    view.fighters[2].out = null;
    expect(render(view)).not.toContain("đang bị nhốt");
  } finally {
    state.game.world.free();
  }
});

it("shows only the E key within rescue range and hides it immediately after release", () => {
  const state = soloRules.create({
    matchId: "rescue-key",
    settings: { mode: "solo", target: 3, maxHp: 100, map: "mango-orchard", orchard: gardenSettings({ keepers: 1 }) },
    random: () => 0,
    players: ["guard", "me", "friend"].map((id, seat) => ({ id, name: id, seat })),
  });
  const r = state.game;
  try {
    r.phase = "fight";
    const [guard, me, friend] = r.fighters;
    r.seconds = 2;
    const html = () => render(soloView(state, "me"));
    friend.out = { cause: "caught", by: "guard", at: 0 };
    placeRagdoll(me.doll, v3(COOP.x, 0, COOP.z + 3.4), Math.PI);
    expect(html()).not.toMatch(/<kbd|cứu bạn|bám rào|Chạm xoài/i);
    placeRagdoll(me.doll, v3(COOP.x, 0, COOP.z + 2), Math.PI);
    placeRagdoll(guard.doll, v3(COOP.x, 0, COOP.z + 2), Math.PI);
    expect(hudState(soloView(state, "guard"), "guard").garden?.canRescue).toBe(false);
    friend.person.away = true;
    expect(html()).not.toContain("<kbd");
    friend.person.away = false;
    me.health.stunnedUntil = r.seconds + 1;
    expect(html()).not.toContain("<kbd");
    me.health.stunnedUntil = 0;
    expect(html()).toMatch(/<kbd[^>]*>E<\/kbd>/);
    soloRules.apply(state, "me", { type: "escape", round: state.round }, 0);
    expect(friend.out).toBeNull();
    expect(html()).not.toMatch(/<kbd|đang bị nhốt/);
  } finally {
    r.world.free();
  }
});

it("puts current and maximum health at the bottom for the local survivor only", () => {
  const state = soloRules.create({
    matchId: "player-health",
    settings: { mode: "solo", target: 3, maxHp: 500, map: "sky-ruins" },
    random: () => 0,
    players: ["opponent", "me"].map((id, seat) => ({ id, name: id, seat })),
  });
  try {
    const view = soloView(state, "me");
    view.phase = "fight";
    view.fighters[1].hp = 145;
    const html = render(view);
    const afterBoard = html.split("</aside>")[1];
    expect(afterBoard).toContain('role="meter" aria-label="Máu của bạn"');
    expect(afterBoard).toContain('aria-valuenow="145" aria-valuemax="500" data-low="true"');
    expect(afterBoard).toContain("145 / 500");
    view.fighters[0].escapePresses = 8;
    expect(render(view)).not.toContain('role="progressbar"');
    view.fighters[1].escapePresses = 0;
    expect(render(view)).toMatch(/<kbd[^>]*>E<\/kbd>/);
    view.fighters[1].escapePresses = 12;
    expect(render(view)).toContain('aria-valuemax="20" aria-valuenow="12"');
    view.fighters[1].escapePresses = undefined;
    view.fighters[1].out = { cause: "fall", by: "" };
    expect(render(view)).not.toContain('aria-label="Máu của bạn"');
  } finally {
    state.game.world.free();
  }
});

it("counts down each revival separately on the train, with no health meters", () => {
  const s = soloRules.create({
    matchId: "train-hud",
    settings: { mode: "solo", target: 3, maxHp: 200, map: "coal-express" },
    random: () => 0.4,
    players: ["me","a","b"].map((id, seat) => ({ id, name: id, seat })),
  });
  try {
    const view = soloView(s);
    view.phase = "fight";
    view.seconds = 72 - 1e-9;
    view.fighters[1].out = { cause: "fall", by: "", at: 69 };
    view.fighters[2].out = { cause: "furnace", by: "me", at: 64 };
    const html = render(view);
    expect(html).toContain('role="timer" aria-label="Còn 1:48"');
    expect(html).toContain('aria-label="Hồi sinh sau 7 giây"');
    expect(html).toContain('aria-label="Hồi sinh sau 2 giây"');
    expect(html).not.toMatch(/ HP|<meter|Máu của bạn/);
    const lump = view.weapons.find(w => w.kind === "coal")!;
    lump.owner = "me";
    view.fighters[0].left = lump.id;
    expect(render(view)).toContain("Đến toa đầu mới ghi điểm");
    view.fighters[0].onEngine = true;
    expect(render(view)).toContain("Nạp vào lò +1");
    view.fighters[0].out = { cause: "fall", by: "", at: 71 };
    view.fighters[1].out = null;
    expect(render(view)).toContain("Camera tự do");
    expect(render(view)).not.toContain("Đang xem");
    view.fighters[0].out = null;
    view.phase = "done";
    expect(render(view)).not.toMatch(/role="timer"|Hồi sinh sau/);
    view.phase = "fight";
    view.map = "sky-archipelago";
    view.maxHp = 200;
    expect(render(view)).toContain("<meter");
    expect(render(view)).not.toMatch(/role="timer"|Hồi sinh sau/);
  } finally {
    s.game.world.free();
  }
});
