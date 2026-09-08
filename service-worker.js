const CACHE = "math-practice-pwa-v1-2-2";
const ASSETS = [
  "./",
  "./index.html",
  "./app.js",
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
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;

  // 生成的 PDF 并不存在于 GitHub 服务器，而是保存在浏览器 Cache Storage。
  // 对同站点 /generated-pdf/ 请求，直接从缓存返回。
  if (new URL(event.request.url).pathname.includes("/generated-pdf/")) {
    event.respondWith(
      caches.match(event.request).then(resp =>
        resp || new Response("PDF not found", {status:404, headers:{"Content-Type":"text/plain; charset=utf-8"}})
      )
    );
    return;
  }

  // 页面优先联网，资源仍可离线缓存；这样 GitHub 更新后更容易及时看到新版本。
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then(resp => {
          const copy = resp.clone();
          caches.open(CACHE).then(cache => cache.put("./index.html", copy));
          return resp;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(hit =>
      hit || fetch(event.request).then(resp => {
        const copy = resp.clone();
        caches.open(CACHE).then(cache => cache.put(event.request, copy));
        return resp;
      })
    )
  );
});
