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
  let lastUpdate = -Infinity;
  // The engine requests these small files sequentially. Start them together
  // and retain the verified blobs even if Cache Storage is unavailable.
  const config = Object.keys(files).filter(name =>
    /^assets\/config\/[^/]+\.xml$/.test(name) || /^assets\/font\/font1\.(png|xml)$/.test(name));
  const pinned = new Set([...config,...Object.values(images).map(item=>item[0])]);
  // Keep tiny recurring effects, never retain music tracks in this set.
  for (const name of Object.keys(files)) {
    if (name.startsWith("assets/sounds/") && files[name][1] <= 32768) pinned.add(name);
  }
  const packs = [...new Set(Object.values(images).map(a => a[0]))];
  const total = [...launch, ...packs, "assets/effect.swf", Object.values(wasm)[0]]
    .reduce((sum, name) => sum + files[name][1], 0);
  function report(name, bytes) {
    if (!name.startsWith("packs/") && name !== "assets/effect.swf") return;
    sizes.set(name, bytes);
    const now = performance.now();
    if (bytes !== files[name][1] && now-lastUpdate < 100) return;
    lastUpdate = now;
    const done = [...sizes.values()].reduce((a, b) => a + b, 0);
    status.textContent = done >= total - 10000 ? "Đang khởi tạo game…" :
      "Đang chuẩn bị game · " + (done / 1e6).toFixed(1) + " / " + (total / 1e6).toFixed(1) + " MB";
  }
  async function download(name) {
    const [hash, length] = files[name];
    const key = new URL("cached/" + hash, base).href;
    if (cache && launch.includes(name)) {
      try { await window.parent.narutoWarm?.get(hash); } catch { /* standalone player */ }
    }
    const hit = await cache?.match(key).catch(() => null);
    if (hit) {
      const blob = await hit.blob().catch(() => null);
      if (blob?.size === length) { report(name, length); return blob; }
    }
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await fetchFile(new URL(name, base), {
          priority: launch.includes(name) || name.endsWith(".wasm.part") ? "high" :
            name.startsWith("packs/images-") ? "low" : "auto",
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
      const release = () => { if (active.get(name) === pending) active.delete(name); };
      pending.then(() => { if (!pinned.has(name)) release(); }, release);
    }
    return active.get(name);
  }
  const definitions = new Map();
  for (const name of config) {
    get(name).then(async blob => {
      const key = name.split("/").pop().split(".")[0];
      if (!["fighter","assist","map"].includes(key)) return;
      const xml = new DOMParser().parseFromString(await blob.text(), "application/xml");
      const paths = new Map();
      for (const node of xml.querySelectorAll("[id]")) {
        const path = node.querySelector("file")?.getAttribute("url");
        if (path && Object.hasOwn(files,path)) paths.set(node.getAttribute("id"),path);
      }
      definitions.set(key,paths);
    }).catch(()=>{});
  }
  // Both confirmed selections refer to the same config ids on both seats.
  // Do not fetch anything just because the cursor passes over a portrait.
  const chosen = new Set();
  window.prepareSelection = packet => {
    if (packet[0]!=="SELECT") return;
    function stage(kind,id) {
      const file = definitions.get(kind)?.get(id);
      if (!file || chosen.has(file) || chosen.size>=9) return;
      chosen.add(file);
      pinned.add(file);
      get(file).catch(()=>{ if (!active.has(file)) { chosen.delete(file); pinned.delete(file); } });
    }
    if (packet[1]===1 && Array.isArray(packet[2])) {
      for(const id of packet[2]) stage(packet[2].length===1?"assist":"fighter",id);
    } else if(packet[1]===3) {
      for(const i of [2,3,4,6,7,8]) stage("fighter",packet[i]);
      for(const i of [5,9]) stage("assist",packet[i]);
      stage("map",packet[10]);
    }
  };
  window.releaseSelection = () => {
    for (const file of chosen) { pinned.delete(file); active.delete(file); }
    chosen.clear();
  };
  const assemble = () => Promise.all(launch.map(get)).then(chunks => prepareFightMovie(new Blob(chunks), mode));
  let boot = assemble();
  boot.catch(() => {});
  let effect = get("assets/effect.swf");
  effect.catch(() => {});
  // Share one read per pack instead of sending hundreds of blob slices
  // through the browser blob store. Drop the buffer after its last image.
  const remaining = new Map(packs.map(pack => [pack,new Set()]));
  for (const [name,[pack]] of Object.entries(images)) remaining.get(pack).add(name);
  const buffers = new Map();
  function readPack(pack) {
    if (!buffers.has(pack)) {
      const bytes = get(pack).then(blob=>blob.arrayBuffer()).then(data=>new Uint8Array(data));
      buffers.set(pack,bytes);
      bytes.finally(()=>{
        active.delete(pack);
        pinned.delete(pack);
      }).catch(()=>buffers.delete(pack));
    }
    return buffers.get(pack);
  }
  let next = 0;
  async function warm() {
    while (next < packs.length) await readPack(packs[next++]);
  }
  const pictures = Promise.all([warm(), warm()]);
  window.gameSound = async name => files[name] ? URL.createObjectURL((await get(name)).slice(0, undefined, "audio/mpeg")) : name;
  window.fetch = async function(input, init) {
    const req = new Request(input, init);
    if (!req.url.startsWith(base.href) || req.method !== "GET") return fetchFile(input, init);
    const name = decodeURIComponent(new URL(req.url).pathname.slice(base.pathname.length));
    let blob, type = "application/x-shockwave-flash";
    if (name === "launch.swf") {
      blob = await (boot ??= assemble());
      boot = null;
    }
    else if (wasm[name] && typeof DecompressionStream !== "undefined") {
      const compressed = await get(wasm[name]);
      blob = await new Response(compressed.stream().pipeThrough(new DecompressionStream("gzip"))).blob();
      type = "application/wasm";
    } else if (images[name]) {
      const [pack, offset, length, mime] = images[name];
      blob = (await readPack(pack)).subarray(offset, offset + length);
      const pending = remaining.get(pack);
      pending.delete(name);
      if (!pending.size) buffers.delete(pack);
      type = mime;
    } else if (files[name]) {
      blob = name === "assets/effect.swf" && effect ? await effect : await get(name);
      if (name === "assets/effect.swf") effect = null;
      if (name.endsWith(".xml")) type = "text/xml";
      if (name.endsWith(".png")) type = "image/png";
    } else return fetchFile(input, init);
    const result = new Response(blob, {headers:{"Content-Type":type,"Content-Length":String(blob.size ?? blob.byteLength)}});
    Object.defineProperty(result, "url", {value:req.url});
    return result;
  };
  Promise.all([boot, effect, pictures]).then(() => { status.hidden = true; }).catch(() => {
    status.textContent = "Tải game bị gián đoạn. Bấm để thử lại.";
    status.onclick = () => location.reload();
  });
  // Let Ruffle download and compile its selected WASM variant while the
  // launch movie is in flight. The launch.swf fetch above still awaits boot.
};
