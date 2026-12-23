/* 武将ティア表検索: IME対応・名前リスト表示（2026-12-24） */
(function(){
var input=document.getElementById('tier-search-input');if(!input)return;
var clear=document.getElementById('tier-search-clear'),count=document.getElementById('tier-search-count'),none=document.getElementById('tier-search-none');
var results=document.getElementById('tier-search-results');
var yoshiteru=document.getElementById('ashikaga-yoshiteru');
var tiles=[].slice.call(document.querySelectorAll('.tile'));
var rows=[].slice.call(document.querySelectorAll('.tier-row'));
function norm(x){return (x||'').toLowerCase().replace(/[\u30a1-\u30f6]/g,function(c){return String.fromCharCode(c.charCodeAt(0)-0x60);}).replace(/\s+/g,'');}
tiles.forEach(function(t){var n=t.querySelector('.tname');t._name=n?n.textContent.replace(/[\s\u3000]+/g,'').trim():'';t._search=norm(t._name);
 var row=t.closest('.tier-row');t._tier=row?row.id.replace('tier-','').toUpperCase():'';
 var sc=t.querySelector('.tscore');t._score=sc?sc.textContent.replace(/\s+/g,'').trim():'';
 t._href=t.getAttribute('href')||'';t._reading='';t._faction='';});
fetch('data/busho.json').then(function(r){return r.json();}).then(function(d){
 var map={};(d.busho||[]).forEach(function(b){map[b.name]={search:norm([b.name,b.reading,b.faction,(b.koyu||{}).name,(b.koyu||{}).reading,(b.denju||{}).name,(b.denju||{}).reading].join(' ')),reading:b.reading||'',faction:b.faction||''};});
 tiles.forEach(function(t){var m=map[t._name];if(m){t._search=m.search;t._reading=m.reading;t._faction=m.faction;}});
 apply();
}).catch(function(){});
function esc(x){return String(x||'').replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
/* 検索中はティア区分カードを隠し、戦闘シミュレーターの武将選択と同じ
   名前リスト形式で該当武将を一覧表示する（区分に散らばって選びづらいため）。
   タップで武将詳細ページへ。検索解除で通常のティア表示へ戻る。 */
function apply(){
 var q=norm(input.value);clear.hidden=!input.value;
 var hits=[];
 tiles.forEach(function(t){var hit=!q||t._search.indexOf(q)>=0;t.style.display=hit?'':'none';if(q&&hit)hits.push(t);});
 if(q){
  rows.forEach(function(r){r.style.setProperty('display','none','important');});
  if(yoshiteru)yoshiteru.style.setProperty('display','none','important');
  results.innerHTML=hits.map(function(t){
   var sub=[t._faction,t._score].filter(Boolean).join('　');
   return '<a class="busho-suggest-item tier-search-item" role="option" href="'+esc(t._href)+'">'
    +'<span class="busho-suggest-chip tier-chip-'+esc(t._tier.toLowerCase())+'">'+esc(t._tier)+'</span>'
    +'<span class="busho-suggest-main">'+esc(t._name)
    +(t._reading?'<span class="busho-suggest-read">'+esc(t._reading)+'</span>':'')+'</span>'
    +(sub?'<span class="busho-suggest-sub">'+esc(sub)+'</span>':'')
    +'</a>';
  }).join('');
  results.hidden=hits.length===0;
 }else{
  rows.forEach(function(r){r.style.removeProperty('display');});
  if(yoshiteru)yoshiteru.style.removeProperty('display');
  results.innerHTML='';results.hidden=true;
 }
 count.textContent=q?hits.length+'名が該当':'';
 none.hidden=!(q&&hits.length===0);
}
/* 検索状態をURL(?q=)へ同期: 再読込・共有・戻るで同じ絞り込みに戻る。
   入力中はreplaceStateで履歴を汚さず、ハッシュ(#tier-s等)は保持する */
var syncTimer=null;
function syncUrl(){
 var u=new URL(location.href);
 if(input.value)u.searchParams.set('q',input.value);else u.searchParams.delete('q');
 history.replaceState(null,'',u.pathname+u.search+u.hash);
}
function queueSync(){clearTimeout(syncTimer);syncTimer=setTimeout(syncUrl,300);}
/* IME変換中は絞り込みとURL同期を止める: 変換途中のinputでレイアウトが動き、
   replaceStateが走るとスマホで変換が壊れて入力できない症状になるため確定後に実行 */
var composing=false;
input.addEventListener('compositionstart',function(){composing=true;});
input.addEventListener('compositionend',function(){composing=false;apply();queueSync();});
input.addEventListener('input',function(e){if(composing||e.isComposing)return;apply();queueSync();});
clear.addEventListener('click',function(){input.value='';apply();syncUrl();input.focus();});
function restoreFromUrl(){
 var q=new URLSearchParams(location.search).get('q')||'';
 if(input.value!==q){input.value=q;apply();}
}
addEventListener('popstate',restoreFromUrl);
restoreFromUrl();
addEventListener('keydown',function(e){if(e.key==='/'&&!/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)){e.preventDefault();input.focus();input.scrollIntoView({block:'center'});}});
})();
