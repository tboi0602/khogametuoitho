// Keep every static asset below the hosting limit while presenting complete SWFs to Ruffle.
window.loadGameFiles = async function loadGameFiles(onProgress) {
  const base = new URL('.', location.href);
  const response = await fetch(new URL('parts.json', base));
  if (!response.ok) throw new Error('Missing asset manifest');
  const parts = new Map(Object.entries(await response.json()).map(([name, sizes]) => [new URL(name, base).href, sizes]));
  const fetchFile = window.fetch.bind(window);
  // Ruffle requests all portrait PNGs during startup. Slice them from a single
  // immutable archive, falling back to the originals on a cache or network error.
  const portraitRoot = new URL("assets/face/", base).href;
  const portraits = fetchFile(new URL("portraits.json", base), {cache:"no-cache"})
    .then(async manifest => {
      if (!manifest.ok) return null;
      const { file, size, entries } = await manifest.json();
      if (!/^portraits-[a-f0-9]{16}[.]bin$/.test(file)) return null;
      const response = await fetchFile(new URL(file, base), {priority:"low"});
      if (!response.ok) return null;
      const pack = await response.blob();
      return pack.size === size ? { entries, pack } : null;
    }).catch(() => null);
  // Finish downloading before starting Ruffle so its request for the entry
  // movie resolves immediately, even over slow connections.
  const prepared = new Map();
  async function assemble(url) {
    const [count, size] = parts.get(url);
    let loaded = 0;
    const chunks = await Promise.all(Array.from({length:count}, async (_, i) => {
      const part = await fetchFile(url + ".part" + i);
      if (!part.ok) throw new Error("Missing asset part " + i);
      if (!part.body?.pipeThrough || !window.TransformStream) return part.blob();
      const stream = part.body.pipeThrough(new TransformStream({
        transform(chunk, controller) {
          loaded += chunk.byteLength;
          onProgress?.(loaded, size);
          controller.enqueue(chunk);
        }
      }));
      return new Response(stream).blob();
    }));
    const blob = new Blob(chunks, {type:"application/x-shockwave-flash"});
    if (blob.size !== size) throw new Error("Incomplete game file");
    return blob;
  }
  const entry = new URL("launch.swf", base).href;
  if (parts.has(entry)) prepared.set(entry, await prepareFightMovie(await assemble(entry), new URL(location.href).searchParams.get("mode")));
  window.fetch = async function(input, init) {
    const request = new Request(input, init);
    if (request.method === "GET" && request.url.startsWith(portraitRoot) && request.url.endsWith(".png")) {
      const archive = await portraits;
      const name = decodeURIComponent(new URL(request.url).pathname.split("/").pop());
      const entry = archive?.entries[name];
      if (entry) {
        const [offset, length] = entry;
        const data = archive.pack.slice(offset, offset + length, "image/png");
        const result = new Response(data, {headers:{"Content-Type":data.type,"Content-Length":String(length)}});
        Object.defineProperty(result, "url", {value:request.url});
        return result;
      }
    }
    if (request.method !== "GET" || !parts.has(request.url)) return fetchFile(input, init);
    const blob = prepared.get(request.url) ?? await assemble(request.url);
    prepared.delete(request.url);
    const result = new Response(blob, {headers:{'Content-Type':blob.type,'Content-Length':String(blob.size)}});
    Object.defineProperty(result, 'url', {value:request.url});
    return result;
  };
};
