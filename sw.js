/* 凸るなら PWA service worker v605: 共有リンク・JS/CSS/JSONはネットワーク優先で最新計算を即時反映（オフライン時のみキャッシュ） */
const CACHE = 'totsuru-v605';
const STATIC = 'totsuru-static-v2';
const SHELL = [
  './manifest.webmanifest', './icon.svg', './analytics.js?v=202612181400', './assets/js/update-history.js?v=202612191644',
  './assets/weak-points.css?v=202612182000',
  './assets/css/core.css?v=202612182000', './assets/css/design-system.css?v=202612192154', './assets/css/detail.css?v=202612182000',
  './data/senpo.json', './assets/site-name.webp', './assets/top-sumi-e-busho.webp?v=202612182000', './assets/hojo-crest.webp', './assets/header-crest.webp',
  './assets/fonts/yuji-boku-sub.ttf', './assets/fonts/yuji-mai-sub.woff2'
];
const STATIC_RE = /\.(?:webp|png|jpg|jpeg|gif|svg|woff2?|ttf|ico)(?:\?|$)/;
const CODE_RE = /\.(?:js|css|json|webmanifest)(?:\?|$)/;
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(SHELL.map((u) => c.add(u)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    if (self.registration.navigationPreload) { try { await self.registration.navigationPreload.enable(); } catch (_) {} }
    const ks = await caches.keys();
    await Promise.all(ks.filter((k) => k !== CACHE && k !== STATIC).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  const url = new URL(req.url);
  const isHTML = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  const isShareLink = isHTML && url.searchParams.has('s');
  /* コード・データ・共有リンク遷移はネットワーク優先。
     旧HTMLが残っていても ?v= 付きJSの実体は最新が返るため、
     過去リンクを踏んだ時点で最新計算になる。失敗時のみキャッシュ。 */
  if (isShareLink || CODE_RE.test(req.url) || url.pathname.includes('/data/')) {
    e.respondWith((async () => {
      try {
        const pre = e.preloadResponse ? await e.preloadResponse.catch(() => null) : null;
        const res = pre || await fetch(req, { cache: 'no-cache' });
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      } catch (_) {
        return (await caches.match(req)) || (await caches.match('./')) || Response.error();
      }
    })());
  } else if (isHTML) {
    const network = (async () => {
      const pre = e.preloadResponse ? await e.preloadResponse.catch(() => null) : null;
      const res = pre || await fetch(req, { cache: 'no-cache' });
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    })();
    e.respondWith((async () => {
      const cached = await caches.match(req);
      if (!cached) return network.catch(async () => (await caches.match('./')) || Response.error());
      const timeout = new Promise((r) => setTimeout(() => r(null), 700));
      const fast = await Promise.race([network.catch(() => null), timeout]);
      return fast || cached;
    })());
  } else if (STATIC_RE.test(req.url)) {
    e.respondWith(caches.open(STATIC).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    }));
  } else {
    e.respondWith(caches.match(req).then((r) => r || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    })));
  }
});
