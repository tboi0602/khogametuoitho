"use client";

import type { GameViewProps } from "@/core/game/client";
import { normalizeSettings } from "../logic/settings";
import RelayGame from "./relay/RelayGame";
import VeDoanTuGame from "./VeDoanTuGame";

/** All modes share the room, word bank, board and gallery, but not the rules. Relay and stitch pass notebooks around. */
export default function GameModes(props: GameViewProps<unknown>) {
  const Mode = normalizeSettings(props.rulesConfig).mode === "classic" ? VeDoanTuGame : RelayGame;
  return <Mode {...props} />;
}
