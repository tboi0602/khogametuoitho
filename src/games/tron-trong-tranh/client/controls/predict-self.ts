import { createPredictor } from "../../../../core/netcode/predictor";
import type { Action } from "../../logic/actions";
import { moveInLobby } from "../../logic/lobby";
import type { MapId } from "../../logic/maps/catalog";
import { movePlayer, spawnMotion, type Motion } from "../../logic/movement";
import type { View } from "../../logic/rules";

type Move = Extract<Action, { type: "move" | "fire" }>;
type Walker = ReturnType<typeof spawnMotion> & { id: string; x: number; z: number; turn?: number; pose?: number; scale?: number; facing?: number };

/**
 * A guest walks its own character at once, with the host's own movement rules
 * and map. Catches, hits and everyone else still come from the host.
 */
export function selfPrediction(id: string, mapId: MapId) {
  const predictor = createPredictor<Walker>({ axes: ["x", "y", "z"], snap: 1.5 });
  let move: Move | undefined;
  let movedAt = -Infinity;
  let phase: View["phase"] | undefined;

  /** The character this player is steering right now, if the host would move it. */
  function own(view: View): { from: "lobby" | "dolls" | "eye"; walker: Walker } | undefined {
    const spawn = spawnMotion(mapId);
    if (view.phase === "lobby" || (view.phase === "hide" && view.lobby.length)) {
      const seat = view.lobby.find((p) => p.id === id);
      return seat && { from: "lobby", walker: { ...spawn, ...seat } as unknown as Walker };
    }
    if (view.phase === "seek" && view.seekers.includes(id)) return view.seeker === id ? { from: "eye", walker: { ...view.eye, id } } : undefined;
    if (view.phase !== "seek" && view.phase !== "hide") return;
    const doll = view.dolls.find((d) => d.id === id);
    if (!doll || doll.caught || (view.phase === "hide" && view.ready.includes(id))) return;
    return { from: "dolls", walker: { ...spawn, ...doll } };
  }

  return {
    /** The latest move sent to the host; the host drops one that is 0.26 s old. */
    input(action: Move, now: number) { move = action; movedAt = now; },
    step(view: View, dt: number, now: number) {
      if (view.phase !== phase) { predictor.reset(); move = undefined; phase = view.phase; }
      const me = own(view);
      if (!me) return predictor.reset();
      predictor.step(me.walker, dt, (body, time) => {
        const fresh = !!move && now - movedAt < 260;
        const motion: Motion = {
          dx: fresh ? move!.dx : 0, dz: fresh ? move!.dz : 0, ttl: 1,
          run: !!move?.run, jump: fresh && !!move!.jump, crouch: !!move?.crouch,
          prone: me.from === "eye" && !!move?.prone,
        };
        if (me.from === "lobby") {
          const others = view.lobby.filter((p) => p.id !== id);
          moveInLobby(body as unknown as Parameters<typeof moveInLobby>[0], motion, time, others as unknown as Parameters<typeof moveInLobby>[3]);
          return;
        }
        const eyes = view.phase === "seek" ? [view.eye, ...view.others.map((o) => o.eye)] : [];
        movePlayer(body as Parameters<typeof movePlayer>[0], motion, view.dolls.filter((d) => d.id !== id), eyes, time);
      });
    },
    correct(view: View, lag: number) {
      const me = own(view);
      if (me) predictor.correct(me.walker, lag);
    },
    /** `frame` with our own character where we have already walked it. */
    apply(frame: View, alpha = 1): View {
      const me = own(frame);
      const body = predictor.body();
      if (!me || !body) return frame;
      const moved = {
        ...predictor.view(me.walker, alpha),
        steps: body.steps, crouch: body.crouch, prone: body.prone, running: body.running,
        ...(body.turn !== undefined && me.walker.turn !== undefined && { turn: body.turn }),
        ...(body.facing !== undefined && { facing: body.facing }),
      };
      if (me.from === "eye") return { ...frame, eye: { ...frame.eye, ...moved } as View["eye"] };
      if (me.from === "lobby") return { ...frame, lobby: frame.lobby.map((p) => p.id === id ? { ...p, x: moved.x, z: moved.z, steps: moved.steps, turn: moved.turn ?? p.turn, running: moved.running } : p) };
      return { ...frame, dolls: frame.dolls.map((d) => d.id === id ? { ...d, x: moved.x, y: moved.y, z: moved.z, steps: moved.steps, crouch: moved.crouch, running: moved.running, turn: moved.turn ?? d.turn } : d) };
    },
    reset: predictor.reset,
  };
}
