import { lobbySeconds, portalSeconds } from "./lobby";
import { it, expect } from "vitest";
import { createGameRuntime } from "@/core/game/runtime";
import { QUEUE_LIMIT, type Transport } from "@/core/network/transport";
import { rules, type View } from "./rules";
import { uniform } from "./paint/skin";

it.each([2, 4, 6])(
  "synchronizes skins via %i runtimes after a dropped frame",
  (count) => {
    const players = Array.from({ length: count }, (_, seat) => ({
      name: "Bạn " + seat,
      id: String(seat),
      seat,
    }));
    const listeners = new Map<string, (packet: unknown) => void>();
    const views = new Map<string, View>();
    const copies = players.map(() => new Map<string, string>());
    let drop = true;
    function channel(id: string): Transport {
      return {
        status: "connected",
        close() {},
        subscribeStatus() {
          return () => {};
        },
        subscribe(fn) {
          listeners.set(id, fn);
          return () => listeners.delete(id);
        },
        send(packet) {
          listeners.get("0")?.({ ...(packet as object), senderId: id });
        },
        sendTo(player, packet) {
          const json = JSON.stringify(packet);
          expect(new TextEncoder().encode(json).length).toBeLessThan(
            QUEUE_LIMIT,
          );
          if (drop && player === "1" && json.includes('"update"')) {
            drop = false;
            return;
          }
          listeners.get(player)?.(JSON.parse(json));
        },
      };
    }
    const games = players.map(({ id, seat }) =>
      createGameRuntime({
        rules,
        players,
        mode: seat ? "guest" : "host",
        playerId: id,
        matchId: "m",
        sessionId: "s",
        random: () => 0.25,
        settings: { hide: 90, seek: 120, round: 1 },
        transport: channel(id),
        replaceable: true,
        onView(v) {
          views.set(id, v);
          if (v.update) copies[seat].set(v.update.id, v.update.skin);
        },
      }),
    );
    try {
      const host = games[0];
      host.step(lobbySeconds, 0);
      host.publish();
      for (const v of views.values()) {
        expect(v.phase).toBe("portal");
        expect(v.seeker).toBe("1");
        expect(v.dolls).toHaveLength(0);
      }
      host.step(portalSeconds, 0);
      games.forEach((g, i) => {
        g.dispatch({ type: "paint", skin: uniform(i + 1), seq: 1 });
        g.dispatch({ type: "ready" });
      });
      host.publish();
      expect(views.get("1")?.dolls).toEqual([]);
      for (let j = 0; j < count + 3; j++) {
        host.step(0.05, j * 50);
        host.publish();
        games.forEach((g, i) => {
          const u = views.get(String(i))?.update;
          if (u) g.dispatch({ type: "received", id: u.id, seq: u.seq });
        });
      }
      expect(drop).toBe(false);
      for (const p of players) {
        expect(views.get(p.id)?.phase).toBe("seek");
        for (const d of players.filter((o) => o.seat !== 1))
          expect(copies[p.seat].get(d.id)).toBe(uniform(d.seat + 1));
      }
      games[1].dispatch({
        type: "fire",
        yaw: -0.181,
        pitch: -0.171,
        dx: 0,
        dz: 0,
      });
      host.publish();
      for (const v of views.values()) expect(v.hits).toBe(1);
    } finally {
      games.forEach((g) => g.dispose());
    }
    expect(listeners.size).toBe(0);
  },
);
