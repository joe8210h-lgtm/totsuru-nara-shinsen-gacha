/* ヘッダー「更新情報」ボタン＋下シートで更新情報表示（2026-12-19）
   データはトップ（index.html）の .top-update-history をそのまま取得して表示する単一管理。
   未読判定: 最新日付 > 端末保存の既読日なら赤点、開いたら既読保存して消す。
   配置: スマホ（760px以下）は全ページ、PCはトップのみ表示する
   （PCはトップページに更新履歴があるため他ページでは出さない。表示条件は
   design-system.css の body.uh-top 判定と対で管理する）。 */
(function () {
  'use strict';
  var SEEN_KEY = 'totsuru-update-seen-date';
  function rootUrl() {
    var s = document.currentScript && document.currentScript.src || '';
    var m = s.match(/^(.*\/)assets\/js\/update-history\.js/);
    return m ? m[1] : './';
  }
  var ROOT = rootUrl();
  var latestDate = null;
  var listHtml = null;
  var loadPromise = null;

  function parseHistory(html) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var sec = doc.querySelector('.top-update-history');
    if (!sec) return false;
    var ul = sec.querySelector('ul');
    var time = sec.querySelector('time[datetime]');
    if (!ul || !time) return false;
    listHtml = ul.innerHTML;
    latestDate = time.getAttribute('datetime');
    return true;
  }
  function load() {
    if (loadPromise) return loadPromise;
    var local = document.querySelector('.top-update-history ul');
    if (local) {
      var t = document.querySelector('.top-update-history time[datetime]');
      listHtml = local.innerHTML;
      latestDate = t ? t.getAttribute('datetime') : null;
      loadPromise = Promise.resolve(!!latestDate);
      return loadPromise;
    }
    loadPromise = fetch(ROOT + 'index.html', { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.text() : Promise.reject(new Error(r.status)); })
      .then(parseHistory)
      .catch(function () { return false; });
    return loadPromise;
  }
  function seenDate() {
    try { return localStorage.getItem(SEEN_KEY) || ''; } catch (e) { return ''; }
  }
  function markSeen() {
    if (!latestDate) return;
    try { localStorage.setItem(SEEN_KEY, latestDate); } catch (e) {}
  }

  function isTopPage() {
    var path = location.pathname || '/';
    return /\/$/.test(path) || /\/index\.html$/.test(path);
  }
  function buttonVisible() {
    return isTopPage() || window.innerWidth <= 760;
  }

  function init() {
    var header = document.querySelector('header.site-header');
    if (!header || document.querySelector('.uh-btn')) return;
    if (isTopPage()) document.body.classList.add('uh-top');
    header.classList.add('uh-host');
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'uh-btn';
    btn.setAttribute('aria-label', '更新情報を開く');
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.innerHTML = '更新情報<span class="uh-dot" hidden></span>';
    header.appendChild(btn);

    var overlay = document.createElement('div');
    overlay.className = 'uh-overlay';
    overlay.hidden = true;
    overlay.innerHTML =
      '<div class="uh-sheet" role="dialog" aria-modal="true" aria-label="更新情報">' +
      '<div class="uh-sheet-head"><span class="uh-sheet-title">更新情報</span>' +
      '<button type="button" class="uh-close" aria-label="閉じる">×</button></div>' +
      '<ul class="uh-list" tabindex="0" aria-label="更新情報（スクロールで過去へ遡れます）"></ul></div>';
    document.body.appendChild(overlay);
    var list = overlay.querySelector('.uh-list');
    var closeBtn = overlay.querySelector('.uh-close');

    function refreshDot() {
      var dot = btn.querySelector('.uh-dot');
      dot.hidden = !(latestDate && seenDate() < latestDate);
    }
    function open() {
      overlay.hidden = false;
      document.body.classList.add('uh-open');
      list.innerHTML = listHtml || '<li class="uh-loading">読み込み中…</li>';
      load().then(function (ok) {
        list.innerHTML = ok && listHtml ? listHtml : '<li class="uh-loading">更新情報を取得できませんでした</li>';
        markSeen();
        refreshDot();
      });
      closeBtn.focus();
    }
    function close() {
      overlay.hidden = true;
      document.body.classList.remove('uh-open');
      btn.focus();
    }
    btn.addEventListener('click', open);
    closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !overlay.hidden) close();
    });
    /* 未読の赤点判定のため、表示を邪魔しないタイミングで最新日付だけ確認する。
       PCのトップ以外ではボタン非表示なので、トップ取得もしない（幅が変わって
       表示されるようになったら、その時点で確認する）。 */
    var dotLoadStarted = false;
    function ensureDotLoad() {
      if (dotLoadStarted || !buttonVisible()) return;
      dotLoadStarted = true;
      var idle = window.requestIdleCallback || function (fn) { setTimeout(fn, 800); };
      idle(function () { load().then(refreshDot); });
    }
    ensureDotLoad();
    window.addEventListener('resize', ensureDotLoad);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
