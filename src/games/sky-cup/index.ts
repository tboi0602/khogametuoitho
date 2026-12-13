import type { GameClientModule } from "@/core/game/client";
import CupGame from "./client/CupGame";
import { defaults, schema } from "./logic/settings";

export default {
  Game: CupGame,
  defaultOptions: {},
  defaultRulesConfig: defaults,
  rulesSchema: schema,
  supportsInPlaceRematch: true,
} satisfies GameClientModule;
