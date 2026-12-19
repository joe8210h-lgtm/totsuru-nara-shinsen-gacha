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
 return a?a.textContent.replace(/[›\s]/g,''):'';
}
function formationSeason(el){
 var s=el.querySelector('.longlife-season,.ev-season');
 return seasonNumber(s?s.textContent:'');
}
function addFormationFilters(){
 if(!/hensei\.html$/.test(location.pathname)||document.getElementById('wp-formation-filters'))return;
 var anchor=document.querySelector('.longlife');
 if(!anchor)return;
 var box=document.createElement('section');
 box.id='wp-formation-filters';box.className='wp-formation-filters';box.setAttribute('aria-label','編成の絞り込み');
 box.innerHTML='<div class="wp-filter-head"><b>編成を絞り込む</b><span id="wp-filter-count" aria-live="polite"></span></div>'
  +'<label>相手兵種<select id="wp-filter-opponent"><option value="">すべて</option><option value="騎兵">騎兵に有利</option><option value="弓兵">弓兵に有利</option><option value="鉄砲">鉄砲に有利</option><option value="足軽">足軽に有利</option></select></label>'
  +'<label>使える時期<select id="wp-filter-season"><option value="">すべて</option><option value="1">S1で使える</option><option value="2">S2で使える</option><option value="3">S3で使える</option><option value="4">S4で使える</option><option value="5">S5で使える</option><option value="6">S6で使える</option></select></label>'
  +'<label>コスト<select id="wp-filter-cost"><option value="">すべて</option><option value="19">19コスト</option><option value="20">20コスト</option></select></label>'
  +'<button type="button" id="wp-filter-reset">解除</button>';
 anchor.parentNode.insertBefore(box,anchor);
 var items=[].slice.call(document.querySelectorAll('.longlife-card,.ev-table tbody tr'));
 function apply(){
  var opponent=document.getElementById('wp-filter-opponent').value;
  var season=Number(document.getElementById('wp-filter-season').value||0);
  var cost=Number(document.getElementById('wp-filter-cost').value||0);
  var shownRows=0,totalRows=0;
  items.forEach(function(el){
   var meta=FORMATION_META[formationName(el)]||{};
   var ok=(!opponent||meta.troop===FAVORABLE_AGAINST[opponent])
    &&(!season||formationSeason(el)<=season)
    &&(!cost||meta.cost===cost);
   el.hidden=!ok;
   if(el.tagName==='TR'){totalRows++;if(ok)shownRows++;}
  });
  document.getElementById('wp-filter-count').textContent=shownRows+' / '+totalRows+'編成';
  if(opponent||season||cost){anchor.classList.remove('is-collapsed');var tg=anchor.querySelector('.longlife-toggle');if(tg){tg.setAttribute('aria-expanded','true');tg.textContent='上位のみ表示';}}
 }
 box.addEventListener('change',apply);
 document.getElementById('wp-filter-reset').addEventListener('click',function(){
  box.querySelectorAll('select').forEach(function(s){s.value='';});apply();
 });
 apply();
}

function addLonglifeToggle(){
 if(!/hensei\.html$/.test(location.pathname))return;
 var sec=document.querySelector('.longlife');if(!sec||sec.querySelector('.longlife-toggle'))return;
 var grid=sec.querySelector('.longlife-grid');if(!grid)return;
 var total=grid.querySelectorAll('.longlife-card').length;if(total<=6)return;
 sec.classList.add('is-collapsed');
 var btn=document.createElement('button');
 btn.type='button';btn.className='longlife-toggle';btn.setAttribute('aria-expanded','false');
 btn.textContent='全'+total+'編成を表示';
 btn.addEventListener('click',function(){
  var collapsed=sec.classList.toggle('is-collapsed');
  btn.setAttribute('aria-expanded',collapsed?'false':'true');
  btn.textContent=collapsed?('全'+total+'編成を表示'):'上位のみ表示';
 });
 sec.appendChild(btn);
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
 renderConfidence();prefetchTabs();addFormationFilters();addLonglifeToggle();/* 応援導線はフッターナビに一本化 */addOtherSheet();
 var result=document.getElementById('sim-result');
 if(result&&window.MutationObserver){
  var timer=0;new MutationObserver(function(){clearTimeout(timer);timer=setTimeout(renderConfidence,80);}).observe(result,{childList:true,subtree:true,characterData:true});
 }
 document.addEventListener('change',function(e){if(e.target&&e.target.closest&&e.target.closest('#simulator'))setTimeout(renderConfidence,120);},true);
 document.addEventListener('input',function(e){if(e.target&&e.target.closest&&e.target.closest('#simulator'))setTimeout(renderConfidence,250);},true);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
