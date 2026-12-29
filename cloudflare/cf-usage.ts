// The "Cloudflare" bars under "Tài nguyên" on /setting: how much of the free plan the site has used,
// read from Cloudflare's GraphQL Analytics API with the Analytics read token the Worker already has
// for the TURN budget (`TURN_ANALYTICS_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`). Each figure is asked
// for on its own, so a dataset the token cannot read only blanks its own bar.
import { TURN_STOP_BYTES, type BudgetEnv } from "../src/server/turn-budget";

export type UsagePeriod = "day" | "month" | "now";
/** "bytes" counts 1 GB as 1024³ bytes (storage); "decimalBytes" as 10⁹ (TURN, as Cloudflare bills it). */
export type UsageUnit = "requests" | "bytes" | "decimalBytes" | "neurons" | "operations";
export type UsageItem = {
  id: string;
  label: string;
  /** null when Cloudflare did not answer for this one; `error` says why. */
  used: number | null;
  limit: number;
  unit: UsageUnit;
  period: UsagePeriod;
  note?: string;
  error?: string;
};
export type Usage = { configured: boolean; checkedAt: string; items: UsageItem[] };

const GIB = 1024 ** 3;
/** Workers Free plan limits (Cloudflare pricing pages, 2026). Daily ones reset at 00:00 UTC. */
export const FREE = {
  workerRequests: 100_000,
  durableObjectRequests: 100_000,
  durableObjectStorage: 5 * GIB,
  r2Storage: 10 * GIB,
  r2ClassA: 1_000_000,
  r2ClassB: 10_000_000,
  aiNeurons: 10_000,
  turnEgress: 1_000_000_000_000,
};
/** R2 operations billed as Class A; everything else is Class B (reads, heads). */
const CLASS_A = new Set([
  "ListBuckets", "PutBucket", "ListObjects", "PutObject", "CopyObject", "CompleteMultipartUpload", "CreateMultipartUpload",
  "LifecycleStorageTierTransition", "ListMultipartUploads", "UploadPart", "UploadPartCopy", "ListParts", "PutBucketEncryption",
  "PutBucketCors", "PutBucketLifecycleConfiguration",
]);
const FREE_OPS = new Set(["DeleteObject", "DeleteBucket", "AbortMultipartUpload"]);

type Fetcher = typeof fetch;
type Rows = Record<string, unknown>[];

async function graphql(env: BudgetEnv, dataset: string, args: string, fields: string, fetcher: Fetcher): Promise<Rows> {
  const response = await fetcher("https://api.cloudflare.com/client/v4/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.TURN_ANALYTICS_API_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      query: `query Usage($account: String!) { viewer { accounts(filter: {accountTag: $account}) { ${dataset}(${args}) { ${fields} } } } }`,
      variables: { account: env.CLOUDFLARE_ACCOUNT_ID },
    }),
    signal: AbortSignal.timeout(8_000),
    redirect: "manual",
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Cloudflare trả lỗi ${response.status}`);
  const body = await response.json() as { errors?: { message?: string }[] | null; data?: { viewer?: { accounts?: Record<string, unknown>[] } } };
  if (body.errors?.length) throw new Error(body.errors[0]?.message?.slice(0, 160) || "Cloudflare báo lỗi");
  const rows = body.data?.viewer?.accounts?.[0]?.[dataset];
  if (!Array.isArray(rows)) throw new Error("Không có số liệu");
  return rows as Rows;
}

const num = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? value : 0;
const pick = (row: Record<string, unknown>, group: string, field: string) => num((row[group] as Record<string, unknown> | undefined)?.[field]);
const sum = (rows: Rows, group: string, field: string) => rows.reduce((total, row) => total + pick(row, group, field), 0);

/** Cloudflare's own wording, put in plain Vietnamese where we know what it means. */
function explain(failure: unknown) {
  const message = failure instanceof Error ? failure.message : "";
  if (/not authori[sz]ed|permission|access/i.test(message)) return "Token chưa có quyền đọc số liệu này. Cần thêm quyền Account Analytics: Read cho token TURN_ANALYTICS_API_TOKEN.";
  if (/unknown field|cannot query field|unknown type/i.test(message)) return "Tài khoản Cloudflare này không có mục số liệu này.";
  return message ? `Cloudflare chưa trả số liệu: ${message}` : "Không đọc được.";
}

/** Reads every figure; never throws. */
export async function readUsage(env: BudgetEnv, now = new Date(), fetcher: Fetcher = fetch): Promise<Usage> {
  const checkedAt = now.toISOString();
  const configured = !!env.TURN_ANALYTICS_API_TOKEN && /^[a-f0-9]{32}$/i.test(env.CLOUDFLARE_ACCOUNT_ID ?? "");
  const day = `${checkedAt.slice(0, 10)}T00:00:00Z`;
  const month = `${checkedAt.slice(0, 7)}-01T00:00:00Z`;
  const span = (from: string) => `limit: 10000, filter: {datetime_geq: "${from}", datetime_lt: "${checkedAt}"}`;
  const ask = (dataset: string, from: string, fields: string) => graphql(env, dataset, span(from), fields, fetcher);

  type Spec = Omit<UsageItem, "used" | "error"> & { read: () => Promise<number> };
  const r2Ops = configured ? ask("r2OperationsAdaptiveGroups", month, "sum { requests } dimensions { actionType }") : Promise.reject(new Error(""));
  r2Ops.catch(() => {});
  const opsOf = (kind: "A" | "B") => r2Ops.then(rows => rows.reduce((total, row) => {
    const action = String((row.dimensions as Record<string, unknown> | undefined)?.actionType ?? "");
    if (FREE_OPS.has(action)) return total;
    return (CLASS_A.has(action) ? "A" : "B") === kind ? total + pick(row, "sum", "requests") : total;
  }, 0));
  const specs: Spec[] = [
    { id: "workers", label: "Lượt gọi Worker", unit: "requests", period: "day", limit: FREE.workerRequests,
      read: async () => sum(await ask("workersInvocationsAdaptive", day, "sum { requests }"), "sum", "requests") },
    { id: "do-requests", label: "Lượt gọi Durable Object (phòng chơi, tài khoản)", unit: "requests", period: "day", limit: FREE.durableObjectRequests,
      read: async () => sum(await ask("durableObjectsInvocationsAdaptiveGroups", day, "sum { requests }"), "sum", "requests") },
    { id: "do-storage", label: "Dữ liệu Durable Object", unit: "bytes", period: "now", limit: FREE.durableObjectStorage,
      read: async () => Math.max(0, ...(await ask("durableObjectsStorageGroups", day, "max { storedBytes }")).map(r => pick(r, "max", "storedBytes"))) },
    { id: "r2-storage", label: "Dung lượng R2", unit: "bytes", period: "now", limit: FREE.r2Storage,
      read: async () => {
        // The latest size of each bucket, added up.
        const latest = new Map<string, number>();
        for (const row of await ask("r2StorageAdaptiveGroups", day, "max { payloadSize metadataSize } dimensions { bucketName }")) {
          const bucket = String((row.dimensions as Record<string, unknown> | undefined)?.bucketName ?? "");
          latest.set(bucket, Math.max(latest.get(bucket) ?? 0, pick(row, "max", "payloadSize") + pick(row, "max", "metadataSize")));
        }
        return [...latest.values()].reduce((a, b) => a + b, 0);
      } },
    { id: "r2-class-a", label: "R2 thao tác ghi (loại A)", unit: "operations", period: "month", limit: FREE.r2ClassA, read: () => opsOf("A") },
    { id: "r2-class-b", label: "R2 thao tác đọc (loại B)", unit: "operations", period: "month", limit: FREE.r2ClassB, read: () => opsOf("B") },
    { id: "ai", label: "Workers AI (nhận giọng, dịch)", unit: "neurons", period: "day", limit: FREE.aiNeurons,
      read: async () => sum(await ask("aiInferenceAdaptiveGroups", day, "sum { totalNeurons }"), "sum", "totalNeurons") },
    { id: "turn", label: "TURN (gọi mic, kết nối khi P2P không được)", unit: "decimalBytes", period: "month", limit: FREE.turnEgress,
      note: `Web tự ngừng cấp TURN ở ${TURN_STOP_BYTES / 1e9} GB.`,
      // Same dataset and month as the TURN budget guard in `src/server/turn-budget.ts`.
      read: async () => sum(await graphql(env, "callsTurnUsageAdaptiveGroups",
        `limit: 1, filter: {date_geq: "${checkedAt.slice(0, 7)}-01", date_leq: "${checkedAt.slice(0, 10)}"}`, "sum { egressBytes }", fetcher), "sum", "egressBytes") },
  ];
  const items = await Promise.all(specs.map(async ({ read, ...item }): Promise<UsageItem> => {
    if (!configured) return { ...item, used: null, error: "Worker chưa có token đọc số liệu Cloudflare." };
    try { return { ...item, used: await read() }; }
    catch (failure) { return { ...item, used: null, error: explain(failure) }; }
  }));
  return { configured, checkedAt, items };
}

/** Isolate-local cache, so the admin pressing "Tải lại" does not hit Cloudflare's rate limit. */
let cached: { at: number; value: Usage } | null = null;
export async function cachedUsage(env: BudgetEnv, fresh = false, now = new Date()) {
  if (!fresh && cached && now.getTime() - cached.at < 60_000) return cached.value;
  const value = await readUsage(env, now);
  cached = { at: now.getTime(), value };
  return value;
}
