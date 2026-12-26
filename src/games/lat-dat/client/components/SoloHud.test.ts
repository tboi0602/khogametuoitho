import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, expect, it, vi } from "vitest";
import { initPhysics } from "../../logic/physics";
import { soloRules } from "../../logic/solo/rules";
import { soloView, type SoloView } from "../../logic/solo/snapshot";
import { hudState, SoloHud } from "./SoloHud";

vi.mock("@phosphor-icons/react", () => ({
  Fire: () => null, Skull: () => null, Trophy: () => null, WifiSlash: () => null,
}));

beforeAll(() => initPhysics());

function render(view: SoloView) {
  const hud = { ...hudState(view, "me"), avatars: new Map<string, string>() };
  return renderToStaticMarkup(createElement(SoloHud, { hud, self: "me" }));
}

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
    expect(html).not.toMatch(/ HP|<meter/);
    const lump = view.weapons.find(w => w.kind === "coal")!;
    lump.owner = "me";
    view.fighters[0].left = lump.id;
    expect(render(view)).toContain("Đến toa đầu mới ghi điểm");
    view.fighters[0].onEngine = true;
    expect(render(view)).toContain("Nạp vào lò +1");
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
