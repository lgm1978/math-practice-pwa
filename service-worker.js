const CACHE = "math-practice-pwa-v1-3-0";
const PDF_CACHE = "math-practice-generated-pdf-v1";
const ASSETS = [
  "./",
  "./index.html",
  "./app.js?v=1.3.0",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(key => key.startsWith("math-practice-pwa-v") && key !== CACHE)
        .map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;

  // 生成的 PDF 并不存在于 GitHub 服务器，而是保存在浏览器 Cache Storage。
  // 对同站点 /generated-pdf/ 请求，直接从缓存返回。
  const pdfBase = new URL("./generated-pdf/", self.registration.scope).href;
  if (event.request.url.startsWith(pdfBase)) {
    const pdfUrl = new URL(event.request.url);
    const download = pdfUrl.searchParams.get("download") === "1";
    pdfUrl.search = "";
    event.respondWith(caches.match(pdfUrl.href, {cacheName: PDF_CACHE}).then(resp => {
      if (!resp) {
        return new Response("PDF not found", {status:404, headers:{"Content-Type":"text/plain; charset=utf-8"}});
      }
      if (!download) return resp;
      const headers = new Headers(resp.headers);
      const disposition = headers.get("Content-Disposition");
      headers.set("Content-Disposition", disposition.replace(/^inline/, "attachment"));
      return new Response(resp.body, {headers});
    }));
    return;
  }

  // 页面优先联网，资源仍可离线缓存；这样 GitHub 更新后更容易及时看到新版本。
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then(resp => {
          if (resp.ok && resp.url === self.registration.scope) {
            const copy = resp.clone();
            caches.open(CACHE).then(cache => cache.put("./index.html", copy)).catch(() => {});
          }
          return resp;
        })
        .catch(() => caches.match("./index.html", {cacheName: CACHE}))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request, {cacheName: CACHE}).then(hit =>
      hit || fetch(event.request).then(resp => {
        const copy = resp.clone();
        caches.open(CACHE).then(cache => cache.put(event.request, copy));
        return resp;
      })
    )
  );
});
