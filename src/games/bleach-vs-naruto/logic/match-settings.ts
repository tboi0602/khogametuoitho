import type { RulesSchema } from "@/core/game/rules-schema";

const durations = ["15", "30", "60", "90", "120", "180", "300", "600", "-1"];
const healthLevels = ["50", "100", "150", "200", "300", "500"];
export const defaultRulesConfig = { duration: "60", health: "100" };

export function normalizeMatch(raw: unknown) {
  const input = (raw ?? {}) as Record<string, unknown>;
  return {
    duration: durations.find(value => value === input.duration) ?? defaultRulesConfig.duration,
    health: healthLevels.find(value => value === input.health) ?? defaultRulesConfig.health,
  };
}

export const rulesSchema: RulesSchema = {
  normalize: normalizeMatch,
  fields: [
    { type: "choice", key: "duration", label: "Thời gian mỗi hiệp",
      choices: durations.map(value => ({ value, label: value === "-1" ? "Vô hạn" : value + " giây" })) },
    { type: "choice", key: "health", label: "Máu của cả hai bên",
      choices: healthLevels.map(value => ({ value, label: value + "%" })) },
  ],
  description: "Ở mức 100%, mọi đấu sĩ có 1.000 HP. Chọn 200% để tăng lên 2.000 HP.",
};
