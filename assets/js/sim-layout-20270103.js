/* 戦闘シミュ新レイアウト組み上げ（2027-01-03切り替え）
   既存DOMノードを移動して配置だけを組み替える。id・イベント・計算経路は
   既存のまま維持し、接続項目を壊さない。 */
(function () {
  'use strict';
  var done = false;
  window.__simLayoutLoaded = true;
  (function () {
    var KEY = 'sim-preview-20270103', WANT = 3996412718;
    function hashOf(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
    try {
      var m = (location.search + location.hash).match(/preview=([A-Za-z0-9]+)/);
      if (m && hashOf(m[1]) === WANT) localStorage.setItem(KEY, String(WANT));
      if (localStorage.getItem(KEY) === String(WANT)) {
        document.documentElement.dataset.preview = '1';
        if (location.hash.indexOf('#preview=') === 0) location.hash = 'simulator';
        if (location.search.indexOf('preview=') >= 0) history.replaceState(null, '', location.pathname + '#simulator');
      }
    } catch (e) {}
  })();
  function $(s, r) { return (r || document).querySelector(s); }
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function ready() {
    return document.documentElement.dataset.view === 'simulator'
      && document.querySelectorAll('#sim-grid .sim-slot').length === 3
      && $('#sim-extra-panel') && $('#sim-battlelog') && $('.sim-trials-block')
      && $('.sim-update-story') && $('.sim-matchup');
  }
  function stripIds(root) {
    root.removeAttribute('id');
    root.querySelectorAll('[id]').forEach(function (n) { n.removeAttribute('id'); });
    return root;
  }
  function build() {
    if (document.querySelector('.sim-stop-notice')
      && document.documentElement.dataset.preview!=='1') return;
    if (done || !ready()) return;
    done = true;
    document.documentElement.classList.add('sim-layout-20270103');
    var panel = $('#panel-busho');
    var header = $('header.site-header', panel);
    var sim = $('#simulator');
    var story = $('.sim-update-story', panel);

    /* ヘッダーメニュー: ガチャ爆死CPを2枚に分ける */
    var nav = header && header.querySelector('nav.site-nav');
    if (nav && !nav.querySelector('.sim-nav-arekore')) {
      var cp = nav.querySelector('a[href="#support"]');
      if (cp) {
        cp.textContent = 'ガチャ爆死キャンペーン';
        var are = el('a', 'sim-nav-arekore', '戦闘シミュのあれこれ');
        are.href = '#arekore';
        cp.after(are);
        var hist = el('a', 'sim-nav-history', '更新履歴');
        hist.href = '#history';
        are.after(hist);
      }
    }

    /* シェル */
    var shell = el('div', 'sim-layout-shell');
    shell.innerHTML =
      '<section class="sim-hero" aria-label="戦闘シミュレーター">'
      + '<h2 class="sim-hero-title">戦闘シミュレーター</h2>'
      + '<p class="sim-hero-count">現在までの解析済み戦報　4102件</p></section>'
      + '<nav class="sim-steps" aria-label="手順">'
      + '<a href="#step1"><span>1</span>編成を選ぶ</a>'
      + '<a href="#step2"><span>2</span>条件を決める</a>'
      + '<a href="#step3"><span>3</span>計算する</a>'
      + '<a href="#step4"><span>4</span>結果を見る</a></nav>'
      + '<div class="sim-layout-grid">'
      + '<aside class="sim-left-col" aria-label="攻略メニューとサイト情報"></aside>'
      + '<main class="sim-center-col"></main>'
      + '<aside class="sim-right-col" aria-label="更新内容と更新履歴"></aside>'
      + '</div>'
      + '<button type="button" class="sim-to-top">TOPへ戻る</button>';
    header.after(shell);
    var left = $('.sim-left-col', shell);
    var center = $('.sim-center-col', shell);
    var right = $('.sim-right-col', shell);
    $('.sim-to-top', shell).addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    /* 左列: 攻略メニュー＋プライバシー（原文クローン、id除去） */
    var menu = el('section', 'sim-menu-card');
    menu.innerHTML = '<h2>☰ 攻略メニュー</h2>';
    [['TOP', './'], ['武将Tier表', 'ranking.html'], ['戦法一覧', 'senpo.html'],
     ['戦闘シミュレーター', '#simulator'], ['編成まとめ', 'hensei.html'],
     ['戦報窓口', 'battle-report.html'], ['ガチャ爆死キャンペーン', '#support'],
     ['戦闘シミュのあれこれ', '#arekore']].forEach(function (it) {
      var a = el('a', it[0] === '戦闘シミュレーター' ? 'is-current' : '', it[0]);
      a.href = it[1];
      menu.appendChild(a);
    });
    left.appendChild(menu);
    var foot = el('footer', 'sim-left-footer');
    ['.site-foot', '#legal', '#support'].forEach(function (sel) {
      var orig = $(sel, panel);
      if (!orig) return;
      var clone = stripIds(orig.cloneNode(true));
      clone.classList.remove('sim-layout-original');
      orig.classList.add('sim-layout-original');
      foot.appendChild(clone);
    });
    left.appendChild(foot);
    var payBtn = foot.querySelector('#paypay-copy, .support-paypay button');
    if (payBtn) payBtn.addEventListener('click', function () {
      var idEl = foot.querySelector('.support-paypay-id');
      if (idEl && navigator.clipboard) navigator.clipboard.writeText(idEl.textContent.trim());
      payBtn.textContent = 'コピーしました';
      setTimeout(function () { payBtn.textContent = 'IDをコピー'; }, 1600);
    });

    /* 右列: あれこれ（実ノード移動）＋更新履歴＋使い方ガイド */
    story.id = 'arekore';
    right.appendChild(story);
    var histCard = el('section', 'sim-history-card');
    histCard.id = 'history';
    var histDetails = el('details', 'sim-history-details');
    histDetails.innerHTML = '<summary>更新履歴を見る</summary>';
    var histOrig = $('.top-update-history ul', panel);
    if (histOrig) histDetails.appendChild(stripIds(histOrig.cloneNode(true)));
    histCard.appendChild(histDetails);
    right.appendChild(histCard);
    var guide = el('section', 'sim-guide-card');
    guide.innerHTML = '<h2>使い方ガイド</h2>'
      + '<a href="simulator.html?guide=1">シミュレーターの使い方</a>'
      + '<a href="guide-jidou-hensei.html">自動編成のやり方</a>'
      + '<a href="guide-s3-hensei.html">S3編成おすすめ</a>';
    right.appendChild(guide);

    /* 中央: #simulator をステップカードへ組み替え */
    center.appendChild(sim);
    var toolbar = $('.sim-toolbar', sim);
    var savesDetails = $('.sim-saves-details', sim);
    var grid = $('#sim-grid', sim);
    var matchup = $('.sim-matchup', sim);
    var battlelog = $('#sim-battlelog', sim);

    function stepCard(id, num, title) {
      var c = el('section', 'sim-step-card');
      c.id = id;
      c.innerHTML = '<div class="sim-step-card-head"><span class="sim-step-num">'
        + num + '</span><h3>' + title + '</h3></div><div class="sim-step-card-body"></div>';
      return c;
    }
    var step1 = stepCard('step1', '1', '編成を選ぶ');
    var step23 = el('div', 'sim-step23-row');
    var step2 = stepCard('step2', '2', '条件を決める');
    var step3 = stepCard('step3', '3', '計算する');
    var step4 = stepCard('step4', '4', '結果を見る');
    step23.appendChild(step2); step23.appendChild(step3);
    sim.appendChild(step1); sim.appendChild(step23); sim.appendChild(step4);
    var b1 = $('.sim-step-card-body', step1);
    var b2 = $('.sim-step-card-body', step2);
    var b3 = $('.sim-step-card-body', step3);
    var b4 = $('.sim-step-card-body', step4);

    /* ①上部ツール: サンプル配置（左=編成保存、右=共有URLを一列）。
       既存の全ボタン・選択欄は実ノード移動で保持し、機能経路は不変。 */
    var saveShare = el('div', 'sim-save-share');
    var saveTools = el('div', 'sim-save-tools');
    saveTools.innerHTML = '<div class="sim-save-head"><label for="sim-save-name">編成保存（保存名）</label>'
      + '<p class="sim-save-note">保存した編成：<span class="sim-save-note-val">保存なし</span></p></div>'
      + '<div class="sim-save-input-row"></div><div class="sim-save-btn-row"></div>';
    var shareTools = el('div', 'sim-share-tools');
    shareTools.innerHTML = '<label for="sim-share-url">共有URL</label>'
      + '<div class="sim-share-row"></div><div class="sim-share-btn-row"></div>';
    saveShare.appendChild(saveTools); saveShare.appendChild(shareTools);
    b1.appendChild(saveShare);
    var saveName = $('#sim-save-name', sim);
    var loadBtn = $('#sim-load', sim);
    var saveBtn = $('#sim-save', sim);
    var shareUrl = savesDetails && $('#sim-share-url', savesDetails);
    var shareCopy = savesDetails && $('#sim-share-url-copy', savesDetails);
    var shareNative = $('#sim-share-native', sim);
    var saveInputRow = $('.sim-save-input-row', saveTools);
    var saveNameWrap = el('span', 'sim-save-name-wrap');
    var saveCandidates = el('div', 'sim-save-candidates');
    saveCandidates.id = 'sim-save-candidates';
    saveCandidates.setAttribute('role', 'listbox');
    saveCandidates.setAttribute('aria-label', '保存した編成の候補');
    saveCandidates.hidden = true;
    if (saveName) {
      /* ブラウザ履歴の黒いプルダウンを出さず、保存済み編成だけを候補にする */
      saveName.setAttribute('autocomplete', 'off');
      saveName.setAttribute('autocapitalize', 'off');
      saveName.setAttribute('spellcheck', 'false');
      saveName.setAttribute('role', 'combobox');
      saveName.setAttribute('aria-expanded', 'false');
      saveName.setAttribute('aria-controls', 'sim-save-candidates');
      saveName.setAttribute('aria-autocomplete', 'list');
      saveNameWrap.appendChild(saveName);
      saveNameWrap.appendChild(saveCandidates);
      saveInputRow.appendChild(saveNameWrap);
    }
    if (loadBtn) saveInputRow.appendChild(loadBtn);
    var saveClearBtn = el('button', 'mz-btn sub sim-save-clear', 'クリア');
    saveClearBtn.type = 'button';
    saveClearBtn.setAttribute('aria-label', '保存名と保存した編成の選択をクリア');
    saveInputRow.appendChild(saveClearBtn);
    if (saveBtn) $('.sim-save-btn-row', saveTools).appendChild(saveBtn);
    var shareRowEl = $('.sim-share-row', shareTools);
    /* URL欄は表示しない（値はコピー処理用にDOMへ保持）。共有する／コピーを横並び */
    if (shareUrl) shareUrl.hidden = true;
    if (shareNative) shareRowEl.appendChild(shareNative);
    if (shareCopy) { shareCopy.textContent = 'コピー'; shareRowEl.appendChild(shareCopy); }
    var savedNames = function () {
      var sel = $('#sim-saves', sim);
      if (!sel) return [];
      return Array.prototype.slice.call(sel.options)
        .map(function (o) { return o.value; }).filter(Boolean);
    };
    var syncSaveNote = function () {
      var sel = $('#sim-saves', sim);
      var v = $('.sim-save-note-val', saveTools);
      if (!v) return;
      var selected = sel && sel.value ? sel.value : '';
      v.textContent = selected || '保存なし';
      v.title = selected || '保存なし';
    };
    var closeSaveCandidates = function () {
      saveCandidates.hidden = true;
      saveCandidates.innerHTML = '';
      if (saveName) saveName.setAttribute('aria-expanded', 'false');
    };
    var chooseSaved = function (name) {
      var sel = $('#sim-saves', sim);
      if (saveName) saveName.value = name;
      if (sel) sel.value = name;
      syncSaveNote();
      closeSaveCandidates();
    };
    var renderSaveCandidates = function () {
      if (!saveName) return;
      var names = savedNames();
      var q = saveName.value.trim();
      var hits = names.filter(function (name) {
        return !q || name.indexOf(q) !== -1;
      });
      if (!hits.length) { closeSaveCandidates(); return; }
      saveCandidates.innerHTML = '';
      hits.forEach(function (name) {
        var btn = el('button', 'sim-save-candidate', '');
        btn.type = 'button';
        btn.setAttribute('role', 'option');
        btn.textContent = name;
        btn.title = name;
        btn.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
        btn.addEventListener('click', function () {
          chooseSaved(name);
          saveName.focus();
        });
        saveCandidates.appendChild(btn);
      });
      saveCandidates.hidden = false;
      saveName.setAttribute('aria-expanded', 'true');
    };
    if (saveName) {
      saveName.addEventListener('focus', renderSaveCandidates);
      saveName.addEventListener('input', function () {
        var sel = $('#sim-saves', sim);
        var exact = savedNames().indexOf(saveName.value.trim()) >= 0
          ? saveName.value.trim() : '';
        if (sel) sel.value = exact;
        syncSaveNote();
        renderSaveCandidates();
      });
      saveName.addEventListener('blur', function () {
        setTimeout(closeSaveCandidates, 120);
      });
      saveName.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape') closeSaveCandidates();
        if (ev.key === 'ArrowDown' && saveCandidates.hidden) {
          ev.preventDefault(); renderSaveCandidates();
        }
      });
    }
    if (loadBtn) {
      /* 保存名を直接入力した場合も、その保存編成を読めるようにする */
      loadBtn.addEventListener('click', function () {
        var sel = $('#sim-saves', sim);
        var exact = saveName && savedNames().indexOf(saveName.value.trim()) >= 0
          ? saveName.value.trim() : '';
        if (sel && exact) sel.value = exact;
        syncSaveNote();
        closeSaveCandidates();
      }, true);
      loadBtn.addEventListener('click', function () {
        setTimeout(syncSaveNote, 0);
      });
    }
    saveClearBtn.addEventListener('click', function () {
      var sel = $('#sim-saves', sim);
      if (saveName) saveName.value = '';
      if (sel) sel.value = '';
      syncSaveNote();
      closeSaveCandidates();
      if (saveName) saveName.focus();
    });
    if (saveBtn) saveBtn.addEventListener('click', function () {
      setTimeout(function () { syncSaveNote(); closeSaveCandidates(); }, 0);
    });
    syncSaveNote(); setInterval(syncSaveNote, 1000);
    /* 移動後に残る旧ラベル（保存名・共有URL）を除去 */
    sim.querySelectorAll('.sim-toolbar label, .sim-saves-details .sim-top label')
      .forEach(function (l) {
        if (/^(保存名|共有URL|テンプレ)$/.test(l.textContent.trim())) l.remove();
      });
    if (toolbar) {
      var title = $('#sim-title', toolbar); if (title) title.remove();
      var install = $('.sim-install-note-pc', toolbar); if (install) install.remove();
      var shareSaved = savesDetails && $('#sim-share-saved', savesDetails);
      var savedList = savesDetails && $('#sim-saved-list', savesDetails);
      if (shareSaved) toolbar.appendChild(shareSaved);
      if (savedList) toolbar.appendChild(savedList);
      b1.appendChild(toolbar);
    }
    if (savesDetails) {
      savesDetails.open = true;
      var summary = savesDetails.querySelector('summary');
      if (summary) summary.addEventListener('click', function (ev) {
        if (!ev.target.closest('button,select,input,a')) ev.preventDefault();
        savesDetails.open = true;
      });
      /* 自軍ヘッダー下段: [テンプレ編成][クリア][総COST]を1列に（J指示 01:24・01:25） */
      var clearBtn2 = $('#sim-clear', savesDetails);
      var costActions = $('.sim-cost-actions', savesDetails);
      var tplSel = $('#sim-template', sim);
      if (summary && clearBtn2 && tplSel) {
        var row2 = el('span', 'sim-own-row2');
        var tplWrap = el('span', 'sim-own-template');
        tplWrap.innerHTML = '<label for="sim-template">テンプレ編成</label>';
        tplWrap.appendChild(tplSel);
        row2.appendChild(tplWrap);
        row2.appendChild(clearBtn2);
        if (costActions) row2.appendChild(costActions);
        summary.appendChild(row2);
        clearBtn2.addEventListener('click', function () {
          setTimeout(function () { tplSel.selectedIndex = 0; }, 0);
        });
      }
      savesDetails.querySelectorAll(':scope > .sim-top').forEach(function (n) { n.remove(); });
      var ownBox = el('div', 'sim-army sim-army-own');
      ownBox.appendChild(savesDetails);
      if (grid) ownBox.appendChild(grid);
      b1.appendChild(ownBox);
    } else if (grid) b1.appendChild(grid);

    /* ①相手: 一括入力欄を自軍と相手の間に置く（見出し・注記・カードはcore側でサンプル構造） */
    if (matchup) {
      b1.appendChild(matchup);
    }

    /* ②条件: 試行回数ブロックを移し説明文を付ける */
    var trials = $('.sim-trials-block', sim);
    if (trials) {
      var tHead = trials.querySelector('.sim-step-head');
      if (tHead) tHead.remove();
      var tNote = trials.querySelector('.mu-note');
      if (tNote) tNote.remove();
      b2.appendChild(el('p', 'sim-trials-lead',
        '回数が多いほど結果のブレは小さくなりますが、計算には少し時間がかかります。'));
      b2.appendChild(trials);
      b2.appendChild(el('p', 'sim-trials-note',
        '普段は1000回、ざっくり見たいときは100回、接戦で数％の差まで見たいときは2000回がおすすめです。'
        + '回数を変えると戦法の発動や結果が少し変わることがありますが、同じ回数では結果がそろうように計算しています。'));
    }

    /* 試行回数をサンプル仕様（100・500・1000・2000、初期1000）へ。
       共有URLは100も符号化可能（escape形式）。旧5000は2000へ寄せる。 */
    var trialsSel = $('#sim-mc-trials', sim);
    var seg = $('.sim-trials-seg', sim);
    if (trialsSel && seg) {
      var cur = trialsSel.value;
      if (cur === '5000' || cur === '3000') cur = '2000';
      if (!/[?&]s=/.test(location.search) && (cur === '2000' || cur === '')) cur = '1000';
      trialsSel.innerHTML = '<option value="">表示しない</option>'
        + ['100', '500', '1000', '2000'].map(function (v) {
          return '<option value="' + v + '">' + Number(v).toLocaleString() + '回</option>';
        }).join('');
      trialsSel.value = cur;
      seg.innerHTML = ['100', '500', '1000', '2000'].map(function (v) {
        return '<button type="button" role="radio" data-trials="' + v + '" aria-checked="false">'
          + Number(v).toLocaleString() + '回</button>';
      }).join('');
      var syncSeg = function () {
        seg.querySelectorAll('[data-trials]').forEach(function (b) {
          var on = b.getAttribute('data-trials') === trialsSel.value;
          b.classList.toggle('on', on);
          b.setAttribute('aria-checked', on ? 'true' : 'false');
        });
      };
      seg.querySelectorAll('[data-trials]').forEach(function (b) {
        b.addEventListener('click', function () {
          trialsSel.value = b.getAttribute('data-trials');
          syncSeg();
          trialsSel.dispatchEvent(new Event('change', { bubbles: true }));
        });
      });
      syncSeg();
      setInterval(syncSeg, 700);
      var clearBtn = $('#sim-clear', sim);
      if (clearBtn) clearBtn.addEventListener('click', function () {
        setTimeout(function () { trialsSel.value = '1000'; syncSeg(); }, 0);
      });
    }

    /* ③計算ボタン */
    var calcBtn = el('button', 'sim-calc-btn', '③ この編成で計算する');
    calcBtn.type = 'button';
    calcBtn.addEventListener('click', function () {
      if (window.__simRender) window.__simRender();
      else {
        var t = $('#sim-mc-trials');
        if (t) t.dispatchEvent(new Event('change', { bubbles: true }));
      }
      var target = $('#sim-battlelog') || step4;
      setTimeout(function () {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 350);
    });
    b3.appendChild(calcBtn);

    /* ④結果: 戦闘ログ＋謀神明記＋結果共有＋支援行 */
    if (battlelog) b4.appendChild(battlelog);
    ['#sim-boushin-note', '#sim-result-share', '#sim-support-line'].forEach(function (sel) {
      var n = $(sel, sim); if (n) b4.appendChild(n);
    });
    /* 使い方ガイドの重複（模擬戦含む）は右列へ集約済みのため隠す */
    sim.querySelectorAll(':scope > p').forEach(function (p) {
      if (/使い方ガイド/.test(p.textContent)) p.classList.add('sim-layout-original');
    });

    if (location.hash === '#simulator' && !/[?&](s|tpl)=/.test(location.search)) {
      setTimeout(function () { window.scrollTo(0, 0); }, 60);
    }
    /* あれこれアンカーで右列へ寄せる */
    /* 横並び3枚のカードで行の高さを揃える（固有戦法・戦法1/2効果欄） */
    (function equalizeRows() {
      var pending = false;
      function run() {
        pending = false;
        ['#sim-grid', '#sim-enemy-grid'].forEach(function (g) {
          var grid = $(g, sim); if (!grid) return;
          var slots = Array.prototype.slice.call(grid.querySelectorAll(':scope > .sim-slot'));
          if (slots.length < 2) return;
          var tops = slots.map(function (s) { return Math.round(s.getBoundingClientRect().top); });
          var sideBySide = Math.max.apply(null, tops) - Math.min.apply(null, tops) < 4;
          var groups = [['.sim-koyu', 0], ['.sim-tac-info', 0], ['.sim-tac-info', 1]];
          groups.forEach(function (grp) {
            var els = slots.map(function (s) { return s.querySelectorAll(grp[0])[grp[1]]; }).filter(Boolean);
            els.forEach(function (e) { e.style.removeProperty('height'); });
            if (!sideBySide || els.length < 2) return;
            var max = Math.max.apply(null, els.map(function (e) { return e.getBoundingClientRect().height; }));
            els.forEach(function (e) { e.style.setProperty('height', Math.ceil(max) + 'px', 'important'); });
          });
        });
      }
      function schedule() { if (!pending) { pending = true; setTimeout(run, 200); } }
      run(); setTimeout(run, 600); setTimeout(run, 1800);
      window.addEventListener('resize', schedule);
      new MutationObserver(schedule).observe(sim, { childList: true, subtree: true, characterData: true });
    })();
    if (location.hash === '#arekore' || location.hash === '#history') {
      var t = $(location.hash);
      if (t) setTimeout(function () { t.scrollIntoView(); }, 60);
    }
  }
  var timer = setInterval(function () {
    if (ready()) { clearInterval(timer); build(); }
  }, 200);
  setTimeout(function () { clearInterval(timer); }, 30000);
  new MutationObserver(function () {
    if (document.documentElement.dataset.view === 'simulator') build();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-view'] });
})();
