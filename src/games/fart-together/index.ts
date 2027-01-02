import type { GameClientModule } from "@/core/game/client";
import ControlOptions, { DEFAULT_OPTIONS, type FartTogetherOptions } from "./client/components/ControlOptions";
import { CoursePicker } from "./client/components/CoursePicker";
import FartTogetherGame from "./client/FartTogetherGame";
import { DEFAULT_RULES, normalizeSchemaRules, RULES_SCHEMA } from "./logic/settings";

const fartTogether: GameClientModule<FartTogetherOptions> = {
  supportsInPlaceRematch: true,
  defaultOptions: DEFAULT_OPTIONS,
  Options: ControlOptions,
  RulesEditor: CoursePicker,
  Game: FartTogetherGame,
  defaultRulesConfig: normalizeSchemaRules(DEFAULT_RULES),
  rulesSchema: RULES_SCHEMA,
};

export default fartTogether;
