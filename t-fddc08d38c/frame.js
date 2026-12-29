// The speed benchmark (web/bench/): the first script in each scene's page. It hands the page the engine the scene before it
// already fetched and compiled, counts the shaders being made, and notes when each picture is drawn. Opened on its own (no
// benchmark around it: web/test/bench.mjs) it only finds the shared files.
(() => {
  // a file several scenes have is on the server once (build_bench.py: shared/)
  const from_server = window.fetch, shared = window.bench_shared ?? {};
  // (asked for with the game's version behind it, ?v=: a shared file's name has its content's own)
  window.fetch = (u, o) => from_server.call(window, typeof u === 'string' && shared[u.replace(/^\.\//, '').replace(/\?v=\w*$/, '')] || u, o);
  let host = null;
  try { host = window.parent !== window ? window.parent.plankton_bench : null; } catch { /* another site's page around it */ }
  if (!host) return;
  const b = window.bench = { asked: 0, made: 0, last_made: performance.now(), pictures: [], errors: [], lost: '' };

  // ---- one engine for all scenes: the file is fetched once and compiled once, every scene starts it fresh
  const is_engine = (u) => /plankton_engine[^/]*\.wasm/.test(String(u?.url ?? u));
  const fetch_now = window.fetch;
  window.fetch = async (u, o) => {
    // (a stand-in: with the engine compiled already its bytes are never read, below)
    if (is_engine(u) && host.module) return new Response(new Uint8Array(1), { headers: { 'Content-Type': 'application/wasm' } });
    return fetch_now.call(window, u, o);
  };
  const now = WebAssembly.instantiate, stream = WebAssembly.instantiateStreaming, compile = WebAssembly.compileStreaming;
  const start = async (make, imports) => {
    host.module ??= await make();
    return { module: host.module, instance: await now.call(WebAssembly, host.module, imports) };
  };
  if (stream) WebAssembly.instantiateStreaming = (r, imports) => start(() => compile.call(WebAssembly, r), imports);
  WebAssembly.instantiate = (x, imports) => x instanceof ArrayBuffer || ArrayBuffer.isView(x) ? start(() => WebAssembly.compile(x), imports) : now.call(WebAssembly, x, imports);

  // ---- shaders asked for and made: a scene is measured when none is left
  const G = window.GPUDevice?.prototype;
  if (G) for (const k of ['createRenderPipeline', 'createComputePipeline']) {
    const sync = G[k], later = G[k + 'Async'];
    G[k] = function (d) { b.asked++; b.made++; b.last_made = performance.now(); return sync.call(this, d); };
    if (later) G[k + 'Async'] = function (d) {
      b.asked++;
      const p = later.call(this, d), end = () => { b.made++; b.last_made = performance.now(); };
      p.then(end, end);
      return p;
    };
  }
  // ---- a picture: the engine asks its canvas for the next one once a picture
  const C = window.GPUCanvasContext?.prototype;
  if (C) {
    const next = C.getCurrentTexture;
    C.getCurrentTexture = function () { b.pictures.push(performance.now()); return next.call(this); };
  }
  addEventListener('error', (e) => b.errors.push(e.message));
  addEventListener('unhandledrejection', (e) => b.errors.push(String(e.reason?.message ?? e.reason)));
})();
