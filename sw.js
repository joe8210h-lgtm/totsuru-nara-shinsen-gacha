/* 凸るなら PWA service worker v779: キャッシュ戦略
   - 版数付き資産（?v=付きJS/CSS/画像/フォント）: キャッシュ優先。
     内容が変われば ?v= が変わり別URLになるため古い実体は返らない。
     JS/CSSはSW版数連動キャッシュ(CACHE)に入れ、SW更新時に旧版を全削除する。
   - HTML: ネットワーク優先（2000ms以内に返れば最新、遅ければキャッシュ。裏の更新はwaitUntilで完了まで保持）。
   - 共有リンク(?s=)遷移・計算API(/api/)・版数なしデータJSON: ネットワーク優先。
     過去リンクを踏んだ時点で最新計算になる前提を守る。
   - 版数なし画像/フォント: キャッシュ優先＋裏で再検証（stale-while-revalidate）。 */
const CACHE = 'totsuru-v921';
const STATIC = 'totsuru-static-v2';
const SHELL = [
  './manifest.webmanifest', './icon.svg', './analytics.js?v=202612291200', './assets/js/update-history.js?v=202612311730',
  './assets/js/simulator-core.js?v=202701030416', './assets/js/sim-next.js?v=202612291200',
  './assets/weak-points.css?v=202612182000',
  './assets/css/core.css?v=202612182000', './assets/css/sim-layout-20270103.css?v=202701030434', './assets/js/sim-layout-20270103.js?v=202701030416', './assets/css/design-system.css?v=202612300230', './assets/css/detail.css?v=202612182000',
  /* タイトル画像は各ページの実URL(?v=680)と一致させる。版数なしURLで先読みすると
     キャッシュキーがずれ、実表示では毎回ネットワーク取得になっていた */
  './data/senpo.json', './assets/site-name.webp?v=680', './assets/top-sumi-e-busho.webp?v=202612182000', './assets/hojo-crest.webp', './assets/header-crest.webp',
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
/* ネットワーク優先: 成功応答をキャッシュへ保存し、失敗時のみキャッシュを返す */
async function networkFirst(e, req) {
  try {
    const pre = e.preloadResponse ? await e.preloadResponse.catch(() => null) : null;
    const res = pre || await fetch(req, { cache: 'no-cache' });
    if (res && res.ok) { const copy = res.clone(); try { const c = await caches.open(CACHE); await c.put(req, copy); } catch (_) {} }
    return res;
  } catch (_) {
    return (await caches.match(req)) || (await caches.match('./')) || Response.error();
  }
}
/* キャッシュ優先: 版数付きURL専用。未キャッシュ時のみネットワーク取得して保存 */
async function cacheFirst(req, cacheName) {
  const c = await caches.open(cacheName);
  /* 先読み(SHELL)はCACHEへ入るため、保存先が違っても全キャッシュから探す */
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) c.put(req, res.clone());
  return res;
}
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  const url = new URL(req.url);
  /* 計算APIはキャッシュしない（トークン・評価結果を古いまま返さない） */
  if (url.pathname.includes('/api/')) { e.respondWith(fetch(req)); return; }
  const isHTML = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  const isShareLink = isHTML && url.searchParams.has('s');
  const versioned = url.searchParams.has('v');
  if (isShareLink) {
    e.respondWith(networkFirst(e, req));
  } else if (isHTML) {
    const network = networkFirst(e, req);
    e.waitUntil(network.catch(() => {}));
    e.respondWith((async () => {
      const cached = await caches.match(req);
      if (!cached) return network;
      const timeout = new Promise((r) => setTimeout(() => r(null), 2000));
      const fast = await Promise.race([network.catch(() => null), timeout]);
      return fast || cached;
    })());
  } else if (versioned && CODE_RE.test(url.pathname)) {
    /* 版数付きJS/CSS/JSON: URLが版を表すためキャッシュ優先で即時表示。
       SW版数更新でCACHEごと破棄されるので旧計算が残らない */
    e.respondWith(cacheFirst(req, CACHE));
  } else if (versioned && STATIC_RE.test(url.pathname)) {
    e.respondWith(cacheFirst(req, STATIC));
  } else if (CODE_RE.test(url.pathname) || url.pathname.includes('/data/')) {
    /* 版数なしコード・データ（senpo.json等）は最新優先 */
    e.respondWith(networkFirst(e, req));
  } else if (STATIC_RE.test(url.pathname)) {
    /* 版数なし画像/フォント: 即時表示しつつ裏で更新（差し替えが次回に反映） */
    e.respondWith((async () => {
      const c = await caches.open(STATIC);
      const hit = await c.match(req);
      const network = fetch(req).then((res) => {
        if (res.ok) c.put(req, res.clone());
        return res;
      });
      if (hit) { e.waitUntil(network.catch(() => {})); return hit; }
      return network;
    })());
  } else {
    e.respondWith(networkFirst(e, req));
  }
});
