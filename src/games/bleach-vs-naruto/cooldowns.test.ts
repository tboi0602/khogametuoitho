import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";

class ElementStub {
  children: ElementStub[] = [];
  parentElement?: ElementStub;
  textContent = "";
  setAttribute() {}
  append(child: ElementStub) {
    this.children.push(child);
    child.parentElement = this;
  }
  remove() {
    const owner = this.parentElement!;
    owner.children = owner.children.filter(child => child !== this);
  }
  replaceChildren() { this.children = []; }
}

function setup(local = false) {
  const body = new ElementStub();
  const source = readFileSync("public/games/bleach-vs-naruto/player/cooldowns.js", "utf8");
  const hud = runInNewContext(source + "\ncreateCooldownHud(doc, local)", { local,
    doc: { body, createElement: () => new ElementStub() },
  }) as { update(line: string): void; clear(): void };
  const panel = (index: number) => body.children[0].children[index].children;
  return { hud, panel };
}

it("keeps assist and timed moves separate for each player and clears on readiness", () => {
  const { hud, panel } = setup();
  hud.update('fzqi 1 0 30 {"skill1":45,"skill2":0}');
  hud.update('fzqi 2 94 30 {}');
  expect(panel(0).map(n => n.children[0].textContent)).toEqual(["16.7s", "1.5s"]);
  expect(panel(1)[0].children[0].textContent).toBe("1.0s");
  hud.update('fzqi 1 100 30 {"skill1":1}');
  expect(panel(0)).toHaveLength(1);
  expect(panel(0)[0].textContent).toBe("↓ + J");
  expect(panel(0)[0].children[0].textContent).toBe("0.1s");
  hud.update("fzqi 1 100 30 {}");
  expect(panel(0)).toHaveLength(0);
  expect(panel(1)).toHaveLength(1);
  hud.clear();
  expect(panel(1)).toHaveLength(0);
  hud.update("fzqi 2 94 30 {}");
  expect(panel(1)).toHaveLength(1);
});

it("ignores invalid samples and does not advance during a pause", () => {
  const { hud, panel } = setup();
  for (const line of ["fzqi 3 0 30 {}", "fzqi 1 0 0 {}", "fzqi 1 0 30 {x}", "fzqi 1 100 30 {}"]) hud.update(line);
  expect(panel(0)).toHaveLength(0);
  const sample = 'fzqi 1 100 30 {"bisha":60}';
  hud.update(sample);
  const badge = panel(0)[0];
  hud.update(sample);
  expect(panel(0)[0]).toBe(badge);
  expect(badge.children[0].textContent).toBe("2.0s");
});

it("uses a move's own frame counter and releases its badge at the unlock frame", () => {
  const { hud, panel } = setup(true);
  hud.update("CDOK 2 sasuke_fla::招2冷却_32 50 201");
  hud.update("fzqi 2 100 30 {}");
  expect(panel(0)).toHaveLength(0);
  expect(panel(1)[0].textContent).toBe("↓ + Num4");
  expect(panel(1)[0].children[0].textContent).toBe("5.0s");
  hud.update("CDOK 2 sasuke_fla::招2冷却_32 200 201");
  hud.update("fzqi 2 100 30 {}");
  expect(panel(1)).toHaveLength(0);
});

it("does not show unknown effects and clears interrupted move timers", () => {
  const { hud, panel } = setup();
  hud.update("CDOK 1 irrelevant 1 300");
  hud.update("fzqi 1 100 30 {}");
  expect(panel(0)).toHaveLength(0);
  hud.update("CDOK 1 sasuke_fla::元件142_28 30 91");
  hud.update("fzqi 1 100 30 {}");
  expect(panel(0)[0].textContent).toBe("↑ + J");
  expect(panel(0)[0].children[0].textContent).toBe("2.0s");
  for (let i = 0; i < 3; i++) hud.update("fzqi 1 100 30 {}");
  expect(panel(0)).toHaveLength(0);
});
