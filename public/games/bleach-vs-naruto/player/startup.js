// Install before Ruffle starts. Only intercept this game's versioned assets.
window.prepareStartup = async function prepareStartup() {
  const base = new URL(".", location.href);
  const fetchFile = window.fetch.bind(window);
  const status = document.getElementById("progress");
  const manifest = await fetchFile("startup.json", { cache: "no-cache" });
  if (!manifest.ok) {
    status.hidden = true;
    return window.loadGameFiles();
  }
  const { files, images, launch, wasm } = await manifest.json();
  const active = new Map();
  let cache;
  try { cache = await caches.open("naruto-v1"); } catch { /* Storage disabled */ }
  const keys = new Set(Object.values(files).map(([hash]) => new URL("cached/" + hash, base).href));
  if (cache) cache.keys().then(list => Promise.all(list.filter(r => !keys.has(r.url)).map(r => cache.delete(r)))).catch(() => {});
  const sizes = new Map();
  const packs = [...new Set(Object.values(images).map(a => a[0]))];
  const total = [...launch, ...packs, "assets/effect.swf", Object.values(wasm)[0]]
    .reduce((sum, name) => sum + files[name][1], 0);
  function report(name, bytes) {
    if (!name.startsWith("packs/") && name !== "assets/effect.swf") return;
    sizes.set(name, bytes);
    const done = [...sizes.values()].reduce((a, b) => a + b, 0);
    status.textContent = done >= total - 10000 ? "Đang khởi tạo game…" :
      "Đang chuẩn bị game · " + (done / 1e6).toFixed(1) + " / " + (total / 1e6).toFixed(1) + " MB";
  }
  async function download(name) {
    const [hash, length] = files[name];
    const key = new URL("cached/" + hash, base).href;
    const hit = await cache?.match(key).catch(() => null);
    if (hit) {
      const blob = await hit.blob().catch(() => null);
      if (blob?.size === length) { report(name, length); return blob; }
    }
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await fetchFile(new URL(name, base), {
          cache: attempt ? "reload" : "default",
          signal: AbortSignal.timeout?.(180000),
        });
        if (!response.ok) throw Error(name + " HTTP " + response.status);
        const reader = response.body.getReader();
        const chunks = [];
        let size = 0;
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          chunks.push(value);
          size += value.length;
          report(name, size);
        }
        const blob = new Blob(chunks);
        if (size !== length) throw Error("Incomplete " + name);
        if (crypto.subtle) {
          const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
          const actual = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
          if (actual !== hash) throw Error("Invalid " + name);
        }
        if (cache) cache.put(key, new Response(blob)).catch(() => {});
        return blob;
      } catch (error) {
        if (attempt >= 2) throw error;
        await new Promise(resolve => setTimeout(resolve, 700 * (attempt + 1)));
      }
    }
  }
  function get(name) {
    if (!active.has(name)) {
      const pending = download(name);
      active.set(name, pending);
      const release = () => active.delete(name);
      pending.then(() => { if (!name.startsWith("packs/images-")) release(); }, release);
    }
    return active.get(name);
  }
  const boot = Promise.all(launch.map(get)).then(chunks => prepareFightMovie(new Blob(chunks), mode));
  boot.catch(() => {});
  const effect = get("assets/effect.swf");
  effect.catch(() => {});
  let next = 0;
  async function warm() {
    while (next < packs.length) await get(packs[next++]);
  }
  const pictures = Promise.all([warm(), warm()]);
  window.gameSound = async name => files[name] ? URL.createObjectURL((await get(name)).slice(0, undefined, "audio/mpeg")) : name;
  window.fetch = async function(input, init) {
    const req = new Request(input, init);
    if (!req.url.startsWith(base.href) || req.method !== "GET") return fetchFile(input, init);
    const name = decodeURIComponent(new URL(req.url).pathname.slice(base.pathname.length));
    let blob, type = "application/x-shockwave-flash";
    if (name === "launch.swf") blob = await boot;
    else if (wasm[name] && typeof DecompressionStream !== "undefined") {
      const compressed = await get(wasm[name]);
      blob = await new Response(compressed.stream().pipeThrough(new DecompressionStream("gzip"))).blob();
      type = "application/wasm";
    } else if (images[name]) {
      const [pack, offset, length, mime] = images[name];
      blob = (await get(pack)).slice(offset, offset + length);
      type = mime;
    } else if (files[name]) {
      blob = name === "assets/effect.swf" ? await effect : await get(name);
      if (name.endsWith(".xml")) type = "text/xml";
      if (name.endsWith(".png")) type = "image/png";
    } else return fetchFile(input, init);
    const result = new Response(blob, {headers:{"Content-Type":type,"Content-Length":String(blob.size)}});
    Object.defineProperty(result, "url", {value:req.url});
    return result;
  };
  Promise.all([boot, effect, pictures]).then(() => { status.hidden = true; }).catch(() => {
    status.textContent = "Tải game bị gián đoạn. Bấm để thử lại.";
    status.onclick = () => location.reload();
  });
  await boot;
};
