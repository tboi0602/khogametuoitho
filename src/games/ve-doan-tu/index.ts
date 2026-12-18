import type { GameClientModule } from "@/core/game/client";
import VeDoanTuGame from "./client/VeDoanTuGame";
import { WordBankPanel } from "./client/components/WordBankPanel";
import { normalizeSettings, settingsSchema } from "./logic/settings";

const veDoanTu: GameClientModule = {
  Game: VeDoanTuGame,
  defaultOptions: null,
  defaultRulesConfig: normalizeSettings(null),
  rulesSchema: settingsSchema,
  RulesEditor: WordBankPanel,
  roomCapacity: () => 10,
  supportsInPlaceRematch: true,
  supportsRoundQueue: true,
};

export default veDoanTu;
