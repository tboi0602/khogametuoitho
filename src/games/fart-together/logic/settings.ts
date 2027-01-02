import type { RulesSchema } from "@/core/game/rules-schema";
import type { CourseId, Difficulty, FartTogetherRulesConfig } from "./types";

export const COURSES: readonly { id: CourseId; label: string; caption: string }[] = [
  { id: "jungle-rapids", label: "Đại Giang Rừng Rậm", caption: "9 chặng siêu dài · Nấm pinball, Geyser, thác ngược, cối xay & 3 đợt cá sấu rượt" },
  { id: "mill-gorge", label: "Hẻm Cối Xay Điên Cuồng", caption: "10 chặng hẹp · Cối xay liên hoàn, xoáy kép, cửa gai sinh đôi & 3 đợt cá sấu" },
  { id: "croc-volcano", label: "Địa Ngục Cá Sấu Dung Nham", caption: "10 chặng cực gắt · Bờ dung nham, Geyser hơi nóng & 4 đợt cá sấu rượt không nghỉ" },
];

export const DIFFICULTIES: readonly { id: Difficulty; label: string; caption: string }[] = [
  { id: "normal", label: "Bình thường", caption: "3 tim phao · hồi sinh tại checkpoint" },
  { id: "hard", label: "Khó", caption: "2 tim phao · dòng chảy nhanh hơn 15%" },
  { id: "nightmare", label: "Ác mộng", caption: "1 tim duy nhất · 0 checkpoint" },
];

export const DEFAULT_RULES: FartTogetherRulesConfig = {
  course: "jungle-rapids",
  difficulty: "normal",
  syncBonus: true,
  slapEnabled: true,
};

const VALID_COURSES = new Set<string>(COURSES.map((c) => c.id));
const VALID_DIFFICULTIES = new Set<string>(DIFFICULTIES.map((d) => d.id));

export function parseRoomRules(raw: unknown): FartTogetherRulesConfig {
  const value = raw && typeof raw === "object" ? (raw as Partial<Record<string, unknown>>) : {};
  const course = typeof value.course === "string" && VALID_COURSES.has(value.course) ? (value.course as CourseId) : DEFAULT_RULES.course;
  const difficulty =
    typeof value.difficulty === "string" && VALID_DIFFICULTIES.has(value.difficulty)
      ? (value.difficulty as Difficulty)
      : DEFAULT_RULES.difficulty;
  const syncBonus = typeof value.syncBonus === "boolean" ? value.syncBonus : value.syncBonus === "off" ? false : DEFAULT_RULES.syncBonus;
  const slapEnabled = typeof value.slapEnabled === "boolean" ? value.slapEnabled : value.slapEnabled === "off" ? false : DEFAULT_RULES.slapEnabled;
  return { course, difficulty, syncBonus, slapEnabled };
}

export function normalizeSchemaRules(raw: unknown): Record<string, unknown> {
  const parsed = parseRoomRules(raw);
  return {
    course: parsed.course,
    difficulty: parsed.difficulty,
    syncBonus: parsed.syncBonus ? "on" : "off",
    slapEnabled: parsed.slapEnabled ? "on" : "off",
  };
}

export const RULES_SCHEMA: RulesSchema = {
  normalize: normalizeSchemaRules,
  description:
    "Cả đội cùng đứng trên một bè tròn và phối hợp hướng xì hơi để vượt sông. Chế độ Ác mộng chỉ có 1 tim và không có checkpoint.",
  fields: [
    {
      key: "course",
      type: "choice",
      label: "Bản đồ sông",
      choices: COURSES.map((c) => ({ value: c.id, label: c.label, caption: c.caption })),
    },
    {
      key: "difficulty",
      type: "choice",
      label: "Độ khó",
      choices: DIFFICULTIES.map((d) => ({ value: d.id, label: d.label, caption: d.caption })),
    },
    {
      key: "syncBonus",
      type: "choice",
      label: "Thưởng xì đồng nhịp",
      choices: [
        { value: "on", label: "Bật (+28% lực khi đồng thanh)" },
        { value: "off", label: "Tắt" },
      ],
    },
    {
      key: "slapEnabled",
      type: "choice",
      label: "Tát đồng đội",
      choices: [
        { value: "on", label: "Cho phép tát (phím F)" },
        { value: "off", label: "Tắt" },
      ],
    },
  ],
};
