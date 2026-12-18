import Settings from "./client/components/Settings";
import { settings } from "./logic/settings";
import { schema } from "./logic/maps";
import type { GameClientModule } from "@/core/game/client";
import Game from "./client/Game";
import Options from "./client/Options";
export default {
  Game,
  rulesSchema: { ...schema, normalize: settings },
  RulesEditor: Settings,
  roomCapacity: (raw) => settings(raw).capacity,
  defaultRulesConfig: settings(null),
  Options,
  defaultOptions: "hunter",
  supportsInPlaceRematch: true,
  supportsRoundQueue: true,
  handlesLoungeAction: true,
} satisfies GameClientModule;
