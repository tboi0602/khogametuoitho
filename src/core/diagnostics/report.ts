import { supported } from "../release/policy";

export const symptoms = {
  freeze: "Đứng hình",
  desync: "Lệch diễn biến",
  input: "Không nhận thao tác",
  network: "Gián đoạn kết nối",
  slow: "Khựng hình",
  other: "Lỗi khác",
};
export type Symptom = keyof typeof symptoms;
export const metrics = ["fps", "gap", "rtt", "tick", "engine", "paint", "repairs", "inputDelay", "jitter", "revision"] as const;
export type Metrics = Partial<Record<typeof metrics[number], number>>;
export type Report = {
  game: string; mode: string; issue: Symptom; auto: boolean;
  diagnosticId: string; seat: number; note: string; stats: Metrics;
};

export function parseReport(raw: unknown): Report | null {
  if (!raw || typeof raw !== "object") return null;
  const {game, mode, issue, auto, diagnosticId, seat, note, stats} = raw as Report;
  if (!supported(game).includes(mode) || typeof issue !== "string" || !Object.hasOwn(symptoms,issue) ||
      typeof auto !== "boolean" || typeof diagnosticId !== "string" || !/^[a-f0-9]{24}$/.test(diagnosticId) ||
      !Number.isInteger(seat) || seat < 0 || seat > 15 || typeof note !== "string" || note.length > 400 ||
      !stats || typeof stats !== "object") return null;
  const filtered: Metrics = {};
  for (const key of metrics) {
    const n = stats[key];
    if (typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1e6) filtered[key] = Math.round(n);
  }
  return {game,mode,issue,auto,diagnosticId,seat,note:auto ? "" : note.trim(),stats:filtered};
}
