import {
  cleanProfileText, isDrawingId, isSyncKey, MAX_DATA_KEYS, MAX_VALUE_CHARS, normalizeUsername, STORAGE_QUOTA_BYTES,
  validPassword,
  type Profile,
} from "../src/core/account/contracts";
import { hashPassword, hashRecoveryCode, newRecoveryCode, randomToken, safeEqual, sha256 } from "./account-secrets";

/** The part of Durable Object SQLite storage used here. */
export type Sql = { exec(query: string, ...bindings: unknown[]): { toArray(): unknown[] } };

export type AdminEnv = {
  /**
   * The admin's sign-in name and password: Worker secrets, so neither is in the repository.
   * Any text works; the rules for ordinary accounts do not apply to them.
   */
  ADMINNAME?: string;
  PASSWORDADMIN?: string;
};

export const isAdminName = (env: AdminEnv, username: string) =>
  username !== "" && username === normalizeUsername(env.ADMINNAME);

/** Spaces at the end are lost when a secret is saved, and keyboards differ in how they build accents. */
const secretText = (value: unknown) => (typeof value === "string" ? value.trimEnd().normalize("NFC") : "");

export const SESSION_SECONDS = 90 * 24 * 60 * 60;
const MAX_SESSIONS = 10;
const WINDOW_MS = 15 * 60_000;

type AccountRow = {
  username: string; name: string; nickname: string; salt: string; hash: string; recovery: string; avatar: number;
};

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
const fail = (status: number, message: string) => json({ message }, status);

const WRONG_LOGIN = "Sai tên đăng nhập hoặc mật khẩu.";
const TAKEN = "Tên đăng nhập này đã có người dùng.";
const WRONG_CODE = "Sai tên đăng nhập hoặc mã khôi phục.";
const TOO_MANY = "Bạn thử quá nhiều lần. Đợi 15 phút rồi thử lại.";
const FULL = "Kho lưu của tài khoản đã đầy.";

/**
 * One object per username holds that account and everything it saved, so the
 * username is unique without a shared registry. The same class, named by IP
 * address, counts sign-up and sign-in attempts.
 *
 * Other requests can run during an `await` on Web Crypto, so every check that
 * guards a write is made after the last hash, right before the write.
 */
export class UserAccount {
  private sql: Sql;

  constructor(state: { storage: { sql: Sql } }, private env: AdminEnv = {}) {
    this.sql = state.storage.sql;
    for (const table of [
      "account (one INTEGER PRIMARY KEY CHECK (one = 1), username TEXT, name TEXT, nickname TEXT, salt TEXT, hash TEXT, recovery TEXT, avatar INTEGER)",
      "sessions (hash TEXT PRIMARY KEY, expires INTEGER)",
      "hits (kind TEXT, source TEXT, at INTEGER)",
      "data (key TEXT PRIMARY KEY, value TEXT)",
      "files (id TEXT PRIMARY KEY, type TEXT, size INTEGER, body BLOB, updated INTEGER)",
    ]) this.sql.exec("CREATE TABLE IF NOT EXISTS " + table);
  }

  private rows<T>(query: string, ...bindings: unknown[]) {
    return this.sql.exec(query, ...bindings).toArray() as T[];
  }

  private account() {
    return this.rows<AccountRow>("SELECT * FROM account")[0];
  }

  private profile(row: AccountRow): Profile {
    const { username, name, nickname, avatar } = row;
    return { username, name, nickname, avatar, admin: isAdminName(this.env, username) };
  }

  private count(kind: string, source?: string) {
    this.sql.exec("DELETE FROM hits WHERE at < ?", Date.now() - 60 * 60_000);
    const since = Date.now() - WINDOW_MS;
    return this.rows<{ n: number }>(
      "SELECT COUNT(*) AS n FROM hits WHERE kind = ? AND at > ?" + (source === undefined ? "" : " AND source = ?"),
      ...(source === undefined ? [kind, since] : [kind, since, source]))[0].n;
  }

  private hit(kind: string, source: string) {
    this.sql.exec("INSERT INTO hits VALUES (?, ?, ?)", kind, source, Date.now());
  }

  /** Per address: 10 new accounts and 40 sign-in attempts in 15 minutes. */
  private limit(action: string) {
    const [kind, max] = action === "register" ? ["register", 10] : ["auth", 40];
    if (this.count(kind) >= max) return fail(429, TOO_MANY);
    this.hit(kind, "");
    return json({});
  }

  /** Stops guessing one account without letting a stranger lock the owner out. */
  private locked(ip: string) {
    return this.count("wrong", ip) >= 8 || this.count("wrong") >= 50;
  }

  /**
   * What a session is stored as. The admin's also depends on the admin password,
   * so changing it signs the admin out, and a session opened under that name in
   * any other way never counts.
   */
  private sessionKey(token: string, username: string) {
    return sha256(isAdminName(this.env, username) ? token + "\n" + this.env.PASSWORDADMIN : token);
  }

  private async startSession(row: AccountRow, extra: Record<string, unknown> = {}) {
    const token = randomToken();
    const hash = await this.sessionKey(token, row.username);
    this.sql.exec("DELETE FROM sessions WHERE expires < ?", Date.now());
    this.sql.exec("INSERT INTO sessions VALUES (?, ?)", hash, Date.now() + SESSION_SECONDS * 1000);
    this.sql.exec(
      "DELETE FROM sessions WHERE hash NOT IN (SELECT hash FROM sessions ORDER BY expires DESC, rowid DESC LIMIT ?)",
      MAX_SESSIONS);
    return json({ profile: this.profile(row), ...extra }, 200, { "X-Session": token });
  }

  private async register(body: Record<string, unknown>, username: string) {
    if (!validPassword(body.password)) return fail(400, "Mật khẩu cần từ 8 đến 72 ký tự.");
    const name = cleanProfileText(body.name);
    if (!name) return fail(400, "Hãy nhập tên.");
    const code = newRecoveryCode();
    const password = await hashPassword(body.password);
    const recovery = await hashRecoveryCode(code);
    if (this.account() || isAdminName(this.env, username)) return fail(409, TAKEN);
    this.sql.exec("INSERT INTO account VALUES (1, ?, ?, ?, ?, ?, ?, 0)",
      username, name, cleanProfileText(body.nickname), password.salt, password.hash, recovery);
    return this.startSession(this.account(), { recoveryCode: code });
  }

  /** The admin signs in with the secret, and needs no sign-up first. */
  private async loginAdmin(password: string, ip: string, username: string) {
    const expected = secretText(this.env.PASSWORDADMIN);
    // Hashed so that the comparison takes the same time whatever the lengths.
    const [given, wanted] = await Promise.all([sha256(password), sha256(expected)]);
    if (!expected || !safeEqual(given, wanted)) {
      this.hit("wrong", ip);
      return fail(401, WRONG_LOGIN);
    }
    if (!this.account()) {
      this.sql.exec("INSERT INTO account VALUES (1, ?, ?, '', '', '', '', 0)", username, cleanProfileText(username) || "Admin");
    }
    return this.startSession(this.account());
  }

  private async login(body: Record<string, unknown>, ip: string, username: string) {
    if (this.locked(ip)) return fail(429, TOO_MANY);
    const row = this.account();
    if (isAdminName(this.env, username)) return this.loginAdmin(secretText(body.password), ip, username);
    const password = validPassword(body.password) ? body.password : "";
    // Hash for unknown names too, so timing does not tell which names exist.
    const attempt = await hashPassword(password, row?.salt ?? "no-account");
    if (!row || !password || !safeEqual(attempt.hash, this.account().hash)) {
      this.hit("wrong", ip);
      return fail(401, WRONG_LOGIN);
    }
    return this.startSession(row);
  }

  /** The code works once: it is replaced together with the password. */
  private async recover(body: Record<string, unknown>, ip: string) {
    if (!validPassword(body.password)) return fail(400, "Mật khẩu mới cần từ 8 đến 72 ký tự.");
    if (this.locked(ip)) return fail(429, TOO_MANY);
    const given = await hashRecoveryCode(body.recoveryCode);
    const code = newRecoveryCode();
    const password = await hashPassword(body.password);
    const recovery = await hashRecoveryCode(code);
    const row = this.account();
    if (!row || isAdminName(this.env, row.username) || !safeEqual(given, row.recovery)) {
      this.hit("wrong", ip);
      return fail(401, WRONG_CODE);
    }
    this.sql.exec("UPDATE account SET salt = ?, hash = ?, recovery = ?", password.salt, password.hash, recovery);
    this.sql.exec("DELETE FROM sessions");
    this.sql.exec("DELETE FROM hits WHERE kind = 'wrong'");
    return this.startSession(row, { recoveryCode: code });
  }

  private used(exceptId: string) {
    return this.rows<{ n: number }>("SELECT COALESCE(SUM(size), 0) AS n FROM files WHERE id != ?", exceptId)[0].n;
  }

  private saveFile(id: string, type: string, body: ArrayBuffer) {
    if (this.used(id) + body.byteLength > STORAGE_QUOTA_BYTES) return fail(413, FULL);
    this.sql.exec("INSERT OR REPLACE INTO files VALUES (?, ?, ?, ?, ?)", id, type, body.byteLength, body, Date.now());
    return json({ ok: true });
  }

  private file(id: string) {
    const row = this.rows<{ type: string; body: ArrayBuffer }>("SELECT type, body FROM files WHERE id = ?", id)[0];
    if (!row) return fail(404, "Không tìm thấy.");
    return new Response(row.body, {
      headers: { "Content-Type": row.type, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
    });
  }

  private saveData(body: Record<string, unknown>) {
    const set = Object.entries((body.set ?? {}) as Record<string, unknown>);
    const remove = Array.isArray(body.remove) ? body.remove : [];
    if (set.length > MAX_DATA_KEYS || remove.length > MAX_DATA_KEYS ||
        set.some(([key, value]) => !isSyncKey(key) || typeof value !== "string" || value.length > MAX_VALUE_CHARS))
      return fail(400, "Dữ liệu không hợp lệ.");
    for (const key of remove) if (typeof key === "string") this.sql.exec("DELETE FROM data WHERE key = ?", key);
    for (const [key, value] of set) {
      const exists = this.rows("SELECT 1 FROM data WHERE key = ?", key).length;
      if (!exists && this.rows<{ n: number }>("SELECT COUNT(*) AS n FROM data")[0].n >= MAX_DATA_KEYS) return fail(413, FULL);
      this.sql.exec("INSERT OR REPLACE INTO data VALUES (?, ?)", key, value);
    }
    return json({ ok: true });
  }

  private async signedIn(request: Request, action: string, row: AccountRow, session: string) {
    const method = request.method;
    if (action === "me") return json({ profile: this.profile(row) });
    if (action === "logout") {
      this.sql.exec("DELETE FROM sessions WHERE hash = ?", session);
      return json({ ok: true }, 200, { "X-Session": "" });
    }
    if (action === "profile" && method === "PUT") {
      const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
      const name = cleanProfileText(body?.name);
      if (!name) return fail(400, "Hãy nhập tên.");
      this.sql.exec("UPDATE account SET name = ?, nickname = ?", name, cleanProfileText(body?.nickname));
      return json({ profile: this.profile(this.account()) });
    }
    if (action === "avatar") {
      if (method === "GET") return this.file("avatar");
      const saved = this.saveFile("avatar", request.headers.get("Content-Type") ?? "", await request.arrayBuffer());
      if (!saved.ok) return saved;
      this.sql.exec("UPDATE account SET avatar = ?", Date.now());
      return json({ profile: this.profile(this.account()) });
    }
    if (action === "data") {
      if (method === "GET") {
        const rows = this.rows<{ key: string; value: string }>("SELECT key, value FROM data");
        return json({ entries: Object.fromEntries(rows.map((item) => [item.key, item.value])) });
      }
      const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
      return body ? this.saveData(body) : fail(400, "Dữ liệu không hợp lệ.");
    }
    if (action === "drawings") {
      if (method === "DELETE") {
        this.sql.exec("DELETE FROM files WHERE id LIKE 'd:%'");
        return json({ ok: true });
      }
      const rows = this.rows<{ id: string; size: number }>(
        "SELECT id, size FROM files WHERE id != 'avatar' ORDER BY updated DESC");
      return json({ drawings: rows.map((item) => ({ id: item.id.slice(2), size: item.size })), used: this.used("") });
    }
    if (action.startsWith("drawings/")) {
      const id = action.slice("drawings/".length);
      if (!isDrawingId(id)) return fail(400, "Dữ liệu không hợp lệ.");
      if (method === "GET") return this.file("d:" + id);
      if (method === "DELETE") {
        this.sql.exec("DELETE FROM files WHERE id = ?", "d:" + id);
        return json({ ok: true });
      }
      return this.saveFile("d:" + id, "application/json", await request.arrayBuffer());
    }
    return fail(404, "Không tìm thấy.");
  }

  /** Only the Worker reaches this object, after it has checked origin and size. */
  async fetch(request: Request): Promise<Response> {
    const action = new URL(request.url).pathname.slice(1);
    const ip = request.headers.get("X-Ip") ?? "";
    if (action === "limit") return this.limit(request.headers.get("X-Kind") ?? "");
    if (action === "register" || action === "login" || action === "recover") {
      const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
      if (!body) return fail(400, "Dữ liệu không hợp lệ.");
      // Encoded by the Worker: a header cannot carry every character a name may have.
      const username = decodeURIComponent(request.headers.get("X-Username") ?? "");
      if (action === "register") return this.register(body, username);
      return action === "login" ? this.login(body, ip, username) : this.recover(body, ip);
    }
    const row = this.account();
    const session = await this.sessionKey(request.headers.get("X-Session") ?? "", row?.username ?? "");
    const valid = row && this.rows("SELECT 1 FROM sessions WHERE hash = ? AND expires > ?", session, Date.now()).length;
    if (!valid) return json({ message: "Bạn cần đăng nhập lại.", profile: null }, 401);
    return this.signedIn(request, action, row, session);
  }
}
