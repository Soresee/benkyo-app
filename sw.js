// オフラインで動かすための仕組み（一度開くと全部iPadに保存される）
const CACHE = "benkyo-v1.6b";
const FILES = ["./", "index.html", "data.js", "gen.js", "school.js", "math.js", "reading.js", "reading.json", "app.js", "config.js", "sync.js", "vendor/firebase-app-compat.js", "vendor/firebase-auth-compat.js", "vendor/firebase-database-compat.js", "manifest.json", "icon-180.png", "icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// まず保存済みを使い、ネットがあれば裏で最新に更新
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  if (e.request.url.includes("version.json")) return; // 版の確認はいつもネットから
  // 読書リストは「ネット優先」（新しい記事がすぐ出るように）
  if (e.request.url.includes("reading.json")) {
    e.respondWith(fetch(e.request).then((res) => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then((ca) => ca.put("reading.json", c)); } return res; })
      .catch(() => caches.match("reading.json")));
    return;
  }
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => {
      const net = fetch(e.request, { cache: "no-cache" }).then((res) => {
        if (res && res.ok) caches.open(CACHE).then((c) => c.put(e.request, res.clone()));
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
