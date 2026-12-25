import type { GameClientModule } from "@/core/game/client";
import GameModes from "./client/GameModes";
import EntryScreen from "./client/lobby/EntryScreen";
import LobbyScreen from "./client/lobby/LobbyScreen";
import { WordSettings } from "./client/lobby/WordSettings";
import { minPlayersFor } from "./logic/relay/rotation";
import { normalizeSettings, settingsSchema } from "./logic/settings";

const veDoanTu: GameClientModule = {
  Entry: EntryScreen,
  Preparation: LobbyScreen,
  Game: GameModes,
  defaultOptions: null,
  defaultRulesConfig: normalizeSettings(null),
  rulesSchema: settingsSchema,
  RulesEditor: WordSettings,
  roomCapacity: () => 10,
  roomMinimum: (value) => minPlayersFor(normalizeSettings(value).mode),
  handlesLoungeAction: true,
  supportsInPlaceRematch: true,
  supportsRoundQueue: true,
};

export default veDoanTu;
