// Decimal GB, matching Cloudflare's pricing. Never use ingress for this budget.
export const TURN_WARNING_BYTES = 800_000_000_000;
export const TURN_STOP_BYTES = 900_000_000_000;
export const TURN_CREDENTIAL_TTL = 1800;

export type BudgetEnv = {
  CLOUDFLARE_ACCOUNT_ID?: string;
  TURN_ANALYTICS_API_TOKEN?: string;
};
export type TurnBudget = {
  month: string;
  checkedAt: string;
  egressBytes: number;
  warning: boolean;
  blocked: boolean;
};

export async function readTurnBudget(env: BudgetEnv, now = new Date()): Promise<TurnBudget> {
  if (!env.CLOUDFLARE_ACCOUNT_ID || !/^[a-f0-9]{32}$/i.test(env.CLOUDFLARE_ACCOUNT_ID) || !env.TURN_ANALYTICS_API_TOKEN) {
    throw new Error("TURN_BUDGET_NOT_CONFIGURED");
  }
  const month = now.toISOString().slice(0, 7);
  const response = await fetch("https://api.cloudflare.com/client/v4/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.TURN_ANALYTICS_API_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      query: `query TurnBudget($account: String!, $from: Date!, $to: Date!) {
        viewer { accounts(filter: {accountTag: $account}) {
          callsTurnUsageAdaptiveGroups(limit: 1, filter: {date_geq: $from, date_leq: $to}) {
            sum { egressBytes }
          }
        } }
      }`,
      variables: { account: env.CLOUDFLARE_ACCOUNT_ID, from: `${month}-01`, to: now.toISOString().slice(0, 10) },
    }),
    signal: AbortSignal.timeout(5_000),
    redirect: "manual",
    cache: "no-store",
  });
  if (!response.ok) throw new Error("TURN_BUDGET_UNAVAILABLE");
  const body = await response.json() as {
    errors?: unknown[];
    data?: { viewer?: { accounts?: { callsTurnUsageAdaptiveGroups?: { sum?: { egressBytes?: number } }[] }[] } };
  };
  const accounts = body.data?.viewer?.accounts;
  if ((body.errors && body.errors.length) || !Array.isArray(accounts) || accounts.length !== 1) {
    throw new Error("TURN_BUDGET_INVALID_RESPONSE");
  }
  const rows = accounts[0].callsTurnUsageAdaptiveGroups;
  if (!Array.isArray(rows) || rows.length > 1) throw new Error("TURN_BUDGET_INVALID_RESPONSE");
  // An empty aggregate means no TURN activity, not a missing account/dataset.
  const egressBytes = rows.length === 0 ? 0 : rows[0].sum?.egressBytes;
  if (typeof egressBytes !== "number" || !Number.isFinite(egressBytes) || egressBytes < 0) {
    throw new Error("TURN_BUDGET_INVALID_RESPONSE");
  }
  return { month, checkedAt: now.toISOString(), egressBytes, warning: egressBytes >= TURN_WARNING_BYTES, blocked: egressBytes >= TURN_STOP_BYTES };
}

// Isolate-local, at most one minute old. No stale-on-error fallback; a failed
// lookup blocks issuance. Never persist this across months or token rotations.
export function createTurnBudgetGuard() {
  let cached: { account: string; token: string; value: TurnBudget; expires: number } | undefined;
  let pending: { account: string; token: string; month: string; promise: Promise<TurnBudget> } | undefined;
  return async (env: BudgetEnv, now = new Date()): Promise<TurnBudget> => {
    const account = env.CLOUDFLARE_ACCOUNT_ID ?? "";
    const token = env.TURN_ANALYTICS_API_TOKEN ?? "";
    const month = now.toISOString().slice(0, 7);
    if (cached && cached.account === account && cached.token === token && cached.value.month === month && cached.expires > now.getTime()) return cached.value;
    if (pending && pending.account === account && pending.token === token && pending.month === month) return pending.promise;
    const promise = readTurnBudget(env, now).then(value => {
      cached = { account, token, value, expires: now.getTime() + 60_000 };
      return value;
    });
    const current = { account, token, month, promise };
    pending = current;
    try { return await promise; }
    finally { if (pending === current) pending = undefined; }
  };
}
