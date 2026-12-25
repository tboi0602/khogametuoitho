import { DatabaseSync } from "node:sqlite";
import { UserAccount, type AccountsEnv } from "./accounts";

/** Node's SQLite behind the same `exec` shape as Durable Object storage. */
function sqlite() {
  const db = new DatabaseSync(":memory:");
  return {
    exec(query: string, ...bindings: unknown[]) {
      const values = bindings.map((value) => (value instanceof ArrayBuffer ? new Uint8Array(value) : value));
      const rows = db.prepare(query).all(...(values as never[])) as Record<string, unknown>[];
      for (const row of rows)
        for (const [key, value] of Object.entries(row))
          if (value instanceof Uint8Array) row[key] = value.slice().buffer;
      return { toArray: () => rows };
    },
  };
}

export function accountsEnv(vars: Pick<AccountsEnv, "ADMINNAME" | "PASSWORDADMIN"> = {}) {
  const objects = new Map<string, UserAccount>();
  const env: AccountsEnv = {
    ...vars,
    ACCOUNTS: {
      idFromName: (name) => name,
      get: (id) => {
        const name = id as string;
        const object = objects.get(name) ?? new UserAccount({ storage: { sql: sqlite() } }, env);
        objects.set(name, object);
        return { fetch: (request) => object.fetch(request) };
      },
    },
  };
  return env;
}
