import { expect, it } from "vitest";
import { QUEUE_LIMIT } from "@/core/network/transport";
import { rules } from "../../logic/rules";
import { lobbySeconds, portalSeconds } from "../../logic/lobby";
import { validSkin, blank } from "../../logic/paint/skin";
import { pieceSize } from "../../logic/paint/transfer";
import { brush } from "./brush";
import { paintReceiver, paintSender } from "./paint-channel";

function session() {
  const players = Array.from({ length: 10 }, (_, seat) => ({
    id: "p" + seat,
    name: "Bạn " + seat,
    seat,
  }));
  return rules.create({
    matchId: "paint",
    players,
    settings: { round: 0, hide: 90, seek: 120 },
    random: () => 0,
  });
}
function longDrawing() {
  const b = brush();
  b.remember();
  for (let i = 0; i < 8000; i++)
    b.dab({ x: (i % 2) * 0.02, y: 0.55, z: 0 }, 0xfdec01, 15);
  return b;
}
it("draws past the previous limit and undoes 50 strokes across fill and clear", () => {
  const ink = longDrawing();
  const original = ink.skin;
  expect(original.length).toBeGreaterThan(47000);
  expect(validSkin(original)).toBe(true);
  expect(original.split(".")).toHaveLength(2);
  for (let i = 0; i < 48; i++) {
    ink.remember();
    ink.dab({ x: 0, y: 0.5, z: 0 }, i, 3);
  }
  ink.fill(0x222222);
  ink.clear();
  for (let i = 0; i < 51; i++) ink.undo();
  expect(ink.skin).toBe(original);
});

it.each(["lobby", "hide", "seek"])(
  "sends only changed ink in %s, recovers lost packets and preserves other players",
  (phase) => {
    const s = session(),
      ink = longDrawing(),
      sender = paintSender(),
      receiver = paintReceiver();
    if (phase !== "lobby") {
      rules.step(s, lobbySeconds, 0);
      rules.step(s, portalSeconds, 0);
    }
    if (phase === "seek") {
      rules.step(s, 90, 0);
      rules.step(s, 13, 0);
    }
    expect(s.phase).toBe(phase);
    const owner = (phase === "lobby" ? s.lobby : s.dolls).find(
      (p) => p.id === "p1",
    )!;
    const viewer = phase === "hide" ? "p2" : "p0";
    let time = 0;
    function upload() {
      let bytes = 0;
      for (let i = 0; i < 60 && owner.seq !== ink.seq; i++) {
        const progress = rules.getPlayerView(s, "p1").upload;
        const a = sender.send(ink.skin, ink.seq, owner.seq, progress)!;
        expect(a.skin.length).toBeLessThanOrEqual(pieceSize);
        expect(rules.parseAction(a)).toEqual(a);
        expect(sender.send(ink.skin, ink.seq, owner.seq, progress)).toEqual(a);
        expect(rules.apply(s, "p1", a, (time += 150))).toBe(true);
        bytes += a.skin.length;
      }
      expect(owner.skin).toBe(ink.skin);
      return bytes;
    }
    function download() {
      let bytes = 0;
      for (let i = 0; i < 70; i++) {
        const v = rules.getPlayerView(s, viewer);
        expect(
          new TextEncoder().encode(
            JSON.stringify({
              type: "GAME_STATE",
              payload: { view: v, seq: i },
            }),
          ).length,
        ).toBeLessThan(QUEUE_LIMIT);
        const u = v.preview ?? v.update;
        if (!u) break;
        const ack = receiver.receive(u);
        if (i === 1) continue;
        expect(rules.apply(s, viewer, ack, time)).toBe(true);
        if (u.id === owner.id) bytes += u.skin.length;
      }
      expect(receiver.skins.get(owner.id)).toBe(ink.skin);
      return bytes;
    }
    upload();
    download();
    if (phase === "hide")
      expect(rules.getPlayerView(s, "p0").preview).toBeUndefined();
    ink.dab({ x: 0.03, y: 0.55, z: 0 }, 0xfdec01, 15);
    expect(upload()).toBe(6);
    expect(download()).toBe(6);
    ink.remember();
    ink.dab({ x: 0, y: 0.2, z: 0.1 }, 0xff55cc, 10);
    upload();
    download();
    ink.undo();
    expect(upload()).toBe(0);
    expect(download()).toBe(0);
    ink.clear();
    upload();
    download();
    expect(receiver.skins.get(owner.id)).toBe(blank);
    ink.undo();
    upload();
    download();
  },
);

it("rejects invalid or out-of-order uploads before committing paint", () => {
  const s = session(),
    ink = longDrawing(),
    sender = paintSender();
  const first = sender.send(ink.skin, ink.seq, 0)!;
  expect(
    rules.parseAction({ ...first, skin: "x".repeat(pieceSize + 1) }),
  ).toBeNull();
  expect(rules.apply(s, "p1", { ...first, offset: 500 }, 100)).toBe(false);
  expect(rules.apply(s, "p1", first, 200)).toBe(true);
  expect(rules.apply(s, "p1", first, 300)).toBe(false);
  expect(s.lobby[1].skin).toBe(blank);
});

it("serves simultaneous painters fairly and rebuilds a lost client copy", () => {
  const s = session();
  const ink = longDrawing();
  for (const p of s.lobby) s.paint.commit(p, ink.skin, 1);
  const receiver = paintReceiver();
  for (let i = 0; i < 10; i++) {
    const v = rules.getPlayerView(s, "p0");
    const part = v.preview!;
    expect(part.id).toBe("p" + i);
    expect(JSON.stringify(v).length).toBeLessThan(QUEUE_LIMIT);
    expect(rules.apply(s, "p0", receiver.receive(part), i)).toBe(true);
  }
  for (let i = 0; i < 150; i++) {
    const v = rules.getPlayerView(s, "p0");
    if (!v.preview) break;
    rules.apply(s, "p0", receiver.receive(v.preview), 100 + i);
  }
  expect(receiver.skins.size).toBe(10);
  expect(rules.getPlayerView(s, "p0").preview).toBeUndefined();
  receiver.reset();
  const request = receiver.recover(rules.getPlayerView(s, "p0").lobby)!;
  expect(rules.apply(s, "p0", request, 400)).toBe(true);
  expect(rules.getPlayerView(s, "p0").preview?.offset).toBe(0);
});
