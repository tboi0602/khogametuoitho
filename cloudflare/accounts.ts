import {
  isDrawingId, MAX_AVATAR_BYTES, MAX_DRAWING_BYTES, normalizeUsername, validUsername,
  type Profile,
} from "../src/core/account/contracts";
import { isAdminName, SESSION_SECONDS, type AdminEnv } from "./account-object";
import type { FightNamespace } from "./fight-room";

export { UserAccount } from "./account-object";

export type AccountsEnv = AdminEnv & { ACCOUNTS?: FightNamespace };

const COOKIE = "kgt_session";
const PUBLIC_ACTIONS = new Set(["register", "login", "recover"]);
const SIGNED_IN_ACTIONS = new Set(["logout", "me", "profile", "avatar", "data", "drawings"]);
const MAX_JSON_BYTES = 2_000_000;

const fail = (status: number, message: string) =>
  Response.json({ message }, { status, headers: { "Cache-Control": "no-store" } });

/** The signature decides the type; the sender's Content-Type is not trusted. */
export function imageType(bytes: Uint8Array) {
  const starts = (at: number, ...expected: number[]) => expected.every((value, i) => bytes[at + i] === value);
  if (starts(0, 0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (starts(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0, 0x52, 0x49, 0x46, 0x46) && starts(8, 0x57, 0x45, 0x42, 0x50)) return "image/webp";
  return null;
}

/** The name is percent-encoded, which leaves an ordinary username unchanged. */
function readSession(request: Request) {
  const cookie = request.headers.get("Cookie")?.match(new RegExp("(?:^|;\\s*)" + COOKIE + "=([^;\\s]+)\\.([a-f0-9]{64})"));
  if (!cookie) return null;
  try {
    return { username: decodeURIComponent(cookie[1]), token: cookie[2] };
  } catch {
    return null;
  }
}

function cookie(url: URL, value: string, seconds: number) {
  const secure = url.protocol === "https:" ? "; Secure" : "";
  return `${COOKIE}=${value}; Path=/api/account; HttpOnly; SameSite=Lax; Max-Age=${seconds}${secure}`;
}

/**
 * The name every check below and the account object go by. Only a drawing id may
 * be percent-encoded: an encoded action name would slip past those checks.
 */
function actionName(path: string) {
  if (PUBLIC_ACTIONS.has(path) || SIGNED_IN_ACTIONS.has(path)) return path;
  if (!path.startsWith("drawings/")) return null;
  try {
    const id = decodeURIComponent(path.slice("drawings/".length));
    return isDrawingId(id) ? "drawings/" + id : null;
  } catch {
    return null;
  }
}

/** Everything under /api/account/. */
export async function accounts(request: Request, env: AccountsEnv): Promise<Response> {
  const namespace = env.ACCOUNTS;
  if (!namespace) return fail(503, "Máy chủ tài khoản chưa sẵn sàng.");
  const url = new URL(request.url);
  const action = actionName(url.pathname.slice("/api/account/".length).replace(/\/$/, ""));
  if (action === null) return fail(404, "Không tìm thấy.");
  const method = request.method;
  const deletingDrawing = method === "DELETE" && (action === "drawings" || action.startsWith("drawings/"));
  if (!deletingDrawing && !["GET", "POST", "PUT"].includes(method)) return fail(405, "Không hỗ trợ.");
  // Cookies go with cross-site requests too, so changes must come from this site.
  if (method !== "GET" && request.headers.get("Origin") !== url.origin) return fail(403, "Yêu cầu bị từ chối.");

  let body: ArrayBuffer | undefined;
  let type = "application/json";
  if (method !== "GET") {
    const limit = action === "avatar" ? MAX_AVATAR_BYTES : action.startsWith("drawings/") ? MAX_DRAWING_BYTES : MAX_JSON_BYTES;
    if (Number(request.headers.get("Content-Length") ?? 0) > limit) return fail(413, "Dữ liệu quá lớn.");
    body = await request.arrayBuffer();
    if (body.byteLength > limit) return fail(413, "Dữ liệu quá lớn.");
    if (action === "avatar") {
      const detected = imageType(new Uint8Array(body));
      if (!detected) return fail(400, "Ảnh phải là PNG, JPG hoặc WebP.");
      type = detected;
    }
  }

  const ip = request.headers.get("CF-Connecting-IP") ?? "local";
  const object = (name: string) => namespace.get(namespace.idFromName(name));
  const session = readSession(request);
  const expected = request.headers.get("X-Account");
  if (expected && session && expected !== encodeURIComponent(session.username)) return fail(409, "Trình duyệt đang đăng nhập tài khoản khác.");
  let username = session?.username ?? "";

  if (PUBLIC_ACTIONS.has(action)) {
    if (method !== "POST") return fail(405, "Không hỗ trợ.");
    let parsed: { username?: unknown } | null = null;
    try { parsed = JSON.parse(new TextDecoder().decode(body)); } catch { /* Rejected below. */ }
    username = normalizeUsername(parsed?.username);
    if (action !== "login" && !validUsername(username))
      return fail(400, "Tên đăng nhập gồm 3 đến 20 chữ thường không dấu, số hoặc _.");
    const allowed = await object("ip:" + ip).fetch(new Request("https://account/limit", { headers: { "X-Kind": action } }));
    if (!allowed.ok) return allowed;
    // Only the admin's name may break the rules that ordinary usernames follow.
    if (!validUsername(username) && !isAdminName(env, username)) return fail(401, "Sai tên đăng nhập hoặc mật khẩu.");
  } else if (!session) {
    return fail(401, "Bạn cần đăng nhập lại.");
  }

  const headers: Record<string, string> = { "X-Ip": ip, "X-Username": encodeURIComponent(username), "Content-Type": type };
  if (session && !PUBLIC_ACTIONS.has(action)) headers["X-Session"] = session.token;
  const answer = await object("user:" + username).fetch(
    new Request("https://account/" + action, { method, headers, body }));

  const token = answer.headers.get("X-Session");
  if (token === null) return answer;
  const out = new Response(answer.body, answer);
  out.headers.delete("X-Session");
  out.headers.set("Set-Cookie", token
    ? cookie(url, encodeURIComponent(username) + "." + token, SESSION_SECONDS)
    : cookie(url, "", 0));
  return out;
}

/** The answer to send instead, or null when the request carries an admin's live session. */
export async function refuseUnlessAdmin(request: Request, env: AccountsEnv): Promise<Response | null> {
  const me = await accounts(new Request(new URL("/api/account/me", request.url), {
    headers: { Cookie: request.headers.get("Cookie") ?? "" },
  }), env);
  if (!me.ok) return me;
  const { profile } = (await me.json()) as { profile: Profile };
  return profile.admin ? null : fail(403, "Chỉ quản trị viên mới dùng được trang này.");
}
