import RulesEditor from "./client/components/RulesEditor";
import type { GameClientModule } from "@/core/game/client";
import Game from "./client/Game";
import { schema, settings } from "./logic/settings";
export default {
  Game,
  RulesEditor,
  defaultOptions: {},
  rulesSchema: schema,
  defaultRulesConfig: settings(null),
  supportsInPlaceRematch: true,
} satisfies GameClientModule;
