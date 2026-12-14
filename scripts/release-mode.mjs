// The admin credential belongs only on the operator's machine and the Worker.
const [origin, action = "list", game, key, version, evidence] = process.argv.slice(2);
if (!origin || !process.env.RELEASE_ADMIN_TOKEN || !["list","open","lock"].includes(action)
    || (action !== "list" && ![game,key,version,evidence].every(Boolean))) {
  throw Error("Set RELEASE_ADMIN_TOKEN and use: node scripts/release-mode.mjs <origin> [list|open|lock] [game key version evidence]");
}
const url = new URL("/api/releases/admin", origin);
if (url.protocol !== "https:" && !["localhost","127.0.0.1"].includes(url.hostname)) throw Error("HTTPS required");
const response = await fetch(url, {
  redirect: "error",
  method: action === "list" ? "GET" : "PUT",
  headers: { Authorization: "Bearer " + process.env.RELEASE_ADMIN_TOKEN, "Content-Type": "application/json" },
  body: action === "list" ? undefined : JSON.stringify({ game, key, open: action === "open", version, evidence })
});
if (!response.ok) throw Error("Registry returned " + response.status);
console.log(JSON.stringify(await response.json(), null, 2));
