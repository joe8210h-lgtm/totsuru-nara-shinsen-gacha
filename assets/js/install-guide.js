/* トップのホーム画面インストール案内（2026-12-20 J指示）
   案内はクリックできない通常カードとして表示する。
   既にホーム画面から起動している場合は案内を隠す。 */
(function () {
  'use strict';
  function standalone() {
    try {
      return navigator.standalone === true ||
        (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    } catch (e) { return false; }
  }
  function init() {
    var note = document.getElementById('install-note');
    var simNote = document.querySelector('.sim-install-note-pc');
    if (!note) return;
    function hide() { note.hidden = true; if (simNote) simNote.hidden = true; }
    if (standalone()) { hide(); return; }
    window.addEventListener('appinstalled', hide);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
