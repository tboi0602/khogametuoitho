export type Answer<T> = { ok: true; data: T } | { ok: false; status: number; message: string };

export async function api<T>(path: string, init: { method?: string; json?: unknown; body?: BodyInit; account?: string } = {}): Promise<Answer<T>> {
  try {
    const response = await fetch("/api/account/" + path, {
      method: init.method ?? "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        ...(init.json === undefined ? {} : { "Content-Type": "application/json" }),
        // Another tab may have signed in as someone else; the Worker then refuses.
        ...(init.account ? { "X-Account": encodeURIComponent(init.account) } : {}),
      },
      body: init.json === undefined ? init.body : JSON.stringify(init.json),
      signal: AbortSignal.timeout(20_000),
    });
    const data = (await response.json().catch(() => null)) as (T & { message?: string }) | null;
    if (response.ok && data) return { ok: true, data };
    return { ok: false, status: response.status, message: data?.message ?? "Máy chủ tài khoản chưa chạy. Thử lại sau." };
  } catch {
    return { ok: false, status: 0, message: "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại." };
  }
}
