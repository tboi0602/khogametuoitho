import { useEffect, useRef } from "react";
import type { LogItem, Phase } from "../../logic/types";
import type { RelayPhase } from "../../logic/relay/types";
import { cue } from "./game-audio";

export function useMatchSounds(
  id: string | undefined, phase: Phase | RelayPhase | undefined, step: number | undefined,
  seconds: number | null, playerId: string, log?: readonly LogItem[],
) {
  const turn = `${id}:${step}:${phase}`;
  const previous = useRef("");
  const tick = useRef("");
  const seen = useRef({ id, last: -1 });
  useEffect(() => {
    if (!phase || previous.current === turn) return;
    previous.current = turn;
    if (phase === "final") cue("win");
    if (phase === "picking" || phase === "draw" || phase === "reveal" || phase === "recap") cue("secret");
  }, [phase, turn]);
  useEffect(() => {
    if (!phase || phase === "final" || phase === "recap" || phase === "reveal") return;
    if (!seconds || seconds > 5 || tick.current === turn + seconds) return;
    tick.current = turn + seconds;
    cue("tick");
  }, [seconds, phase, turn]);
  const last = log?.at(-1)?.id ?? 0;
  useEffect(() => {
    if (!log) return;
    const prior = seen.current;
    seen.current = { id, last };
    if (prior.id !== id || prior.last < 0 || last <= prior.last) return;
    const fresh = log.filter(item => item.id > prior.last);
    if (fresh.some(item => item.kind === "ok")) cue("correct");
    else if (fresh.some(item => item.kind === "guess" && item.senderId === playerId)) cue("wrong");
  }, [log, last, id, playerId]);
}
