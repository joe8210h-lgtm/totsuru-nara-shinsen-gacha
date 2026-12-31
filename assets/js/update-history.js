/* ヘッダー「更新情報」ボタン＋下シートで更新情報表示（2026-12-19）
   データはトップ（index.html）の .top-update-history をそのまま取得して表示する単一管理。
   未読判定: 最新日付 > 端末保存の既読日なら赤点、開いたら既読保存して消す。
   配置: スマホ（760px以下）は全ページに表示し、PCは全ページ非表示
   （2026-12-19 J指示。PCトップには更新履歴自体があるためボタン不要。
   表示条件は design-system.css の761px以上非表示と対で管理する）。
   NEW表示: 最新日付（当日分）の更新項目の文章末尾に赤文字NEWを付け、
   新しい日付の更新が追加されたら前回分を外して付け替える（2026-12-20 J指示）。 */
(function () {
  'use strict';
  var SEEN_KEY = 'totsuru-update-seen-date';
  /* 前回訪問以降の更新強調（常連向け）: 前回訪問日を端末内だけに保存し、
     それより新しい日付の更新行に「前回以降」印を付ける。個人特定なし。
     同一セッション内は初回に読んだ前回日を保持し、次回訪問から更新される。 */
  var LAST_VISIT_KEY = 'totsuru-last-visit-date';
  var prevVisitDate = (function () {
    try {
      var s = sessionStorage.getItem(LAST_VISIT_KEY);
      if (s !== null) return s;
      var prev = localStorage.getItem(LAST_VISIT_KEY) || '';
      var today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
      sessionStorage.setItem(LAST_VISIT_KEY, prev);
      localStorage.setItem(LAST_VISIT_KEY, today);
      return prev;
    } catch (e) { return ''; }
  })();
  function rootUrl() {
    var s = document.currentScript && document.currentScript.src || '';
    var m = s.match(/^(.*\/)assets\/js\/update-history\.js/);
    return m ? m[1] : './';
  }
  var ROOT = rootUrl();
  var latestDate = null;
  var listHtml = null;
  var loadPromise = null;


  /* 最新日付のグループに属する更新行だけ、文章末尾に赤文字NEWを付ける。
     新しい日付が追加されれば最新日付が変わり、前回分のNEWは自動で外れる。 */
  function markNew(ul) {
    if (!ul) return;
    var latest = '';
    var heads = ul.querySelectorAll('li.update-group-head time[datetime]');
    for (var i = 0; i < heads.length; i++) {
      var d = heads[i].getAttribute('datetime');
      if (d > latest) latest = d;
    }
    var current = '';
    var items = ul.children;
    for (var j = 0; j < items.length; j++) {
      var li = items[j];
      if (li.classList.contains('update-group-head')) {
        var t = li.querySelector('time[datetime]');
        current = t ? t.getAttribute('datetime') : '';
        continue;
      }
      if (!li.classList.contains('update-row-update')) continue;
      var text = li.querySelector('.update-text');
      if (!text) continue;
      var badge = text.querySelector('.update-new');
      if (current === latest) {
        if (!badge) {
          badge = ul.ownerDocument.createElement('span');
          badge.className = 'update-new';
          badge.textContent = 'NEW';
          text.appendChild(ul.ownerDocument.createTextNode(' '));
          text.appendChild(badge);
        }
      } else if (badge) {
        badge.remove();
      }
      var since = text.querySelector('.update-since-last');
      if (prevVisitDate && current > prevVisitDate) {
        li.classList.add('update-since-last-row');
        if (!since) {
          since = ul.ownerDocument.createElement('span');
          since.className = 'update-since-last';
          since.textContent = '前回以降';
          text.appendChild(ul.ownerDocument.createTextNode(' '));
          text.appendChild(since);
        }
      } else if (since) {
        since.remove();
        li.classList.remove('update-since-last-row');
      }
    }
  }
  function parseHistory(html) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var sec = doc.querySelector('.top-update-history');
    if (!sec) return false;
    var ul = sec.querySelector(':scope > ul');
    var time = sec.querySelector('time[datetime]');
    if (!ul || !time) return false;
    markNew(ul);
    listHtml = ul.innerHTML;
    latestDate = time.getAttribute('datetime');
    return true;
  }
  function load() {
    if (loadPromise) return loadPromise;
    var local = document.querySelector('.top-update-history > ul');
    if (local) {
      markNew(local);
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

  function buttonVisible() {
    return window.innerWidth <= 760;
  }

  function init() {
    markNew(document.querySelector('.top-update-history > ul'));
    var header = document.querySelector('header.site-header');
    if (!header || document.querySelector('.uh-btn')) return;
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
       '<div class="uh-sheet-head"><span class="uh-sheet-title">更新情報<span class="scoring-date">2026-12-31</span></span><details class="update-score-details scoring-head-details"><summary class="update-score-summary"><span class="update-text">武将スコアリング <span class="update-score-count">26名</span></span></summary><ul class="update-score-list"><li class="update-row update-row-score update-plus"><span class="update-name">上杉謙信</span><span class="update-range"><span class="update-before">9.2</span><span class="update-arrow">→</span><span class="update-after">9.3</span></span><span class="update-pill update-pill-plus">▲0.1</span></li><li class="update-row update-row-score update-plus"><span class="update-name">織田信長</span><span class="update-range"><span class="update-before">9.0</span><span class="update-arrow">→</span><span class="update-after">9.3</span></span><span class="update-pill update-pill-plus">▲0.3</span></li><li class="update-row update-row-score update-minus"><span class="update-name">足利義輝</span><span class="update-range"><span class="update-before">9.5</span><span class="update-arrow">→</span><span class="update-after">9.2</span></span><span class="update-pill update-pill-minus">▼0.3</span></li><li class="update-row update-row-score update-minus"><span class="update-name">福島正則</span><span class="update-range"><span class="update-before">9.2</span><span class="update-arrow">→</span><span class="update-after">9.0</span></span><span class="update-pill update-pill-minus">▼0.2</span></li><li class="update-row update-row-score update-plus"><span class="update-name">宇佐美定満</span><span class="update-range"><span class="update-before">8.8</span><span class="update-arrow">→</span><span class="update-after">9.0</span></span><span class="update-pill update-pill-plus">▲0.2</span></li><li class="update-row update-row-score update-plus"><span class="update-name">佐々成政</span><span class="update-range"><span class="update-before">8.6</span><span class="update-arrow">→</span><span class="update-after">8.8</span></span><span class="update-pill update-pill-plus">▲0.2</span></li><li class="update-row update-row-score update-plus"><span class="update-name">高橋紹運</span><span class="update-range"><span class="update-before">8.5</span><span class="update-arrow">→</span><span class="update-after">8.7</span></span><span class="update-pill update-pill-plus">▲0.2</span></li><li class="update-row update-row-score update-minus"><span class="update-name">榊原康政</span><span class="update-range"><span class="update-before">8.9</span><span class="update-arrow">→</span><span class="update-after">8.6</span></span><span class="update-pill update-pill-minus">▼0.3</span></li><li class="update-row update-row-score update-plus"><span class="update-name">長野業正</span><span class="update-range"><span class="update-before">8.4</span><span class="update-arrow">→</span><span class="update-after">8.6</span></span><span class="update-pill update-pill-plus">▲0.2</span></li><li class="update-row update-row-score update-plus"><span class="update-name">飯富虎昌</span><span class="update-range"><span class="update-before">8.3</span><span class="update-arrow">→</span><span class="update-after">8.6</span></span><span class="update-pill update-pill-plus">▲0.3</span></li><li class="update-row update-row-score update-minus"><span class="update-name">妻木熙子</span><span class="update-range"><span class="update-before">8.7</span><span class="update-arrow">→</span><span class="update-after">8.4</span></span><span class="update-pill update-pill-minus">▼0.3</span></li><li class="update-row update-row-score update-minus"><span class="update-name">お市</span><span class="update-range"><span class="update-before">8.3</span><span class="update-arrow">→</span><span class="update-after">8.1</span></span><span class="update-pill update-pill-minus">▼0.2</span></li><li class="update-row update-row-score update-minus"><span class="update-name">松平信康</span><span class="update-range"><span class="update-before">7.8</span><span class="update-arrow">→</span><span class="update-after">7.6</span></span><span class="update-pill update-pill-minus">▼0.2</span></li><li class="update-row update-row-score update-plus"><span class="update-name">里見義堯</span><span class="update-range"><span class="update-before">7.3</span><span class="update-arrow">→</span><span class="update-after">7.6</span></span><span class="update-pill update-pill-plus">▲0.3</span></li><li class="update-row update-row-score update-minus"><span class="update-name">相良義陽</span><span class="update-range"><span class="update-before">7.6</span><span class="update-arrow">→</span><span class="update-after">7.4</span></span><span class="update-pill update-pill-minus">▼0.2</span></li><li class="update-row update-row-score update-minus"><span class="update-name">高力清長</span><span class="update-range"><span class="update-before">7.6</span><span class="update-arrow">→</span><span class="update-after">7.4</span></span><span class="update-pill update-pill-minus">▼0.2</span></li><li class="update-row update-row-score update-minus"><span class="update-name">宮部継潤</span><span class="update-range"><span class="update-before">7.5</span><span class="update-arrow">→</span><span class="update-after">7.3</span></span><span class="update-pill update-pill-minus">▼0.2</span></li><li class="update-row update-row-score update-minus"><span class="update-name">森可成</span><span class="update-range"><span class="update-before">7.5</span><span class="update-arrow">→</span><span class="update-after">7.3</span></span><span class="update-pill update-pill-minus">▼0.2</span></li><li class="update-row update-row-score update-minus"><span class="update-name">蜂須賀小六</span><span class="update-range"><span class="update-before">7.4</span><span class="update-arrow">→</span><span class="update-after">7.2</span></span><span class="update-pill update-pill-minus">▼0.2</span></li><li class="update-row update-row-score update-minus"><span class="update-name">原虎胤</span><span class="update-range"><span class="update-before">7.3</span><span class="update-arrow">→</span><span class="update-after">7.1</span></span><span class="update-pill update-pill-minus">▼0.2</span></li><li class="update-row update-row-score update-minus"><span class="update-name">可児才蔵</span><span class="update-range"><span class="update-before">7.2</span><span class="update-arrow">→</span><span class="update-after">7.0</span></span><span class="update-pill update-pill-minus">▼0.2</span></li><li class="update-row update-row-score update-minus"><span class="update-name">大久保長安</span><span class="update-range"><span class="update-before">7.2</span><span class="update-arrow">→</span><span class="update-after">7.0</span></span><span class="update-pill update-pill-minus">▼0.2</span></li><li class="update-row update-row-score update-minus"><span class="update-name">安東愛季</span><span class="update-range"><span class="update-before">7.2</span><span class="update-arrow">→</span><span class="update-after">7.0</span></span><span class="update-pill update-pill-minus">▼0.2</span></li><li class="update-row update-row-score update-minus"><span class="update-name">岡部元信</span><span class="update-range"><span class="update-before">7.2</span><span class="update-arrow">→</span><span class="update-after">7.0</span></span><span class="update-pill update-pill-minus">▼0.2</span></li><li class="update-row update-row-score update-plus"><span class="update-name">荒木村重</span><span class="update-range"><span class="update-before">5.8</span><span class="update-arrow">→</span><span class="update-after">6.0</span></span><span class="update-pill update-pill-plus">▲0.2</span></li><li class="update-row update-row-score update-plus"><span class="update-name">千坂景親</span><span class="update-range"><span class="update-before">5.6</span><span class="update-arrow">→</span><span class="update-after">5.9</span></span><span class="update-pill update-pill-plus">▲0.3</span></li></ul></details>' +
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
       PCではボタン非表示なので、トップ取得もしない（スマホ幅へ変わって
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
