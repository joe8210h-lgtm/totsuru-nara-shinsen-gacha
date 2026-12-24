/* 編成まとめ更新テロップ（2026-12-20 J指示）
   カードの data-added（追加日）から直近14日・最大3件を自動生成する。
   NEW バッジは最新の追加日のカードだけに付け、次回更新時に前回分を外して付け替える。
   押すとカードへ移動して金枠で強調する。 */
(function () {
  'use strict';
  var WINDOW_DAYS = 14;
  function isRecent(dateStr, now) {
    var d = new Date(dateStr + 'T00:00:00+09:00');
    if (isNaN(d)) return false;
    var diff = (now - d) / 86400000;
    return diff >= 0 && diff < WINDOW_DAYS;
  }
  function init() {
    var telop = document.getElementById('hensei-telop');
    var cards = Array.prototype.slice.call(document.querySelectorAll('.longlife-card[data-added]'));
    var now = new Date();
    var recent = cards.filter(function (c) { return isRecent(c.getAttribute('data-added'), now); });
    var latestAdded = cards.reduce(function (max, c) {
      var d = c.getAttribute('data-added');
      return d > max ? d : max;
    }, '');
    var latestCards = cards.filter(function (c) { return c.getAttribute('data-added') === latestAdded; });
    latestCards.forEach(function (card) {
      card.classList.add('has-new');
      if (!card.querySelector('.longlife-new')) {
        var badge = document.createElement('span');
        badge.className = 'longlife-new';
        badge.textContent = 'NEW';
        var nameEl0 = card.querySelector('.longlife-name');
        if (nameEl0) nameEl0.appendChild(badge);
        else card.appendChild(badge);
      }
    });
    /* 一軍編成の期待値表（スマホでは大カード表示）にもNEWを付ける。
       表示はCSS側でスマホのみ（PCは変更しない、2026-12-24 J指示）。 */
    var latestTpls = latestCards.map(function (card) {
      var a = card.querySelector('.longlife-name');
      var m = a ? /[?&]tpl=(\d+)/.exec(a.getAttribute('href') || '') : null;
      return m ? m[1] : '';
    }).filter(Boolean);
    document.querySelectorAll('.ev-table .ev-name-main').forEach(function (main) {
      var a = main.querySelector('.ev-tpl-link');
      var m = a ? /[?&]tpl=(\d+)/.exec(a.getAttribute('href') || '') : null;
      if (m && latestTpls.indexOf(m[1]) >= 0 && !main.querySelector('.ev-new')) {
        var evBadge = document.createElement('span');
        evBadge.className = 'ev-new';
        evBadge.textContent = 'NEW';
        main.appendChild(evBadge);
      }
    });
    if (telop) {
      var items = recent.map(function (card) {
        var nameEl = card.querySelector('.longlife-name');
        var scoreEl = card.querySelector('.longlife-score');
        return {
          card: card,
          date: card.getAttribute('data-added'),
          name: nameEl ? nameEl.textContent.replace(/\s*›\s*NEW$/, '').replace(/\s*›\s*$/, '') : '',
          score: scoreEl ? parseFloat(scoreEl.textContent) : 0
        };
      }).sort(function (a, b) {
        return b.date.localeCompare(a.date) || b.score - a.score;
      }).slice(0, 3);
      if (!items.length) {
        telop.hidden = true;
      } else {
        /* スマホは部隊名を1件ずつ並べず、追加日ごとの集約カードで表示（2026-12-24 J指示）。
           最新日は「新追加 N部隊」、前回分は共通名があれば「剣豪将軍×2 編成」形式。 */
        var allItems = recent.map(function (card) {
          var n = card.querySelector('.longlife-name');
          var sc = card.querySelector('.longlife-score');
          return { card: card, date: card.getAttribute('data-added'),
            name: n ? n.textContent.replace(/\s*›\s*NEW$/, '').replace(/\s*›\s*$/, '') : '',
            score: sc ? parseFloat(sc.textContent) : 0 };
        }).sort(function (a, b) { return b.date.localeCompare(a.date) || b.score - a.score; });
        var groups = [];
        allItems.forEach(function (it) {
          var g = groups.filter(function (x) { return x.date === it.date; })[0];
          if (!g) { g = { date: it.date, items: [] }; groups.push(g); }
          g.items.push(it);
        });
        groups.slice(0, 2).forEach(function (g, gi) {
          var label;
          if (gi === 0) {
            label = '新追加 ' + g.items.length + '部隊';
          } else {
            var names = g.items.map(function (x) { return x.name; });
            var prefix = names[0] || '';
            names.forEach(function (n) {
              while (prefix && n.indexOf(prefix) !== 0) prefix = prefix.slice(0, -1);
            });
            label = prefix ? prefix + '×' + g.items.length + ' 編成'
                           : g.items.length + '部隊追加';
          }
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'hensei-telop-item hensei-telop-summary';
          var dEl = document.createElement('span');
          dEl.className = 'hensei-telop-date'; dEl.textContent = g.date;
          var nEl = document.createElement('span');
          nEl.className = 'hensei-telop-name'; nEl.textContent = label;
          btn.appendChild(dEl); btn.appendChild(nEl);
          if (gi === 0) {
            var newEl = document.createElement('span');
            newEl.className = 'hensei-telop-new'; newEl.textContent = 'NEW';
            btn.appendChild(newEl);
          }
          btn.addEventListener('click', function () {
            var first = g.items[0].card;
            if (window.__henseiExpandCard) window.__henseiExpandCard(first);
            first.scrollIntoView({ behavior: 'auto', block: 'center' });
            if (window.__henseiSelect) window.__henseiSelect([first]);
          });
          telop.appendChild(btn);
        });
        items.forEach(function (it) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'hensei-telop-item hensei-telop-detail' + (it.date === latestAdded ? ' has-new' : '');
          var dateEl = document.createElement('span');
          dateEl.className = 'hensei-telop-date';
          dateEl.textContent = it.date;
          var nameEl2 = document.createElement('span');
          nameEl2.className = 'hensei-telop-name';
          nameEl2.textContent = it.name;
          var scoreEl2 = document.createElement('span');
          scoreEl2.className = 'hensei-telop-score';
          scoreEl2.textContent = it.score.toFixed(2);
          var addEl = document.createElement('span');
          addEl.className = 'hensei-telop-add';
          addEl.textContent = '追加';
          btn.appendChild(dateEl);
          btn.appendChild(nameEl2);
          if (it.date === latestAdded) {
            var newEl2 = document.createElement('span');
            newEl2.className = 'hensei-telop-new'; newEl2.textContent = 'NEW';
            btn.appendChild(newEl2);
          }
          btn.appendChild(scoreEl2);
          btn.appendChild(addEl);
          try {
            var prevVisit = sessionStorage.getItem('totsuru-last-visit-date') ||
              localStorage.getItem('totsuru-last-visit-date') || '';
            if (prevVisit && it.date > prevVisit) btn.classList.add('is-since-last');
          } catch (e) {}
          btn.addEventListener('click', function () {
            if (window.__henseiExpandCard) window.__henseiExpandCard(it.card);
            it.card.scrollIntoView({ behavior: 'auto', block: 'center' });
            if (window.__henseiSelect) window.__henseiSelect([it.card]);
            else {
              it.card.classList.add('is-highlight');
              setTimeout(function () { it.card.classList.remove('is-highlight'); }, 2600);
            }
          });
          telop.appendChild(btn);
        });
      }
    }
    /* アプリ案内（クリック不可の通常カード。PCのみ表示はCSS側。standaloneでは隠す） */
    var note = document.getElementById('hensei-install');
    if (!note) return;
    var standalone = false;
    try {
      standalone = navigator.standalone === true ||
        (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    } catch (e) {}
    if (standalone) { note.hidden = true; return; }
    window.addEventListener('appinstalled', function () { note.hidden = true; });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
