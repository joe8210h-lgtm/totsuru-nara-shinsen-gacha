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
    cards.filter(function (c) { return c.getAttribute('data-added') === latestAdded; }).forEach(function (card) {
      if (!card.querySelector('.longlife-new')) {
        var badge = document.createElement('span');
        badge.className = 'longlife-new';
        badge.textContent = 'NEW';
        card.appendChild(badge);
      }
    });
    if (telop) {
      var items = recent.map(function (card) {
        var nameEl = card.querySelector('.longlife-name');
        var scoreEl = card.querySelector('.longlife-score');
        return {
          card: card,
          date: card.getAttribute('data-added'),
          name: nameEl ? nameEl.textContent.replace(/\s*›\s*$/, '') : '',
          score: scoreEl ? parseFloat(scoreEl.textContent) : 0
        };
      }).sort(function (a, b) {
        return b.date.localeCompare(a.date) || b.score - a.score;
      }).slice(0, 3);
      if (!items.length) {
        telop.hidden = true;
      } else {
        items.forEach(function (it) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'hensei-telop-item';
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
