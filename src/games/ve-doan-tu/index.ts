import type { GameClientModule } from "@/core/game/client";
import GameModes from "./client/GameModes";
import { WordBankPanel } from "./client/components/WordBankPanel";
import { normalizeSettings, settingsSchema } from "./logic/settings";
import { RELAY_MIN_PLAYERS } from "./logic/relay/rotation";

const veDoanTu: GameClientModule = {
  Game: GameModes,
  defaultOptions: null,
  defaultRulesConfig: normalizeSettings(null),
  rulesSchema: settingsSchema,
  RulesEditor: WordBankPanel,
  roomCapacity: () => 10,
  roomMinimum: (value) => normalizeSettings(value).mode === "relay" ? RELAY_MIN_PLAYERS : 1,
  supportsInPlaceRematch: true,
  supportsRoundQueue: true,
};

export default veDoanTu;
