import type { GameClientModule } from "@/core/game/client";
import TienLenGame from "./client/TienLenGame";
import { normalizeSettings, settingsSchema } from "./logic/settings";

const tienLen: GameClientModule = {
  Game: TienLenGame,
  defaultOptions: null,
  defaultRulesConfig: normalizeSettings(null),
  rulesSchema: settingsSchema,
  supportsInPlaceRematch: true,
};
export default tienLen;
