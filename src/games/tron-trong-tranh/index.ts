import RulesEditor from "./client/components/RulesEditor";
import type { GameClientModule } from "@/core/game/client";
import Game from "./client/Game";
import Lounge from "./client/components/Lounge";
import { schema, settings } from "./logic/settings";
export default {
  Lounge,
  Game,
  RulesEditor,
  defaultOptions: {},
  rulesSchema: schema,
  defaultRulesConfig: settings(null),
  supportsInPlaceRematch: true,
  handlesLoungeAction: true,
} satisfies GameClientModule;
