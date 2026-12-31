/* 戦報スクショ提供窓口: 画像だけを非公開集計用に送る。個人情報は送らない。 */
(function () {
  'use strict';
  var ENDPOINT = 'https://ik1-410-37451.vs.sakura.ne.jp/api/battle-report';
  var form = document.getElementById('battle-report-form');
  if (!form) return;
  var status = document.getElementById('battle-status');
  var submit = document.getElementById('battle-submit');
  var fileInput = document.getElementById('battle-image');
  var preview = document.getElementById('battle-preview');
  var drop = document.getElementById('battle-drop');
  var selected = document.getElementById('battle-selected');
  var returnBox = document.getElementById('battle-return');
  var imageState = null;
  var imageBusy = false;
  var previewUrl = '';

  function setStatus(text, kind) {
    status.textContent = text || '';
    status.className = 'battle-status' + (kind ? ' ' + kind : '');
  }
  function source() {
    if (location.hostname === 'joe8210h-lgtm.github.io' || location.hostname === 'totsuru.com' || location.hostname === 'www.totsuru.com') return 'github-pages';
    if (/totsuru-nara-shinsen-(gacha|busho)\.vercel\.app$/.test(location.hostname)) return 'vercel';
    return 'other';
  }
  function device() {
    var w = Math.min(screen.width || innerWidth || 0, innerWidth || screen.width || 0);
    return w && w < 768 ? 'mobile' : w && w < 1024 ? 'tablet' : 'desktop';
  }
  function kind() {
    try { return localStorage.getItem('shinsen_self_access') === '1' ? 'self' : 'real'; }
    catch (e) { return 'real'; }
  }
  function actorHeaders() {
    var headers = { 'Content-Type': 'application/json' };
    try {
      var token = (window.__shinsenAnalytics && window.__shinsenAnalytics.token &&
        window.__shinsenAnalytics.token()) ||
        localStorage.getItem('shinsen_actor_token_v2') || '';
      if (/^[A-Za-z0-9_-]{32,128}$/.test(token)) headers['X-Shinsen-Actor-Token'] = token;
      var at = window.__shinsenAnalytics && window.__shinsenAnalytics.apiToken && window.__shinsenAnalytics.apiToken();
      if (at) headers['X-Shinsen-Api-Token'] = at;
    } catch (e) {}
    return headers;
  }
  function canvasBlob(canvas, quality) {
    return new Promise(function (resolve) { canvas.toBlob(resolve, 'image/jpeg', quality); });
  }
  function blobBase64(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result).split(',')[1] || ''); };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }
  async function prepareImage(file) {
    if (!file) return null;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('画像はJPEG・PNG・WebPを選んでください。');
    if (file.size > 15 * 1024 * 1024) throw new Error('画像が大きすぎます。15MB以下を選んでください。');
    var bitmap = await createImageBitmap(file);
    var sizes = [1280, 1080, 900, 720, 600];
    var qualities = [0.78, 0.68, 0.58, 0.48, 0.42];
    var blob = null;
    for (var s = 0; s < sizes.length && !blob; s++) {
      var scale = Math.min(1, sizes[s] / Math.max(bitmap.width, bitmap.height));
      var canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      var ctx = canvas.getContext('2d');
      ctx.fillStyle = '#020817';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (var q = 0; q < qualities.length; q++) {
        var candidate = await canvasBlob(canvas, qualities[q]);
        if (candidate && candidate.size <= 96 * 1024) { blob = candidate; break; }
      }
    }
    if (bitmap.close) bitmap.close();
    if (!blob) throw new Error('画像を圧縮できませんでした。別の画像を選んでください。');
    return { mime: 'image/jpeg', data: await blobBase64(blob), blob: blob };
  }
  function clearPreview() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = '';
    preview.removeAttribute('src');
    preview.classList.remove('show');
  }
  function setSelected(file) {
    if (selected) selected.textContent = file ? file.name : '選択されていません';
  }
  function selectFile(file) {
    setSelected(file);
    imageState = null;
    clearPreview();
    submit.disabled = true;
    if (!file) { setStatus(''); return; }
    imageBusy = true;
    setStatus('スクショを送信できる大きさへ圧縮しています…');
    prepareImage(file).then(function (prepared) {
      imageState = { mime: prepared.mime, data: prepared.data };
      previewUrl = URL.createObjectURL(prepared.blob);
      preview.src = previewUrl;
      preview.classList.add('show');
      submit.disabled = false;
      setStatus('準備できました。内容を確認して「このスクショを送る」を押してください。');
    }).catch(function (error) {
      fileInput.value = '';
      setSelected(null);
      setStatus(error.message || '画像を読み込めませんでした。', 'error');
    }).finally(function () { imageBusy = false; });
  }

  fileInput.addEventListener('change', function () {
    selectFile(fileInput.files && fileInput.files[0]);
  });
  ['dragenter', 'dragover'].forEach(function (name) {
    drop.addEventListener(name, function (event) {
      event.preventDefault();
      drop.classList.add('dragging');
    });
  });
  ['dragleave', 'drop'].forEach(function (name) {
    drop.addEventListener(name, function (event) {
      event.preventDefault();
      drop.classList.remove('dragging');
    });
  });
  drop.addEventListener('drop', function (event) {
    var file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
    if (file) selectFile(file);
  });
  document.addEventListener('paste', function (event) {
    var items = event.clipboardData && event.clipboardData.items;
    if (!items) return;
    for (var i = 0; i < items.length; i++) {
      if (/^image\//.test(items[i].type)) {
        selectFile(items[i].getAsFile());
        break;
      }
    }
  });


  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  /* 投稿後の還元表示: シミュレーターに保存中の編成があれば、その期待値
     測定結果をその場で返す。画像の編成を読み取るものではないため、
     保存中編成であることを明示する。無ければシミュレーターへ案内する。 */
  function savedFormation() {
    try {
      var raw = localStorage.getItem('shinsen-sim-autosave-v1');
      var data = raw ? JSON.parse(raw) : null;
      var st = data && (data.state || data);
      if (!st) {
        raw = localStorage.getItem('shinsen-sim');
        st = raw ? JSON.parse(raw) : null;
      }
      if (!st || !Array.isArray(st.slots)) return null;
      var named = st.slots.filter(function (x) { return x && x.name; });
      return named.length === 3 ? st : null;
    } catch (e) { return null; }
  }
  function showReturn() {
    if (!returnBox) return;
    returnBox.hidden = false;
    var st = savedFormation();
    if (!st) {
      returnBox.innerHTML = '<h2>ありがとうございました</h2>'
        + '<p>戦報は編成別まとめとシミュレーターの改善に使わせていただきます。</p>'
        + '<p>ご自慢の部隊の期待値は<a href="./#simulator">戦闘シミュレーター</a>でその場で測定できます。'
        + '編成を組んで保存しておくと、次回の戦報提供時にこの画面へ測定結果を表示します。</p>';
      return;
    }
    var members = st.slots.map(function (x) { return x.name; }).join('＋');
    returnBox.innerHTML = '<h2>あなたの保存中編成の期待値</h2>'
      + '<p>' + escHtml(members) + ' の測定結果を計算しています…</p>';
    fetch('https://ik1-410-37451.vs.sakura.ne.jp/api/evaluate', {
      method: 'POST',
      headers: actorHeaders(),
      body: JSON.stringify({ state: st, enemy: -1 }),
      credentials: 'omit'
    }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(function (out) {
      var lines = (out.lines || []).filter(function (l) { return !/^ステ合計/.test(l); });
      var total = typeof out.total === 'number' ? out.total.toFixed(2) : '';
      var grade = out.grade ? '（' + escHtml(out.grade) + '）' : '';
      returnBox.innerHTML = '<h2>あなたの保存中編成の期待値</h2>'
        + '<p>' + escHtml(members) + '</p>'
        + (total ? '<p>総合評価 <span class="battle-return-score">' + total + '/10.00' + grade + '</span></p>' : '')
        + (lines.length ? '<ul>' + lines.slice(1).map(function (l) {
            return '<li>' + escHtml(String(l).replace(/^役割：/, '各期待値：')) + '</li>';
          }).join('') + '</ul>' : '')
        + '<p>戦報のご提供ありがとうございました。編成を変えて測り直す場合は'
        + '<a href="./#simulator">戦闘シミュレーター</a>へどうぞ。</p>';
    }).catch(function () {
      returnBox.innerHTML = '<h2>ありがとうございました</h2>'
        + '<p>戦報は受け付けました。保存中編成（' + escHtml(members) + '）の期待値は'
        + 'いま計算できませんでした。<a href="./#simulator">戦闘シミュレーター</a>で測定できます。</p>';
    });
  }

  function waitToken() {
    var a = window.__shinsenAnalytics;
    if (!a || !a.apiTokenReady) return Promise.resolve('');
    return Promise.race([a.apiTokenReady(), new Promise(function (r) { setTimeout(function () { r(''); }, 4000); })]);
  }
  function sendOnce() {
    return fetch(ENDPOINT, {
      method: 'POST', headers: actorHeaders(),
      body: JSON.stringify({ image: imageState, consent: true, source: source(), device: device(), kind: kind() }),
      credentials: 'omit'
    });
  }
  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (imageBusy) return;
    if (!imageState) { setStatus('未送信：戦報スクショを選んでください。', 'error'); return; }
    submit.disabled = true;
    setStatus('送信準備中…（認証を確認しています）');
    waitToken().then(function () {
      setStatus('送信しています…');
      return sendOnce();
    }).then(function (response) {
      if (response.status !== 403) return response;
      setStatus('認証を更新して再送しています…');
      return waitToken().then(sendOnce);
    }).then(function (response) {
      if (!response.ok) throw new Error('未送信（HTTP ' + response.status + '）：画像は保持しています。再度「このスクショを送る」を押すか、ページを再読み込みして同じ画像を選び直してください。');
      return response.json();
    }).then(function () {
      form.reset();
      setSelected(null);
      imageState = null;
      clearPreview();
      submit.disabled = true;
      setStatus('送信完了：戦報スクショを受け付けました。ありがとうございます。公開はせず、編成とシミュレーターの改善に使います。', 'success');
      showReturn();
    }).catch(function (error) {
      submit.disabled = false;
      setStatus(error.message || '未送信：通信に失敗しました。画像は保持しています。再度送信してください。', 'error');
    });
  });
})();
