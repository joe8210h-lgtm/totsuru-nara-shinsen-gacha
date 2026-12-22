(function(){
'use strict';
var script=document.currentScript;
var src=script&&script.getAttribute('src')||'assets/weak-points.js';
var base=src.replace(/assets\/weak-points\.js(?:\?.*)?$/,'');
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function seasonNumber(value){var m=String(value||'').match(/S(\d+)/);return m?Number(m[1]):0;}
function renderConfidence(){
 var result=document.getElementById('sim-result');
 if(!result||typeof window.__simGetState!=='function')return;
 var panel=document.getElementById('wp-confidence');
 if(!panel){panel=document.createElement('section');panel.id='wp-confidence';panel.className='wp-confidence';panel.setAttribute('aria-live','polite');}
 var per=document.getElementById('sim-perwarlord');
 if(per&&per.parentNode===result.parentNode)result.parentNode.insertBefore(panel,per);
 else if(result.nextSibling!==panel)result.parentNode.insertBefore(panel,result.nextSibling);
 var st;try{st=window.__simGetState();}catch(e){panel.hidden=true;return;}
 var slots=(st.slots||[]).filter(function(s){return s&&s.name;});
 if(!slots.length){panel.hidden=true;return;}
 panel.hidden=false;
 var byName=window.__simByName||{};
 var missingTac=0,heiSet=0,heiSlots=0,cost=0,seasonMismatch=[];
 slots.forEach(function(s){
  missingTac+=Math.max(0,2-(s.tac||[]).filter(Boolean).length);
  if(s.hei||(s.hi||[]).some(Boolean))heiSet++;
  if(st.season==='S2+')heiSlots++;
  var b=byName[s.name];if(b){cost+=Number(b.cost||0);var need=seasonNumber(b.season);var cur=st.season==='S1'?1:(st.season==='S2+'?2:0);if(cur&&need>cur)seasonMismatch.push(s.name);}
 });
 var sim=document.getElementById('simulator');
 var unknownHei=sim&&/兵学候補要確認/.test(sim.textContent||'');
 var out=window.__simLastResult||window.lastResult||{};
 var ev=out.ev||{};
 var checks=[];
 if(slots.length<3)checks.push('武将が'+slots.length+'/3名');
 if(missingTac)checks.push('追加戦法の空き'+missingTac+'枠');
 if(st.season==='S2+'&&heiSet<slots.length)checks.push('兵学未設定の武将あり');
 if(unknownHei)checks.push('兵学候補に要確認あり');
 if(seasonMismatch.length)checks.push('選択シーズンでは使えない武将：'+seasonMismatch.join('・'));
 if(cost>20)checks.push('合計COST '+cost+'（上限20超過）');
 var level=checks.length>=3?'低め':(checks.length?'中':'高め');
 var next;
 if(slots.length<3)next='まず大将・副将2名を揃えてください。未完成の数値は編成同士の比較に使わないでください。';
 else if(missingTac)next='追加戦法の空きを埋めてから比べ直してください。空き枠がある間は、完成編成より低く出ます。';
 else if(seasonMismatch.length)next='選択シーズンで使える武将へ替えるか、シーズン設定を合わせてください。';
 else if(cost>20)next='COSTを20以下へ下げてください。19完成を優先し、20移行は施設と資源が追いついてから判断します。';
 else if((ev.healEff||ev.heal||0)>0&&(ev.healEff||ev.heal)<800)next='次の一手は回復です。回復戦法か回復役を足し、下の武将別評価で役割が薄い武将から替えて比べ直してください。';
 else if(typeof ev.ctrl==='number'&&ev.ctrl<1.5)next='次の一手は制御です。麻痺・混乱・封撃のどれかで相手の初動を止める形を試してください。';
 else if((ev.def||0)>0&&ev.def<650)next='次の一手は防御です。被ダメ低下・統率上昇・回復のどれかを足して、火力を落とし過ぎないか比べ直してください。';
 else if((ev.fire||0)>0&&ev.fire<3200)next='次の一手は火力です。T継続ダメージも含め、発動率補助と速度順を合わせて伸ばしてください。';
 else next='数値は揃っています。対メタの「避ける相手」を先に確認し、別系統の部隊も用意して当てる側に回ってください。';
 panel.style.display='none';panel.innerHTML='';if(false)panel.innerHTML='<div class="wp-confidence-head"><b>判定の確かさ</b><span class="wp-confidence-badge'+(checks.length?' warn':'')+'">'+level+'</span><span>実戦勝率ではなく、編成同士の相対比較です</span></div>'
  +'<div class="wp-confidence-grid">'
  +'<div class="wp-confidence-item"><b>入力の完成度</b>'+esc(checks.length?checks.join('／'):'武将・追加戦法・COSTは判定できる形です')+'</div>'
  +'<div class="wp-confidence-item"><b>未確認の扱い</b>'+esc(unknownHei?'兵学候補が要確認の武将は、候補が確定するまで数値を固定値として扱わないでください。':'兵学候補の要確認表示はありません。未設定の兵学は加算されません。')+'</div>'
  +'<div class="wp-confidence-item"><b>対メタの読み方</b>当てやすい相手・避ける相手・対策をセットで見てください。兵種相性と速度順で結果は変わります。</div>'
  +'</div><div class="wp-next"><b>次の一手：</b>'+esc(next)+'</div>';
}

var FORMATION_META={
 '黒田弓':{troop:'弓兵',cost:20},'豊臣弓':{troop:'弓兵',cost:20},'立花足軽':{troop:'足軽',cost:20},
 '武田弓19':{troop:'弓兵',cost:19},'織田鉄砲':{troop:'鉄砲',cost:20},'武田騎兵':{troop:'騎兵',cost:20},
 '上杉騎馬':{troop:'騎兵',cost:20},'伊達鉄砲19':{troop:'鉄砲',cost:19},'龍造寺弓':{troop:'弓兵',cost:20},
 '徳川足軽19':{troop:'足軽',cost:19},'松永弓19':{troop:'弓兵',cost:19},'伊達鉄砲20':{troop:'鉄砲',cost:20},
 '北条騎兵':{troop:'騎兵',cost:20},'明智鉄砲S5':{troop:'鉄砲',cost:20}
};
var FAVORABLE_AGAINST={'騎兵':'足軽','弓兵':'騎兵','鉄砲':'弓兵','足軽':'鉄砲'};
function formationName(el){
 var a=el.querySelector('.longlife-name,.ev-tpl-link');
 return a?a.textContent.replace(/[›\s]/g,'').replace(/C(\d+)/,'$1'):'';
}
function formationSeason(el){
 var s=el.querySelector('.longlife-season,.ev-season');
 if(s)return seasonNumber(s.textContent);
 var a=el.querySelector('.longlife-name');
 return seasonNumber(a?a.getAttribute('data-season'):'');
}
/* 編成カードは各セクション先頭2段まで初期表示（2026-12-20 J指示）。
   列数は実レイアウトから数えるため、画面幅が変わっても2段基準を保つ。 */
var cardRowState={expanded:false,btn:null,sec:null,grid:null};
function cardColumns(){
 if(!cardRowState.grid)return 1;
 var cols=getComputedStyle(cardRowState.grid).gridTemplateColumns;
 var n=cols&&cols!=='none'?cols.trim().split(/\s+/).length:0;
 return n>0?n:1;
}
function refreshCardRows(){
 var st=cardRowState;if(!st.grid||!st.btn)return;
 var cards=[].slice.call(st.grid.querySelectorAll('.longlife-card'));
 var visible=cards.filter(function(c){return c.dataset.wpFilter!=='1';});
 var limit=cardColumns()*2;
 visible.forEach(function(c,i){c.classList.toggle('is-row-hidden',!st.expanded&&i>=limit);});
 cards.forEach(function(c){if(c.dataset.wpFilter==='1')c.classList.remove('is-row-hidden');});
 var remaining=visible.length-limit;
 st.btn.hidden=remaining<=0;
 st.btn.setAttribute('aria-expanded',st.expanded?'true':'false');
 st.btn.textContent=st.expanded?'閉じる':'もっと見る（残り'+remaining+'編成）';
 if(st.sec)st.sec.classList.toggle('is-collapsed',!st.expanded&&remaining>0);
}
function expandCardRows(){
 cardRowState.expanded=true;refreshCardRows();
}
window.__henseiExpandCard=function(card){
 expandCardRows();
};
function addFormationFilters(){
 if(!/hensei\.html$/.test(location.pathname)||document.getElementById('wp-formation-filters'))return;
 var anchor=document.querySelector('.longlife');
 if(!anchor)return;
 var box=document.createElement('section');
 box.id='wp-formation-filters';box.className='wp-formation-filters';box.setAttribute('aria-label','編成の絞り込み');
 box.innerHTML='<div class="wp-filter-head"><b>編成を絞り込む</b><span id="wp-filter-count" aria-live="polite"></span></div>'
  +'<label style="flex:1 1 220px;min-width:0">編成名・武将名<input id="wp-filter-q" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="例：黒田弓／伊達" aria-label="編成名・武将名で検索" style="min-height:28px;border:1px solid rgba(120,160,220,.45);border-radius:7px;background:#0a1d3d;color:#f4f8ff;padding:2px 7px;font-size:13px;width:100%;min-width:0;box-sizing:border-box"></label>'
  +'<label>相手兵種<select id="wp-filter-opponent"><option value="">すべて</option><option value="騎兵">騎兵に有利</option><option value="弓兵">弓兵に有利</option><option value="鉄砲">鉄砲に有利</option><option value="足軽">足軽に有利</option></select></label>'
  +'<label>使える時期<select id="wp-filter-season"><option value="">すべて</option><option value="1">S1で使える</option><option value="2">S2で使える</option><option value="3">S3で使える</option><option value="4">S4で使える</option><option value="5">S5で使える</option><option value="6">S6で使える</option></select></label>'
  +'<label>コスト<select id="wp-filter-cost"><option value="">すべて</option><option value="19">19コスト</option><option value="20">20コスト</option></select></label>'
  +'<button type="button" id="wp-filter-reset">解除</button>';
 anchor.parentNode.insertBefore(box,anchor);
 var items=[].slice.call(document.querySelectorAll('.longlife-card,.ev-table tbody tr'));
 function normQ(x){return String(x||'').toLowerCase().replace(/[\u30a1-\u30f6]/g,function(c){return String.fromCharCode(c.charCodeAt(0)-0x60);}).replace(/[\s　]+/g,'');}
 items.forEach(function(el){el._wpSearch=normQ(el.textContent);});
 function apply(){
  var opponent=document.getElementById('wp-filter-opponent').value;
  var season=Number(document.getElementById('wp-filter-season').value||0);
  var cost=Number(document.getElementById('wp-filter-cost').value||0);
  var q=normQ(document.getElementById('wp-filter-q').value);
  var shownRows=0,totalRows=0;
  items.forEach(function(el){
   var meta=FORMATION_META[formationName(el)]||{};
   var ok=(!opponent||meta.troop===FAVORABLE_AGAINST[opponent])
    &&(!season||formationSeason(el)<=season)
    &&(!cost||meta.cost===cost)
    &&(!q||el._wpSearch.indexOf(q)>=0);
   if(el.tagName==='TR'){el.hidden=!ok;totalRows++;if(ok)shownRows++;}
   else{el.dataset.wpFilter=ok?'':'1';el.hidden=!ok;}
  });
  document.getElementById('wp-filter-count').textContent=shownRows+' / '+totalRows+'編成';
  cardRowState.expanded=false;refreshCardRows();
 }
 var FIELDS=[['q','wp-filter-q'],['opp','wp-filter-opponent'],['season','wp-filter-season'],['cost','wp-filter-cost']];
 function syncUrl(){
  var u=new URL(location.href);
  FIELDS.forEach(function(f){var v=document.getElementById(f[1]).value;if(v)u.searchParams.set(f[0],v);else u.searchParams.delete(f[0]);});
  history.replaceState(null,'',u.pathname+u.search+u.hash);
 }
 function restoreFromUrl(){
  var p=new URLSearchParams(location.search);
  FIELDS.forEach(function(f){document.getElementById(f[1]).value=p.get(f[0])||'';});
 }
 var syncTimer=null;
 box.addEventListener('change',function(){apply();syncUrl();});
 document.getElementById('wp-filter-q').addEventListener('input',function(){
  apply();clearTimeout(syncTimer);syncTimer=setTimeout(syncUrl,300);
 });
 document.getElementById('wp-filter-reset').addEventListener('click',function(){
  box.querySelectorAll('select').forEach(function(s){s.value='';});
  document.getElementById('wp-filter-q').value='';apply();syncUrl();
 });
 addEventListener('popstate',function(){restoreFromUrl();apply();});
 restoreFromUrl();
 apply();
}

/* 編成まとめ選択ハイライト（2026-12-21 J承認・実機指摘）: 選択中以外を減光し、部隊名の右に「選択中」ラベル＋太い発光枠。
   次の操作（詳細／シミュレーター）が分かる導線ボタンも選択中カードにだけ出す。自動解除せず次の選択まで保持 */
window.__henseiSelect=function(targets){
 var list=(targets||[]).filter(Boolean);if(!list.length)return;
 document.querySelectorAll('.is-selected').forEach(function(el){el.classList.remove('is-selected');});
 document.querySelectorAll('.hensei-selected-label,.hensei-next-link').forEach(function(el){el.remove();});
 document.body.classList.add('hensei-selecting');
 list.forEach(function(el){
  el.classList.add('is-selected');
  var lab=document.createElement('span');lab.className='hensei-selected-label';lab.textContent='選択中';
  var name=el.querySelector('.ev-tpl-link,.longlife-name');
  if(name&&name.parentNode)name.parentNode.insertBefore(lab,name.nextSibling);
  else el.appendChild(lab);
  var href=name?name.getAttribute('href'):'';
  if(!href)return;
  var next=document.createElement('a');
  next.className='hensei-next-link';next.href=href;
  if(el.tagName==='TR'){
   next.textContent='シミュレーターで確認 ›';
   var td=el.querySelector('td.ev-name')||el.querySelector('td');
   if(td)td.appendChild(next);
  }else{
   /* テンプレカードは押すと詳細行へ移動する（gridのclickハンドラが拾う） */
   next.textContent='詳細を見る ›';
   el.appendChild(next);
  }
 });
};
function addHenseiTopButton(){
 if(document.getElementById('hensei-top-btn'))return;
 var btn=document.createElement('button');
 btn.type='button';btn.id='hensei-top-btn';btn.className='hensei-top-btn';
 btn.textContent='▲ TOP';btn.setAttribute('aria-label','ページ上部へ戻る');btn.hidden=true;
 btn.addEventListener('click',function(){window.scrollTo({top:0,behavior:'auto'});});
 document.body.appendChild(btn);
 var ticking=false;
 function onScroll(){
  if(ticking)return;ticking=true;
  requestAnimationFrame(function(){btn.hidden=window.scrollY<600;ticking=false;});
 }
 window.addEventListener('scroll',onScroll,{passive:true});onScroll();
}
function addLonglifeToggle(){
 if(!/hensei\.html$/.test(location.pathname))return;
 var sec=document.querySelector('.longlife');if(!sec||sec.querySelector('.longlife-toggle'))return;
 var grid=sec.querySelector('.longlife-grid');if(!grid)return;
 var btn=document.createElement('button');
 btn.type='button';btn.className='longlife-toggle';btn.setAttribute('aria-expanded','false');
 cardRowState.sec=sec;cardRowState.grid=grid;cardRowState.btn=btn;cardRowState.expanded=false;
 /* 部隊追加後も評価点降順を保つ（2026-12-20 J指示） */
 [].slice.call(grid.querySelectorAll('.longlife-card')).sort(function(a,b){
  var sa=parseFloat((a.querySelector('.longlife-score')||{}).textContent)||0;
  var sb=parseFloat((b.querySelector('.longlife-score')||{}).textContent)||0;
  return sb-sa;
 }).forEach(function(c){grid.appendChild(c);});
 /* テンプレ編成カードをタップすると下部の詳細カードへ移動（2026-12-21 J指示）。
    詳細カード側の編成名リンクがシミュレーター導線として残る。 */
 if(!document.getElementById('hensei-jump-style')){
  var jumpStyle=document.createElement('style');jumpStyle.id='hensei-jump-style';
  jumpStyle.textContent='.longlife-card{cursor:pointer}.ev-table tbody tr.is-highlight{outline:2px solid #f2c94c;outline-offset:-2px;box-shadow:0 0 14px rgba(242,201,76,.75)}';
  document.head.appendChild(jumpStyle);
 }
 grid.addEventListener('click',function(e){
  var card=e.target.closest?e.target.closest('.longlife-card'):null;
  if(!card)return;
  var name=card.querySelector('.longlife-name');
  var href=name?name.getAttribute('href'):'';
  var m=/[?&]tpl=(\d+)/.exec(href||'');
  if(!m)return;
  var link=document.querySelector('.ev-tpl-link[href="./?tpl='+m[1]+'#simulator"]');
  var row=link?link.closest('tr'):null;
  if(!row)return;
  e.preventDefault();
  if(row.hidden){
   var reset=document.getElementById('wp-filter-reset');
   if(reset)reset.click();else row.hidden=false;
  }
  row.scrollIntoView({behavior:'auto',block:'center'});
  window.__henseiSelect([card,row]);
 });
 /* 詳細カード同士のクリックでも選択が移り、そのカード位置へスライド移動する（2026-12-21 J指示）。
    部隊名リンク・「シミュレーターで確認」ボタンは従来どおりシミュレーターへ進む。 */
 var evBody=document.querySelector('.ev-table tbody');
 if(evBody)evBody.addEventListener('click',function(e){
  if(e.target.closest&&e.target.closest('a,button'))return;
  var row=e.target.closest?e.target.closest('tr'):null;
  if(!row||row.hidden)return;
  var link=row.querySelector('.ev-tpl-link');
  var m=/[?&]tpl=(\d+)/.exec(link?link.getAttribute('href')||'':'');
  var card=m?grid.querySelector('.longlife-name[href="./?tpl='+m[1]+'#simulator"]'):null;
  window.__henseiSelect([card?card.closest('.longlife-card'):null,row]);
  row.scrollIntoView({behavior:'smooth',block:'center'});
 });
 btn.addEventListener('click',function(){
  cardRowState.expanded=!cardRowState.expanded;refreshCardRows();
 });
 sec.appendChild(btn);
 addHenseiTopButton();
 refreshCardRows();
 var resizeTimer=0;
 window.addEventListener('resize',function(){
  clearTimeout(resizeTimer);resizeTimer=setTimeout(refreshCardRows,120);
 });
}
function addSupportLink(){
 if(document.getElementById('wp-support-link'))return;
 if(!/(ranking|hensei)\.html$/.test(location.pathname))return;
 var main=document.querySelector('main')||document.body;
 var p=document.createElement('p');
 p.id='wp-support-link';p.className='wp-support-link';
 p.innerHTML='役に立ったら <a href="'+base+'#support">ガチャ爆死応援キャンペーン</a> へ。ご支援は任意です。';
 main.appendChild(p);
}
function addOtherSheet(){
 /* スマホ「ガチャ爆死CP」は応援とプライバシーポリシーのシート */
 if(document.getElementById('app-sheet'))return;
 var dock=document.getElementById('adv-dock')||document.querySelector('.dock');
 if(!dock||dock.children.length<5)return;
 var last=dock.children[dock.children.length-1];
 if(!last||last.textContent.indexOf('ガチャ爆死')<0)return;
 var sheet=null;
 last.addEventListener('click',function(e){
  if(window.innerWidth>760)return;
  e.preventDefault();
  if(!sheet){
   sheet=document.createElement('div');sheet.id='app-sheet';
   sheet.innerHTML='<div class="sheet"><a href="'+base+'#support">ガチャ爆死CP<span>›</span></a><a href="'+base+'privacy.html">プライバシーポリシー<span>›</span></a></div>';
   document.body.appendChild(sheet);
   sheet.addEventListener('click',function(ev){if(ev.target===sheet)sheet.classList.remove('show')});
  }
  sheet.classList.toggle('show');
 });
}
function prefetchTabs(){
 /* 次のタブを空き時間に先読みし、タブ移動を軽くする（集計・保存には影響なし） */
 try{
  var conn=navigator.connection||{};
  if(conn.saveData||/2g/.test(conn.effectiveType||''))return;
  var urls=[base+'ranking.html',base+'hensei.html',base+'senpo.html',base+'simulator.html',base];
  var run=function(){
   urls.forEach(function(u){
    if(u===location.href)return;
    var l=document.createElement('link');l.rel='prefetch';l.href=u;l.as='document';
    document.head.appendChild(l);
   });
  };
  if(window.requestIdleCallback)requestIdleCallback(run,{timeout:4000});
  else setTimeout(run,2500);
 }catch(e){}
}
function init(){
 renderConfidence();prefetchTabs();addLonglifeToggle();addFormationFilters();/* 応援導線はフッターナビに一本化 */addOtherSheet();
 var result=document.getElementById('sim-result');
 if(result&&window.MutationObserver){
  var timer=0;new MutationObserver(function(){clearTimeout(timer);timer=setTimeout(renderConfidence,80);}).observe(result,{childList:true,subtree:true,characterData:true});
 }
 document.addEventListener('change',function(e){if(e.target&&e.target.closest&&e.target.closest('#simulator'))setTimeout(renderConfidence,120);},true);
 document.addEventListener('input',function(e){if(e.target&&e.target.closest&&e.target.closest('#simulator'))setTimeout(renderConfidence,250);},true);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
