import type { GameClientModule } from "@/core/game/client";
import { CoursePicker, freshCourse } from "./client/components/CoursePicker";
import Game from "./client/Game";
import Preparation from "./client/components/Preparation";
import { parseLook } from "./logic/look";
import Customizer from "./client/components/Customizer";
import { defaultOptions, type LatDatOptions } from "./client/options";

export default {
  Game,
  Preparation,
  parseAppearance: parseLook,
  handlesLoungeAction: true,
  RulesEditor: CoursePicker,
  rulesSchema: { fields: [], normalize: freshCourse },
  defaultRulesConfig: {map:"cloud"},
  freshRules: freshCourse,
  Options: Customizer,
  defaultOptions,
  supportsInPlaceRematch: true,
} satisfies GameClientModule<LatDatOptions>;
