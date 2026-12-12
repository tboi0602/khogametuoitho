import type { GameClientModule } from "@/core/game/client";
import ChaosGame from "./client/ChaosGame";
import { defaults, schema } from "./logic/settings";

const game: GameClientModule<null> = {
  Game: ChaosGame,
  defaultOptions: null,
  defaultRulesConfig: defaults,
  rulesSchema: schema,
  supportsInPlaceRematch: true,
};
export default game;
