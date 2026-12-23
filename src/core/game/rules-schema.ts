export type RuleField = {
  key: string; label: string;
  enabledWhen?: { key: string; value: string };
} & (
  | { type: "number"; min: number; max?: number; step: number; unit?: string; unlimited?: string }
  | { type: "choice"; choices: readonly { value: string; label: string; preview?:string; caption?:string }[] }
  | { type: "multi"; choices: readonly { value: string; label: string }[] }
  | { type: "order"; choices: readonly { value: string; label: string }[] }
);
export type RulesSchema = {
  fields: readonly RuleField[];
  normalize(raw: unknown): Record<string, unknown>;
  description?: string;
};
