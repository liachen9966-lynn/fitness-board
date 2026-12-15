// 肌力与塑形看板 · 离线优先 Service Worker
// 策略：静态资源 Cache-First + 后台静默更新（3.5s 超时），确保健身房弱网/断网/未开 VPN 也能 0 秒秒开。

const CACHE_NAME = "stacy-sims-fitness-v2-4";
const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./styles.css",
  "./data.js",
  "./animations.js",
  "./app.js",
  "./manifest.webmanifest",
  "./icon-180.png",
  "./icon-512.png"
];

function fetchWithTimeout(req, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(req, { cache: "no-cache", signal: controller.signal }).finally(() => {
    clearTimeout(timer);
  });
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // API 接口绝不走静态缓存，由前端逻辑负责 3s 超时与离线队列
  if (url.pathname.includes("/api/")) return;

  // 页面导航与核心静态文件：缓存优先 + 后台静默刷新
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cacheKey = req.mode === "navigate" ? "./index.html" : req;
      const cached = (await cache.match(cacheKey)) || (await cache.match("./"));

      const bgRefresh = fetchWithTimeout(req, 3500)
        .then((res) => {
          if (res && res.ok && res.type === "basic") {
            cache.put(cacheKey, res.clone());
            if (req.mode === "navigate") {
              cache.put("./", res.clone());
            }
          }
          return res;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(bgRefresh);
        return cached;
      }

      const fresh = await bgRefresh;
      if (fresh) return fresh;

      return new Response("离线缓存尚未就绪，请先联网打开一次。", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" }
      });
    })
  );
});
