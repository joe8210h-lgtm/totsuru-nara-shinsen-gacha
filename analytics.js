/* Privacy-light analytics v2.
   No cookies or persistent visitor IDs. A random session ID lives only in
   sessionStorage; the server logs a hash of it. Owner/agent devices may
   enroll an exclusion token with ?exclude=TOKEN. The token is stored in
   localStorage, IndexedDB and a first-party cookie (mutual recovery;
   the cookie also bridges browser/PWA storage partitions on the same
   origin where the platform shares it), removed from the URL at
   once, and sent only to the analytics/API endpoints so the server can
   classify the actor. The client never declares its own actor class.
   Arrival is google / x / discord / word-of-mouth / direct / other, kept in
   sessionStorage as shinsen_arrival_class so in-site navigation keeps the
   original arrival class. Query strings themselves are never sent. */
(function () {
  'use strict';
  var TOKEN_KEY = 'shinsen_actor_token_v2';
  var LEGACY_KEY = 'shinsen_self_access';
  var ARRIVAL_KEY = 'shinsen_arrival_class';
  var SESSION_KEY = 'shinsen_session_id_v2';
  var APP_SESSION_KEY = 'shinsen_app_session_sent_v2';
  var SUPPORT_KEY = 'shinsen_support_reach_sent_v2';
  var LAST_VISIT_KEY = 'shinsen_last_visit_v1';
  var VISIT_COUNT_KEY = 'shinsen_visit_count_v1';
  var REVISIT_SESSION_KEY = 'shinsen_revisit_sent_v1';
  var ENDPOINT = 'https://totsuru-nara-shinsen-gacha.vercel.app/api/analytics';
  var token = '';
  var readyResolve = null;
  var ready = new Promise(function (resolve) { readyResolve = resolve; });
  var queue = [];

  function showNotice(text) {
    try {
      var show = function () {
        if (!document.body || document.getElementById('shinsen-self-access-notice')) return;
        var box = document.createElement('div');
        box.id = 'shinsen-self-access-notice';
        box.setAttribute('role', 'status');
        box.textContent = text;
        box.style.cssText = 'position:fixed;left:50%;bottom:calc(86px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:99999;max-width:min(92vw,560px);padding:12px 16px;border:1px solid #d8b45a;border-radius:12px;background:rgba(3,16,48,.96);color:#fff;box-shadow:0 10px 30px rgba(0,0,0,.45);font:700 14px/1.5 system-ui,sans-serif;text-align:center';
        document.body.appendChild(box);
        setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); }, 7000);
      };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show, { once: true });
      else show();
    } catch (e) { /* notice must never break the page */ }
  }

  function validToken(value) {
    return typeof value === 'string' && /^[A-Za-z0-9_-]{32,128}$/.test(value);
  }
  function localToken() {
    try {
      var value = localStorage.getItem(TOKEN_KEY) || '';
      return validToken(value) ? value : '';
    } catch (e) { return ''; }
  }
  function saveLocal(value) {
    try {
      if (value) localStorage.setItem(TOKEN_KEY, value);
      else localStorage.removeItem(TOKEN_KEY);
    } catch (e) {}
    saveCookie(value);
  }
  function cookieToken() {
    try {
      var m = document.cookie.match(/(?:^|;\s*)shinsen_actor_token=([A-Za-z0-9_-]{32,128})/);
      return m && validToken(m[1]) ? m[1] : '';
    } catch (e) { return ''; }
  }
  function saveCookie(value) {
    try {
      var secure = location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = value
        ? 'shinsen_actor_token=' + value + '; Path=/; Max-Age=31536000; SameSite=Lax' + secure
        : 'shinsen_actor_token=; Path=/; Max-Age=0; SameSite=Lax' + secure;
    } catch (e) {}
  }
  function idb(mode, value) {
    return new Promise(function (resolve) {
      var done = false;
      var finish = function (result) { if (!done) { done = true; resolve(result || ''); } };
      try {
        if (!window.indexedDB) { finish(''); return; }
        var timer = setTimeout(function () { finish(''); }, 800);
        var open = indexedDB.open('shinsen-analytics-v2', 1);
        open.onupgradeneeded = function () {
          try { open.result.createObjectStore('kv'); } catch (e) {}
        };
        open.onerror = function () { clearTimeout(timer); finish(''); };
        open.onsuccess = function () {
          try {
            var db = open.result;
            var tx = db.transaction('kv', mode === 'get' ? 'readonly' : 'readwrite');
            var store = tx.objectStore('kv');
            var req = mode === 'get' ? store.get('actor_token')
              : mode === 'delete' ? store.delete('actor_token')
              : store.put(value, 'actor_token');
            req.onsuccess = function () {
              clearTimeout(timer);
              finish(mode === 'get' && validToken(req.result) ? req.result : '');
              try { db.close(); } catch (e) {}
            };
            req.onerror = function () { clearTimeout(timer); finish(''); };
          } catch (e) { clearTimeout(timer); finish(''); }
        };
      } catch (e) { finish(''); }
    });
  }
  function legacySelf() {
    try { return localStorage.getItem(LEGACY_KEY) === '1'; } catch (e) { return false; }
  }
  function randomId() {
    try {
      if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
      var bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      return Array.prototype.map.call(bytes, function (b) {
        return ('0' + b.toString(16)).slice(-2);
      }).join('');
    } catch (e) {
      return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 14);
    }
  }
  function sessionId() {
    try {
      var value = sessionStorage.getItem(SESSION_KEY) || '';
      if (!/^[A-Za-z0-9_-]{16,80}$/.test(value)) {
        value = randomId();
        sessionStorage.setItem(SESSION_KEY, value);
      }
      return value;
    } catch (e) { return randomId(); }
  }
  function displayMode() {
    try {
      if (navigator.standalone === true) return 'app';
      if (window.matchMedia && (
        window.matchMedia('(display-mode: standalone)').matches ||
        window.matchMedia('(display-mode: fullscreen)').matches ||
        window.matchMedia('(display-mode: minimal-ui)').matches ||
        window.matchMedia('(display-mode: window-controls-overlay)').matches
      )) return 'app';
    } catch (e) {}
    return 'browser';
  }
  function pageType() {
    var path = location.pathname || '/';
    if (path === '/' || /\/index\.html$/.test(path) || /\/totsuru-nara-shinsen-(?:busho|gacha)\/?$/.test(path)) {
      if (location.hash.indexOf('#support') === 0) return 'support';
      return location.hash.indexOf('#simulator') === 0 ? 'simulator' : 'top';
    }
    if (/\/ranking\.html$/.test(path)) return 'ranking';
    if (/\/hensei\.html$/.test(path)) return 'hensei';
    if (/\/simulator\.html$/.test(path)) return 'simulator';
    if (/\/senpo\.html$/.test(path) || /\/senpo\/?$/.test(path)) return 'senpo-list';
    if (/\/busho\/?$/.test(path)) return 'busho-list';
    if (/\/busho\/[^/]+\.html$/.test(path)) return 'busho';
    if (/\/senpo\/[^/]+\.html$/.test(path)) return 'senpo';
    if (/\/privacy\.html$/.test(path)) return 'privacy';
    if (/\/battle-report\.html$/.test(path)) return 'battle-report';
    if (/\/404\.html$/.test(path) || document.body && document.body.getAttribute('data-page') === 'not-found') return 'not-found';
    if (/\/hensei\//.test(path)) return 'hensei';
    if (/\/guide-/.test(path)) return 'guide';
    if (/\/shindan\.html$/.test(path)) return 'shindan';
    return 'other';
  }
  function arrivalClass(ref) {
    var via = '';
    try { via = new URLSearchParams(location.search || '').get('via') || ''; } catch (e) {}
    var host = String(ref || '').toLowerCase();
    var cls = '';
    if (via === 'share' || via === 'word-of-mouth') cls = 'word-of-mouth';
    else if (via === 'google' || via === 'x' || via === 'discord') cls = via;
    else if (/^(www\.)?google\.[a-z]{2,}(\.[a-z]{2})?$/.test(host)) cls = 'google';
    else if (host === 'x.com' || host === 'www.x.com' || host === 'twitter.com' ||
             host === 'www.twitter.com' || host === 'mobile.twitter.com' || host === 't.co') cls = 'x';
    else if (host === 'discord.com' || host === 'www.discord.com' || host === 'discordapp.com' ||
             host === 'canary.discord.com' || host === 'ptb.discord.com' || host === 'discord.gg') cls = 'discord';
    else if (host === 'direct' || host === 'joe8210h-lgtm.github.io' ||
             host === 'totsuru-nara-shinsen-gacha.vercel.app' ||
             host === 'totsuru-nara-shinsen-busho.vercel.app') {
      try {
        var saved = sessionStorage.getItem(ARRIVAL_KEY);
        if (['google', 'x', 'discord', 'word-of-mouth', 'direct', 'other'].indexOf(saved) >= 0) cls = saved;
      } catch (e) {}
      if (!cls) cls = 'direct';
    } else cls = 'other';
    try { sessionStorage.setItem(ARRIVAL_KEY, cls); } catch (e) {}
    return cls;
  }
  /* 再訪計測: 端末内に前回訪問日時と訪問回数だけを保存し、区分に変換して
     1セッションに1回だけ送る。個人を特定する識別子は保存も送信もしない。
     actor分類はサーバー側で付くため、owner/agentは集計から除外できる。 */
  var revisit = null;
  var revisitSent = false;
  function computeRevisit() {
    try {
      if (optedOut()) return null;
      if (sessionStorage.getItem(REVISIT_SESSION_KEY) === '1') return null;
      sessionStorage.setItem(REVISIT_SESSION_KEY, '1');
      var now = Date.now();
      var last = parseInt(localStorage.getItem(LAST_VISIT_KEY) || '0', 10) || 0;
      var count = parseInt(localStorage.getItem(VISIT_COUNT_KEY) || '0', 10) || 0;
      var gap;
      if (!last || count < 1) gap = 'first';
      else {
        var days = (now - last) / 86400000;
        gap = days < 1 ? 'lt1d' : days < 3 ? '1to3d' : days < 7 ? '3to7d'
          : days < 30 ? '7to30d' : '30dplus';
      }
      count = Math.min(count + 1, 999);
      localStorage.setItem(LAST_VISIT_KEY, String(now));
      localStorage.setItem(VISIT_COUNT_KEY, String(count));
      return {
        revisit_gap: gap,
        visit_bucket: count === 1 ? '1' : count === 2 ? '2' : count <= 5 ? '3-5' : '6+'
      };
    } catch (e) { return null; }
  }
  function optedOut() {
    try {
      return navigator.doNotTrack === '1' || window.doNotTrack === '1' ||
        !!navigator.globalPrivacyControl;
    } catch (e) { return false; }
  }
  function sendNow(eventName, page, extra) {
    try {
      if (optedOut()) return;
      var source = location.hostname === 'joe8210h-lgtm.github.io' ? 'github-pages'
        : (location.hostname === 'totsuru-nara-shinsen-gacha.vercel.app' || location.hostname === 'totsuru-nara-shinsen-busho.vercel.app') ? 'vercel' : 'other';
      var ref = 'direct';
      if (document.referrer) {
        try { ref = new URL(document.referrer).hostname || 'direct'; } catch (e) { ref = 'direct'; }
      }
      var w = Math.min(screen.width || innerWidth || 0, innerWidth || screen.width || 0);
      var device = w && w < 768 ? 'mobile' : w && w < 1024 ? 'tablet' : 'desktop';
      var payload = {
        v: 2,
        event: eventName,
        event_id: randomId(),
        session_id: sessionId(),
        page: page || pageType(),
        source: source,
        ref: ref,
        arrival: arrivalClass(ref),
        device: device,
        display: eventName === 'install' || eventName === 'app-session' ? 'app' : displayMode(),
        legacy_self: legacySelf()
      };
      if (eventName === 'pageview' && revisit && !revisitSent) {
        revisitSent = true;
        payload.revisit_gap = revisit.revisit_gap;
        payload.visit_bucket = revisit.visit_bucket;
      }
      if (extra) { for (var k in extra) payload[k] = extra[k]; }
      if (token) payload.actor_token = token;
      var body = JSON.stringify(payload);
      if (token) {
        fetch(ENDPOINT, {
          method: 'POST',
          body: body,
          headers: { 'Content-Type': 'text/plain;charset=UTF-8', 'X-Shinsen-Actor-Token': token },
          keepalive: true,
          credentials: 'omit'
        }).catch(function () {});
        return;
      }
      if (navigator.sendBeacon && navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'text/plain;charset=UTF-8' }))) return;
      fetch(ENDPOINT, {
        method: 'POST',
        body: body,
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        keepalive: true,
        credentials: 'omit'
      }).catch(function () {});
    } catch (e) { /* analytics must never break the page */ }
  }
  function send(eventName, page, extra) {
    if (token || readySettled) sendNow(eventName, page, extra);
    else queue.push([eventName, page, extra]);
  }
  var readySettled = false;
  function settle() {
    if (readySettled) return;
    readySettled = true;
    readyResolve(token);
    var pending = queue;
    queue = [];
    pending.forEach(function (item) { sendNow(item[0], item[1], item[2]); });
  }
  function supportReach() {
    try {
      if (sessionStorage.getItem(SUPPORT_KEY) === '1') return;
      sessionStorage.setItem(SUPPORT_KEY, '1');
    } catch (e) {}
    send('support-reach', 'support');
  }

  /* Short-lived signed API token: fetched once per page load (cached in
     sessionStorage until shortly before expiry) and attached to compute
     API calls by the simulator/battle-report scripts. It carries no
     personal data and is bound server-side to this connection. */
  var API_TOKEN_KEY = 'shinsen_api_token_v1';
  var apiTokenCache = '';
  var apiTokenExp = 0;
  var apiTokenPromise = null;
  function cachedApiToken() {
    if (apiTokenCache && Date.now() < apiTokenExp) return apiTokenCache;
    try {
      var raw = JSON.parse(sessionStorage.getItem(API_TOKEN_KEY) || 'null');
      if (raw && raw.token && Date.now() < raw.exp) {
        apiTokenCache = raw.token; apiTokenExp = raw.exp;
        return apiTokenCache;
      }
    } catch (e) {}
    return '';
  }
  function refreshApiToken() {
    if (cachedApiToken()) return Promise.resolve(apiTokenCache);
    if (apiTokenPromise) return apiTokenPromise;
    apiTokenPromise = fetch('https://totsuru-nara-shinsen-gacha.vercel.app/api/token', {
      method: 'GET', credentials: 'omit', cache: 'no-store'
    }).then(function (r) { return r.ok ? r.json() : null; }).then(function (data) {
      apiTokenPromise = null;
      if (data && data.token) {
        apiTokenCache = data.token;
        apiTokenExp = Date.now() + Math.max(30, (data.expiresIn || 300) - 30) * 1000;
        try {
          sessionStorage.setItem(API_TOKEN_KEY,
            JSON.stringify({ token: apiTokenCache, exp: apiTokenExp }));
        } catch (e) {}
      }
      return apiTokenCache;
    }).catch(function () { apiTokenPromise = null; return ''; });
    return apiTokenPromise;
  }
  refreshApiToken();

  window.__shinsenAnalytics = {
    ready: ready,
    token: function () { return token || localToken(); },
    headers: function (base) {
      var headers = base || {};
      var value = token || localToken();
      if (value) headers['X-Shinsen-Actor-Token'] = value;
      return headers;
    },
    track: function (eventName, page, extra) { send(eventName, page, extra); },
    apiToken: function () { var t = cachedApiToken(); if (!t) refreshApiToken(); return t; },
    apiTokenReady: function () { return refreshApiToken(); }
  };

  try {
    var params = new URLSearchParams(location.search || '');
    var exclude = params.get('exclude');
    var selfParam = params.get('self');
    var enrolled = false;
    if (exclude === '0') {
      saveLocal('');
      idb('delete');
      try { localStorage.removeItem(LEGACY_KEY); } catch (e) {}
      showNotice('アクセス除外を解除しました。');
    } else if (validToken(exclude)) {
      token = exclude;
      enrolled = true;
      saveLocal(token);
      idb('put', token);
      showNotice('アクセス除外を設定しました。');
    }
    if (selfParam === '1') {
      try { localStorage.setItem(LEGACY_KEY, '1'); } catch (e) {}
      if (!enrolled) showNotice('自己アクセス除外を設定しました。');
    } else if (selfParam === '0') {
      try { localStorage.removeItem(LEGACY_KEY); } catch (e) {}
      if (exclude === null) showNotice('自己アクセス除外を解除しました。');
    }
    if (exclude !== null || selfParam !== null) {
      params.delete('exclude');
      params.delete('self');
      var query = params.toString();
      try {
        history.replaceState(null, '', location.pathname + (query ? '?' + query : '') + location.hash);
      } catch (e) {}
    }

    if (!token) token = localToken() || cookieToken();
    if (token) {
      saveLocal(token);
      idb('put', token).then(settle);
      setTimeout(settle, 900);
    } else {
      idb('get').then(function (stored) {
        if (stored) {
          token = stored;
          saveLocal(token);
        }
        settle();
      });
      setTimeout(settle, 900);
    }

    if (!optedOut()) {
      revisit = computeRevisit();
      var installSent = false;
      window.addEventListener('appinstalled', function () {
        if (installSent) return;
        installSent = true;
        send('install');
      });
      send('pageview');
      if (displayMode() === 'app') {
        var appSent = false;
        try {
          appSent = sessionStorage.getItem(APP_SESSION_KEY) === '1';
          if (!appSent) sessionStorage.setItem(APP_SESSION_KEY, '1');
        } catch (e) {}
        if (!appSent) send('app-session');
      }
      if (location.hash.indexOf('#support') === 0) supportReach();
      /* シミュレーター到達: 1セッションに1回だけ。編成内容は送らない */
      var simReachSent = false;
      var simReach = function () {
        if (simReachSent) return;
        try {
          if (sessionStorage.getItem('shinsen_sim_reach_sent_v1') === '1') { simReachSent = true; return; }
          sessionStorage.setItem('shinsen_sim_reach_sent_v1', '1');
        } catch (e) {}
        simReachSent = true;
        send('sim-reach', 'simulator');
      };
      if (pageType() === 'simulator') simReach();
      window.addEventListener('hashchange', function () {
        if (location.hash.indexOf('#support') === 0) supportReach();
        if (location.hash.indexOf('#simulator') === 0) simReach();
      });
      document.addEventListener('click', function (event) {
        var target = event.target;
        var button = target && target.closest ? target.closest('#paypay-copy') : null;
        if (button) send('support-copy', 'support');
      }, true);
      /* 404: クエリを除いたパスだけを記録し、壊れたリンクを特定する */
      if (pageType() === 'not-found') {
        send('not-found', 'not-found', { detail_path: (location.pathname || '').slice(0, 160) });
      }
      /* JSエラー: メッセージ・スタック・入力内容は送らず、種別と発生ファイル名だけ集計（上限3件/訪問） */
      var jsErrorCount = 0;
      var jsErrorSeen = {};
      var reportJsError = function (kind, filename) {
        try {
          if (jsErrorCount >= 3) return;
          var file = String(filename || '').split('/').pop().split('?')[0].slice(0, 60);
          var key = kind + '|' + file;
          if (jsErrorSeen[key]) return;
          jsErrorSeen[key] = 1; jsErrorCount++;
          send('js-error', pageType(), { error_kind: kind, error_file: file || 'unknown' });
        } catch (e) {}
      };
      window.addEventListener('error', function (event) {
        var name = event && event.error && event.error.name ? String(event.error.name) : 'Error';
        if (!/^[A-Za-z]{1,40}$/.test(name)) name = 'Error';
        reportJsError(name, event && event.filename);
      });
      window.addEventListener('unhandledrejection', function (event) {
        var name = event && event.reason && event.reason.name ? String(event.reason.name) : 'UnhandledRejection';
        if (!/^[A-Za-z]{1,40}$/.test(name)) name = 'UnhandledRejection';
        reportJsError(name, '');
      });
      /* 検索0件: 入力停止後に0件表示を確認できた場合だけ、語を40文字まで集計（同一語は訪問中1回） */
      var searchTimers = {};
      var searchSeen = {};
      document.addEventListener('input', function (event) {
        var el = event.target;
        if (!el || !el.id || ['senpo-search','sh-search','sim-owned-search','sim-enemy-search'].indexOf(el.id) < 0) return;
        var id = el.id;
        clearTimeout(searchTimers[id]);
        searchTimers[id] = setTimeout(function () {
          try {
            var q = String(el.value || '').trim().replace(/\s+/g, ' ').slice(0, 40);
            if (q.length < 2 || searchSeen[id + '|' + q]) return;
            var zero = false;
            if (id === 'senpo-search') {
              var c = document.getElementById('senpo-count');
              zero = !!c && /^0件/.test(c.textContent || '');
            } else {
              var nodes = document.querySelectorAll('.busho-suggest-none,.sh-note,.sim-owned-empty,.mu-note');
              for (var i = 0; i < nodes.length; i++) {
                var n = nodes[i];
                if (n.offsetParent !== null && /候補がありません|該当する候補がありません/.test(n.textContent || '')) { zero = true; break; }
              }
            }
            if (!zero) return;
            searchSeen[id + '|' + q] = 1;
            send('search-zero', pageType(), { search_term: q, search_box: id });
          } catch (e) {}
        }, 1200);
      }, true);
    } else {
      settle();
    }
  } catch (e) {
    settle();
  }
})();
