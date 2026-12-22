(function(){
'use strict';
var css='.upg-panel{margin:14px 0;padding:14px;border:1px solid rgba(232,197,132,.45);border-radius:14px;background:rgba(10,22,42,.72);color:#e8edf5}'
+'.upg-panel h3{margin:0 0 10px;font-size:17px;font-weight:900;color:#ffd97a;letter-spacing:.06em;padding:3px 0 3px 10px;border-left:4px solid #e8c584;background:linear-gradient(90deg,rgba(232,197,132,.20),rgba(232,197,132,0) 72%);border-radius:0 6px 6px 0}.upg-panel p,.upg-panel li{font-size:13px;line-height:1.7}'
+'.upg-warn{color:#fdba74;font-weight:700}.upg-ok{color:#4ade80}'
+'.upg-chips{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.upg-chip{border:1px solid rgba(232,197,132,.5);background:transparent;color:#e8edf5;border-radius:999px;padding:6px 14px;cursor:pointer;font-size:13px}'
+'.upg-chip.on{background:#e8c584;color:#071426;font-weight:700}'
+'.upg-turn{border-top:1px solid rgba(255,255,255,.12);padding:6px 0;font-size:13px;line-height:1.7}'
+'.upg-turn-bar{display:block;height:6px;margin:3px 0 1px;border-radius:99px;background:rgba(255,255,255,.09);overflow:hidden}'
+'.upg-turn-bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#a87c1e,#e8c584)}'
+'.c-fire{color:#ff9d7a}.c-heal{color:#4ade80}.c-ctrl{color:#c4b5fd}.c-def{color:#7dd3fc}.c-dot{color:#ff9d9d}.c-total{color:#67e8f9}.c-1t{color:#fdba74}'
+'.upg-disc-label{display:block;font-weight:900;color:#ffd97a;font-size:15px;letter-spacing:.06em;margin:0 0 6px;padding:3px 0 3px 10px;border-left:4px solid #e8c584;background:linear-gradient(90deg,rgba(232,197,132,.20),rgba(232,197,132,0) 72%);border-radius:0 6px 6px 0}'
+'#upg-disclose-panel .upg-disc-tight{margin:0!important}'
+'@media(max-width:760px){.upg-panel{padding:12px}.upg-panel p,.upg-panel li,.upg-turn{font-size:12.5px}'
+'#upg-disclose-panel .upg-disc,#upg-disclose-panel .upg-disc-tight{margin:0 0 14px!important;line-height:1.85!important;overflow-wrap:anywhere}'
+'#upg-disclose-panel .upg-disc:last-child{margin-bottom:2px!important}'
+'.upg-disc-label{display:block;font-weight:900;color:#ffd97a;font-size:15px;letter-spacing:.06em;margin:0 0 6px;padding:3px 0 3px 10px;border-left:4px solid #e8c584;background:linear-gradient(90deg,rgba(232,197,132,.20),rgba(232,197,132,0) 72%);border-radius:0 6px 6px 0}'
+'}'
+'.upg-sent{display:block;text-wrap:pretty}'
+'.upg-sent+.upg-sent{margin-top:4px}';
var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
function esc(s){return String(s==null?'':s).replace(/[&<>\"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}

/* 1. 戦法一覧: 多重ラベル（主分類＋副タグ）・2軸フィルター（入手区分／分類）・検索拡大・並び替え
   独自実装。既存カードのメタ情報（種別・分類）と効果文からラベルを導出し、
   静的HTML（SEO・JSなし表示）はそのまま残す。 */
var senpoSearch=document.getElementById('senpo-search');
if(senpoSearch&&!document.getElementById('senpo-list-root')){
 var TYPE_ORDER=['指揮','受動','能動','突撃','兵種','陣形'];
 var CAT_ORDER=['兵刃','計略','回復','制御','防御','強化','弱体','継続ダメ','その他'];
 var EFFECT_TAGS=[['会心',/会心/],['奇策',/奇策/],['連撃',/連撃/],['浄化',/浄化/],
  ['封撃',/封撃/],['無策',/無策/],['混乱',/混乱/],['威圧',/威圧/],['挑発',/挑発/],
  ['牽制',/牽制/],['回避',/回避/],['反撃',/反撃/],['鉄壁',/鉄壁/],['吸収',/吸収/],
  ['中毒',/中毒/],['火傷',/火傷/],['水攻め',/水攻め/],['恐慌',/恐慌/],['萎縮',/萎縮/],
  ['離反',/離反/],['洞察',/洞察/],['準備',/準備/]];
 function normQ(x){return String(x||'').toLowerCase()
  .replace(/[\u30a1-\u30f6]/g,function(c){return String.fromCharCode(c.charCodeAt(0)-0x60);})
  .replace(/[\s　]+/g,'');}
 function catsOf(text){
  var cats=[];
  function add(c){if(cats.indexOf(c)<0)cats.push(c);}
  if(/継続|中毒|火傷|水攻め|恐慌/.test(text))add('継続ダメ');
  if(/制御|封撃|無策|混乱|威圧|挑発|牽制/.test(text))add('制御');
  if(/回復|救援|休養/.test(text))add('回復');
  if(/防御|被ダメージ|鉄壁|吸収|軽減|回避/.test(text))add('防御');
  if(/兵刃/.test(text))add('兵刃');
  if(/計略/.test(text))add('計略');
  if(/強化|会心|奇策|連撃/.test(text))add('強化');
  if(/弱体|萎縮|離反|低下|減少/.test(text))add('弱体');
  if(!cats.length)add('その他');
  return cats;
 }
 var cards=Array.prototype.slice.call(document.querySelectorAll('.senpo-card'));
 var sections=[];
 cards.forEach(function(card,idx){
  var sec=card.closest('section');
  if(sec&&sections.indexOf(sec)<0)sections.push(sec);
  var h2=sec?sec.querySelector('h2'):null;
  var secName=h2?h2.textContent:'';
  var category=/事件戦法/.test(secName)?'事件戦法':/^A戦法/.test(secName)?'A戦法':'S戦法';
  var classItems=Array.prototype.slice.call(card.querySelectorAll('.senpo-meta .is-class'));
  var type='',labelText='';
  classItems.forEach(function(el){
   var t=el.textContent.trim();
   var m=t.match(/^(指揮|受動|能動|突撃|兵種|陣形)/);
   if(m&&!type)type=m[1];
   else labelText+=(labelText?'・':'')+t;
  });
  var tokens=labelText.split('・').map(function(t){return t.replace(/（[^）]*）/g,'').trim();})
   .filter(function(t){return t&&t!=='固有のみ'&&t!=='守備軍専用';});
  var mainLabel=tokens[0]||'';
  var effectEl=card.querySelector('.senpo-effect');
  var effectText=effectEl?effectEl.textContent:'';
  var subTags=tokens.slice(1);
  EFFECT_TAGS.forEach(function(pair){
   if(pair[1].test(labelText+' '+effectText)&&subTags.indexOf(pair[0])<0&&pair[0]!==mainLabel)
    subTags.push(pair[0]);
  });
  /* 主分類を金色ラベル化し、副タグを短縮チップで並べる */
  classItems.forEach(function(el){
   if(el.textContent.trim()!==type&&labelText)el.classList.add('senpo-main-label');
  });
  var shownTags=subTags.slice(0,5),restTags=subTags.slice(5);
  if(shownTags.length){
   var row=document.createElement('p');row.className='senpo-tags';
   row.innerHTML='<span class="senpo-tags-label">副タグ</span>'+shownTags.map(function(t){
    return '<span class="senpo-tag">'+esc(t)+'</span>';}).join('')
    +(restTags.length?'<span class="senpo-tag is-more">ほか'+restTags.length+'</span>':'');
   var meta=card.querySelector('.senpo-meta');
   if(meta&&meta.parentNode)meta.parentNode.insertBefore(row,meta.nextSibling);
  }
  /* 内訳段階表示: 関係武将・交換条件・残りタグは details へ（PCは開いた状態） */
  var notes=Array.prototype.slice.call(card.querySelectorAll('.senpo-card-note,.senpo-sim-link'))
   .filter(function(el){return el.textContent.trim();});
  if(notes.length||restTags.length){
   var det=document.createElement('details');det.className='senpo-detail';
   if(window.innerWidth>760)det.open=true;
   var sum=document.createElement('summary');sum.textContent='内訳（関係武将・交換条件など）';
   det.appendChild(sum);
   if(restTags.length){
    var tp=document.createElement('p');tp.className='senpo-detail-tags';
    tp.textContent='効果タグ：'+subTags.join('・');det.appendChild(tp);
   }
   notes.forEach(function(el){det.appendChild(el);});
   card.appendChild(det);
  }
  var seasonM=(card.textContent.match(/S([1-6])〜/)||[])[1];
  card._senpo={
   idx:idx,category:category,type:type||'その他',main:mainLabel,
   cats:catsOf(labelText+' '+effectText),
   name:(card.querySelector('h3')||{}).textContent||'',
   season:seasonM?parseInt(seasonM,10):99,
   hay:normQ((card.getAttribute('data-search')||'')+' '+card.textContent+' '
     +category+' '+type+' '+labelText+' '+subTags.join(' '))
  };
 });
 senpoSearch.placeholder='戦法名・読み・武将名・効果名で検索（例：有備無患、封撃、黒田）';
 /* フィルターUI（入手区分／分類＋並び替え） */
 var state={category:'',cls:'',sort:'default'};
 /* 軸統合: 旧「カテゴリ（効果）」と「種別（発動）」は1軸「分類」に統合し排他選択。
    値は cat:兵刃 / type:指揮 の形で保持する。 */
 var AXES=[
  {key:'category',label:'入手区分',options:['事件戦法','S戦法','A戦法']},
  {key:'cls',label:'分類',options:CAT_ORDER.map(function(c){return 'cat:'+c;})
    .concat(TYPE_ORDER.map(function(t){return 'type:'+t;}))}
 ];
 function clsLabel(v){return v.replace(/^(cat|type):/,'');}
 function clsHit(d,v){
  if(!v)return true;
  return v.indexOf('cat:')===0?d.cats.indexOf(v.slice(4))>=0:d.type===v.slice(5);
 }
 var totalKinds=new Set(cards.map(function(c){
  var a=c.querySelector('h3 a');return a?a.getAttribute('href'):c.id;})).size;
 var panel=document.createElement('div');panel.className='senpo-filters';
 panel.setAttribute('aria-label','戦法フィルター');
 var chipRefs={};
 AXES.forEach(function(axis){
  var row=document.createElement('div');row.className='senpo-filter-row';
  row.innerHTML='<span class="senpo-filter-label">'+axis.label+'</span>';
  chipRefs[axis.key]={};
  [''].concat(axis.options).forEach(function(opt){
   var b=document.createElement('button');b.type='button';
   b.className='senpo-filter-chip'+(opt===''?' on':'');
   b.dataset.value=opt;b.textContent=opt?clsLabel(opt):'すべて';
   b.onclick=function(){state[axis.key]=opt;applySenpo();};
   chipRefs[axis.key][opt]=b;row.appendChild(b);
  });
  panel.appendChild(row);
 });
 var sortRow=document.createElement('div');sortRow.className='senpo-filter-row';
 sortRow.innerHTML='<span class="senpo-filter-label">並び替え</span>'
  +'<select id="senpo-sort" aria-label="戦法の並び替え">'
  +'<option value="default">掲載順</option><option value="name">戦法名順</option>'
  +'<option value="type">種別順</option><option value="main">主分類順</option>'
  +'<option value="season">成立シーズン順</option></select>'
  +'<button type="button" class="senpo-filter-chip" id="senpo-reset">絞り込みを解除</button>'
  +'<span class="senpo-filter-total">全'+totalKinds+'種・掲載'+cards.length+'件</span>';
 panel.appendChild(sortRow);
 var countEl=document.getElementById('senpo-count');
 /* 件数は検索欄右端の絶対配置のため、フィルターは見出しセクションの外へ置く */
 var headSec=senpoSearch.closest('section');
 if(headSec&&headSec.parentNode)headSec.parentNode.insertBefore(panel,headSec.nextSibling);
 else senpoSearch.parentNode.insertBefore(panel,senpoSearch.nextSibling);
 document.getElementById('senpo-sort').addEventListener('change',function(){
  state.sort=this.value;applySenpo();
 });
 document.getElementById('senpo-reset').onclick=function(){
  state={category:'',cls:'',sort:'default'};
  senpoSearch.value='';document.getElementById('senpo-sort').value='default';applySenpo();
 };
 function matches(card,exceptKey){
  var d=card._senpo;
  var q=senpoSearch.value.trim();
  if(q){
   var toks=q.split(/[\s　]+/).map(normQ).filter(Boolean);
   for(var i=0;i<toks.length;i++)if(d.hay.indexOf(toks[i])<0)return false;
  }
  if(exceptKey!=='category'&&state.category&&d.category!==state.category)return false;
  if(exceptKey!=='cls'&&!clsHit(d,state.cls))return false;
  return true;
 }
 function sortCards(){
  var grids={};
  cards.forEach(function(card){
   var g=card.parentNode;var key=sections.indexOf(card.closest('section'));
   (grids[key]=grids[key]||{grid:g,list:[]}).list.push(card);
  });
  Object.keys(grids).forEach(function(k){
   var list=grids[k].list.slice();
   list.sort(function(a,b){
    var x=a._senpo,y=b._senpo;
    if(state.sort==='name')return x.name.localeCompare(y.name,'ja')||x.idx-y.idx;
    if(state.sort==='type')return (TYPE_ORDER.indexOf(x.type)-TYPE_ORDER.indexOf(y.type))
      ||x.name.localeCompare(y.name,'ja');
    if(state.sort==='main')return (x.main||'').localeCompare(y.main||'','ja')
      ||x.name.localeCompare(y.name,'ja');
    if(state.sort==='season')return x.season-y.season||x.name.localeCompare(y.name,'ja');
    return x.idx-y.idx;
   });
   list.forEach(function(card){grids[k].grid.appendChild(card);});
  });
 }
 function applySenpo(){
  sortCards();
  var n=0;
  cards.forEach(function(card){
   var hit=matches(card,null);card.hidden=!hit;if(hit)n++;
  });
  sections.forEach(function(sec){
   var any=Array.prototype.some.call(sec.querySelectorAll('.senpo-card'),
    function(c){return !c.hidden;});
   sec.hidden=!any;
  });
  AXES.forEach(function(axis){
   Object.keys(chipRefs[axis.key]).forEach(function(opt){
    var b=chipRefs[axis.key][opt];
    var cnt=cards.filter(function(card){
     if(!matches(card,axis.key))return false;
     if(!opt)return true;
     var d=card._senpo;
     return axis.key==='cls'?clsHit(d,opt):d[axis.key]===opt;
    }).length;
    b.textContent=(opt?clsLabel(opt):'すべて')+'（'+cnt+'）';
    b.classList.toggle('on',state[axis.key]===opt);
    b.classList.toggle('is-zero',cnt===0&&state[axis.key]!==opt);
   });
  });
  if(countEl)countEl.textContent=n+'件表示';
 }
 /* 検索候補: 入力中に戦法名候補を検索欄直下へ出し、タップで確定（スマホで結果が埋もれない） */
 var sug=document.createElement('div');sug.className='senpo-suggest';sug.hidden=true;
 sug.setAttribute('role','listbox');sug.setAttribute('aria-label','戦法検索候補');
 var sugStyle=document.createElement('style');
 sugStyle.textContent='.senpo-head{position:relative}'
  +'.senpo-suggest{position:absolute;left:0;right:0;top:100%;z-index:80;max-height:min(52vh,380px);overflow-y:auto;border:1px solid rgba(232,197,132,.7);border-radius:12px;background:rgba(6,17,33,.98);box-shadow:0 14px 34px rgba(0,0,0,.55);padding:4px}'
  +'.senpo-suggest[hidden]{display:none}'
  +'.senpo-suggest-item{display:flex;align-items:center;gap:8px;width:100%;min-height:48px;box-sizing:border-box;padding:7px 10px;border:0;border-radius:9px;background:transparent;color:#f7ecd2;text-align:left;cursor:pointer;font-size:15px}'
  +'.senpo-suggest-item:active{background:rgba(232,197,132,.18)}'
  +'.senpo-suggest-item small{color:#aebdd2;font-size:12px;margin-left:auto;white-space:nowrap}'
  +'.senpo-suggest-none{padding:12px 10px;color:#cbd6e6;font-size:13.5px}'
  +'.senpo-filter-toggle{display:none;width:100%;margin:8px 0 0;padding:10px;border:1px solid rgba(232,197,132,.5);border-radius:10px;background:rgba(10,22,42,.72);color:#ffd97a;font-weight:800;cursor:pointer}'
  +'@media(max-width:760px){.senpo-filter-toggle{display:block}.senpo-filters.is-collapsed{display:none}}';
 document.head.appendChild(sugStyle);
 if(headSec)headSec.appendChild(sug);
 function renderSuggest(){
  var q=senpoSearch.value.trim();
  if(!q){sug.hidden=true;sug.innerHTML='';return;}
  var toks=q.split(/[\s　]+/).map(normQ).filter(Boolean);
  var hits=cards.filter(function(c){
   return toks.every(function(t){return c._senpo.hay.indexOf(t)>=0;});
  }).slice(0,12);
  if(!hits.length){sug.innerHTML='<div class="senpo-suggest-none">該当する戦法がありません</div>';}
  else sug.innerHTML=hits.map(function(c){
   var a=c.querySelector('h3 a');
   return '<button type="button" class="senpo-suggest-item" role="option" data-name="'+esc(c._senpo.name.trim())+'">'
    +esc(c._senpo.name.trim())+'<small>'+esc(c._senpo.category)+'・'+esc(c._senpo.type)+'</small></button>';
  }).join('');
  sug.hidden=false;
  Array.prototype.forEach.call(sug.querySelectorAll('.senpo-suggest-item'),function(btn){
   btn.addEventListener('mousedown',function(ev){ev.preventDefault();});
   btn.addEventListener('click',function(){
    senpoSearch.value=btn.getAttribute('data-name');
    sug.hidden=true;applySenpo();
    var card=cards.filter(function(c){return c._senpo.name.trim()===btn.getAttribute('data-name')&&!c.hidden;})[0];
    if(card)card.scrollIntoView({block:'start',behavior:'smooth'});
   });
  });
 }
 senpoSearch.addEventListener('input',function(){applySenpo();renderSuggest();});
 senpoSearch.addEventListener('focus',renderSuggest);
 document.addEventListener('click',function(ev){
  if(!ev.target.closest||(!ev.target.closest('.senpo-head')))sug.hidden=true;
 });
 /* スマホではフィルターを折りたたみ、検索結果を先に見せる */
 var ftoggle=document.createElement('button');ftoggle.type='button';
 ftoggle.className='senpo-filter-toggle';ftoggle.textContent='絞り込み条件を開く';
 if(window.innerWidth<=760)panel.classList.add('is-collapsed');
 ftoggle.onclick=function(){
  var c=panel.classList.toggle('is-collapsed');
  ftoggle.textContent=c?'絞り込み条件を開く':'絞り込み条件を閉じる';
 };
 panel.parentNode.insertBefore(ftoggle,panel);
 applySenpo();
}

/* 2. 武将詳細 逆引き（特性・伝授戦法の同所持） */
if(/\/busho\/[^/]+\.html$/.test(location.pathname)&&!/index\.html$/.test(location.pathname)){
 fetch('../data/busho.json').then(function(r){return r.json();}).then(function(d){
  var slug=location.pathname.split('/').pop().replace('.html','');
  var me=(d.busho||[]).filter(function(b){return b.slug===slug;})[0];if(!me)return;
  function traitNames(b){return (b.traits||[]).map(function(t){return t.replace(/^メイン：/,'').replace(/^凸\dで解放：/,'');});}
  var myTraits=traitNames(me);
  var sameTrait=(d.busho||[]).filter(function(b){return b.slug!==slug&&traitNames(b).some(function(t){return myTraits.indexOf(t)>=0;});});
  var sameDenju=(d.busho||[]).filter(function(b){return b.slug!==slug&&me.denju&&b.denju&&b.denju.name===me.denju.name;});
  var sec=document.createElement('section');sec.className='upg-panel';
  sec.innerHTML='<h3>逆引き索引</h3>'
   +'<p>伝授戦法「'+esc(me.denju?me.denju.name:'')+'」の同所持：'+(sameDenju.length?sameDenju.map(function(b){return '<a href="'+esc(b.slug)+'.html">'+esc(b.name)+'</a>';}).join('、'):'他にいません')+'</p>'
   +'<p>同じ特性を持つ武将（'+sameTrait.length+'名）：'+sameTrait.slice(0,20).map(function(b){return '<a href="'+esc(b.slug)+'.html">'+esc(b.name)+'</a>';}).join('、')+(sameTrait.length>20?' ほか':'')+'</p>';
  var main=document.querySelector('main')||document.body;main.appendChild(sec);
 }).catch(function(){});
}

/* 3-4. シミュレーター 前提・入力検証・ターン分布（本表示） */
/* 戦法種別でターン分布を変える分布モデル（係数は推定・第3バッチで本表示化、係数自体は変更なし）。
   指揮=開戦前から効き序盤厚め／受動=全ターン均し／能動=発動率で各ターン（1Tは制御で止まりやすく薄め、準備戦法は発動が遅れる）／
   突撃=通常攻撃連動で損耗とともに低下。さらに回復=序盤過剰・中盤ピーク・後半実効低下、制御=序盤ほど価値高、防御=序盤の受け止め厚め、
   T継続ダメ=付与後のターンに計上し後半に伸びる。分布の合計は総期待値の各項目と一致させる（丸め誤差は最大剰余法で吸収）。 */
var senpoByName=null;
if(document.getElementById('sim-result')){
 (window.__shinsenSenpoData?window.__shinsenSenpoData():fetch('data/senpo.json').then(function(r){return r.json();})).then(function(d){
  senpoByName={};(d.senpo||[]).forEach(function(x){senpoByName[x.name]=x;});
 }).catch(function(){senpoByName={};});
}
var PROFILE={
 '指揮':[1.25,1.15,1.05,1,0.95,0.9,0.85,0.85],
 '受動':[0.9,0.95,1,1,1.02,1.02,1.05,1.05],
 '能動':[0.85,1,1.02,1.02,1,1,0.98,0.95],
 '準備':[0,0.6,1.15,1.15,1.1,1.1,1.05,1],
 '突撃':[1.15,1.1,1.05,1,0.95,0.9,0.85,0.8],
 '兵種':[1,1,1,1,1,1,1,1],'陣形':[1.1,1.05,1,1,0.98,0.98,0.95,0.95],
 '通常':[1.08,1.05,1.02,1,0.97,0.94,0.9,0.86]};
var METRIC_MOD={
 fire:[1,1,1,1,1,1,1,1],
 heal:[0.55,0.85,1.05,1.1,1.05,0.95,0.85,0.75],
 ctrl:[1.35,1.2,1.1,1,0.9,0.8,0.7,0.6],
 def:[1.2,1.1,1.05,1,0.95,0.9,0.85,0.8],
 dot:[0.3,0.7,1,1.1,1.15,1.15,1.1,1.05]};
var METRIC_RE={
 fire:/兵刃|計略|ダメージ|会心|奇策|火傷|中毒/,
 heal:/回復|救援|休養/,ctrl:/制御|封撃|威圧|混乱|挑発|無力|無策/,
 def:/防御|鉄壁|被ダメージ|吸収|軽減/,dot:/中毒|火傷|水攻め|恐慌|継続/};
function tacticKind(cls,effect){
 if(/準備/.test(effect||'')&&/能動/.test(cls))return '準備';
 var m=String(cls||'').match(/指揮|受動|能動|突撃|兵種|陣形/);
 return m?m[0]:'能動';
}
function collectTactics(slots,byName){
 var list=[];
 slots.forEach(function(s){
  var b=byName[s.name]||{};
  if(b.koyu)list.push({name:b.koyu,cls:b.koyuCls||'',effect:''});
  (s.tac||[]).forEach(function(t){if(!t)return;
   var x=senpoByName&&senpoByName[t];
   list.push({name:t,cls:x?x.classification:'',effect:x?x.effect:''});});
 });
 return list;
}
function distribute(total,tactics,metric){
 var rel=tactics.filter(function(t){return METRIC_RE[metric].test(t.cls+' '+t.effect)||(metric==='fire'&&/突撃|能動/.test(t.cls));});
 if(!rel.length)rel=tactics;
 var w=[0,0,0,0,0,0,0,0];
 rel.forEach(function(t){var p=PROFILE[tacticKind(t.cls,t.effect)];
  for(var i=0;i<8;i++)w[i]+=p[i];});
 if(metric==='fire'){for(var i=0;i<8;i++)w[i]+=PROFILE['通常'][i]*1.5;} /* 通常攻撃分 */
 var mod=METRIC_MOD[metric],sum=0;
 for(var i=0;i<8;i++){w[i]*=mod[i];sum+=w[i];}
 if(!sum)return [0,0,0,0,0,0,0,0];
 return w.map(function(x){return total*x/sum;});
}
function roundExact(vals,dec){
 var f=Math.pow(10,dec),target=Math.round(vals.reduce(function(a,b){return a+b;},0)*f);
 var base=vals.map(function(v){return Math.floor(v*f);});
 var rest=target-base.reduce(function(a,b){return a+b;},0);
 var order=vals.map(function(v,i){return [v*f-base[i],i];}).sort(function(a,b){return b[0]-a[0];});
 for(var k=0;k<rest&&k<8;k++)base[order[k][1]]++;
 return base.map(function(v){return v/f;});
}
function simPanel(){
 var res=document.getElementById('sim-result');if(!res||!window.__simGetState)return;
 var panel=document.getElementById('upg-sim-panel');
 if(!panel){panel=document.createElement('section');panel.id='upg-sim-panel';panel.className='upg-panel';}
 /* 表示順: 総合評価(sim-result)→武将別期待値→次の一手→前提条件・入力検証→判定の開示 */
 var anchor=document.getElementById('sim-next')||document.getElementById('sim-perwarlord')||res;
 if(anchor.parentNode===res.parentNode&&panel.previousSibling!==anchor)
  res.parentNode.insertBefore(panel,anchor.nextSibling);
 var stt;try{stt=window.__simGetState();}catch(e){return;}
 var slots=(stt.slots||[]).filter(function(s){return s.name;});
 if(!slots.length){panel.innerHTML='<h3>前提条件・入力検証</h3><p>武将を選ぶと前提条件と検証結果を表示します。</p>';return;}
 var byName=window.__simByName||{};
 var cost=slots.reduce(function(a,s){return a+(byName[s.name]?byName[s.name].cost:0);},0);
 var warns=[];
 if(cost>20)warns.push('COST上限超過：合計COST'+cost+'（上限20）');
 var names=slots.map(function(s){return s.name;});
 names.forEach(function(n,i){if(names.indexOf(n)!==i)warns.push('武将重複：'+n);});
 var tacs=[];slots.forEach(function(s){(s.tac||[]).forEach(function(t){if(t)tacs.push(t);});});
 tacs.forEach(function(t,i){if(tacs.indexOf(t)!==i)warns.push('戦法重複：'+t);});
 slots.forEach(function(s){if(!(s.tac||[]).filter(Boolean).length)warns.push(s.name+'：戦法未設定');});
 var premise='兵種：'+esc(stt.heishu||'未選択')+'／シーズン：'+esc(stt.season||'未選択')+'／合計COST'+cost
  +'／'+slots.map(function(s){return esc(s.name)+' 凸'+s.totsu+' Lv'+s.lv;}).join('、');
 var html='<h3>前提条件・入力検証</h3><p>'+premise+'</p>'
  +(warns.length?'<p class="upg-warn">警告：'+warns.map(esc).join('／')+'</p>':'<p class="upg-ok">入力検証：問題なし</p>');
 var out=window.__simLastResult;
 if(out&&out.ev){
  var ev=out.ev,fire=+ev.fire||0,heal=+(ev.healEff!=null?ev.healEff:ev.heal)||0,ctrl=+ev.ctrl||0,def=+ev.def||0;
  var order=slots.slice().sort(function(a,b){return ((byName[b.name]||{}).stats||{})['速度']-((byName[a.name]||{}).stats||{})['速度'];});
  var dot=out.dot?+out.dot.total||0:0;
  var tactics=collectTactics(slots,byName);
  var kinds={};tactics.forEach(function(t){var k=tacticKind(t.cls,t.effect);kinds[k]=(kinds[k]||0)+1;});
  var dFire=roundExact(distribute(fire,tactics,'fire'),0),
      dHeal=roundExact(distribute(heal,tactics,'heal'),0),
      dCtrl=roundExact(distribute(ctrl,tactics,'ctrl'),2),
      dDef=roundExact(distribute(def,tactics,'def'),0),
      dDot=roundExact(distribute(dot,tactics,'dot'),0);
  var totalAll=fire+heal+def,cum=0;
  html+='<h3>ターン分布（8ターン期待値の内訳）</h3><p>期待値ベースの本表示です。各項目の8ターン合計は総期待値の内訳と一致します（丸め誤差は吸収済み）。'
   +'ターンへの配分は戦法種別（'+Object.keys(kinds).map(function(k){return k+kinds[k];}).join('・')+'）によるモデル配分で、係数は推定です：'
   +'指揮は序盤厚め、準備戦法は発動が遅れ、突撃は通常攻撃連動で後半低下、回復は中盤ピークで後半実効低下、制御は序盤ほど価値高、T継続ダメは付与後に伸びます。'
   +'ここは解析期待値のため試行回数による誤差はなく、勝率の95%区間とは別です。実戦の発動・対象選択は確率で変動します。</p>'
   +'<p>速度順：'+order.map(function(s){return esc(s.name)+'（速度'+(((byName[s.name]||{}).stats||{})['速度']||'-')+'）';}).join(' → ')+'</p>';
  var turnTotals=[],turnMax=0;
  for(var tt=0;tt<8;tt++){turnTotals[tt]=dFire[tt]+dHeal[tt]+dDef[tt];if(turnTotals[tt]>turnMax)turnMax=turnTotals[tt];}
  for(var t=0;t<8;t++){
   cum+=turnTotals[t];
   html+='<div class="upg-turn">'+(t+1)+'T：<span class="c-fire">火力 約'+dFire[t].toLocaleString()+'%</span>'
    +'／<span class="c-heal">回復量 約'+dHeal[t].toLocaleString()+'%</span>'
    +'／<span class="c-ctrl">制御 約'+dCtrl[t].toFixed(2)+'回分</span>'
    +'／<span class="c-def">防御・吸収率 約'+dDef[t].toLocaleString()+'%</span>'
    +(dot?'／<span class="c-dot">T継続ダメ 約'+dDot[t].toLocaleString()+'%</span>':'')
    +'（このターン '+(totalAll?Math.round(turnTotals[t]/totalAll*100):0)+'%／累計 '+(totalAll?Math.round(cum/totalAll*100):0)+'%）'
    +'<span class="upg-turn-bar" aria-hidden="true"><i style="width:'+(turnMax?Math.round(turnTotals[t]/turnMax*100):0)+'%"></i></span></div>';
  }
  html+='<div class="upg-turn">合計：<span class="c-fire">火力 '+Math.round(fire).toLocaleString()+'%</span>'
   +'／<span class="c-heal">回復量 '+Math.round(heal).toLocaleString()+'%</span>'
   +'／<span class="c-ctrl">制御 約'+ctrl.toFixed(2)+'回分</span>'
   +'／<span class="c-def">防御・吸収率 '+Math.round(def).toLocaleString()+'%</span>'
   +(dot?'／<span class="c-dot">T継続ダメ 約'+Math.round(dot).toLocaleString()+'%</span>':'')
   +'／<span class="c-total">総期待値 '+Math.round(totalAll).toLocaleString()+'pt</span></div>';
 }
 if(panel.innerHTML!==html)panel.innerHTML=html;
}
if(document.getElementById('sim-result')){setInterval(simPanel,800);simPanel();}

/* 5. 差別化: スコア定義・変動幅の開示／不足分レコメンド／公開既定OFF */
function disclosePanel(){
 var res=document.getElementById('sim-result');if(!res||!window.__simGetState)return;
 var panel=document.getElementById('upg-disclose-panel');
 if(!panel){panel=document.createElement('section');panel.id='upg-disclose-panel';panel.className='upg-panel';}
 var sim=document.getElementById('upg-sim-panel');
 var danchor=(sim&&sim.parentNode===res.parentNode)?sim:(document.getElementById('sim-next')||document.getElementById('sim-perwarlord')||res);
 if(danchor.parentNode===res.parentNode&&panel.previousSibling!==danchor)
  res.parentNode.insertBefore(panel,danchor.nextSibling);
 var stt;try{stt=window.__simGetState();}catch(e){return;}
 var slots=(stt.slots||[]).filter(function(s){return s.name;});
 var out=window.__simLastResult;
 var html='<h3>判定の開示</h3>'
  +'<p class="upg-disc"><span class="upg-disc-label">総合評価</span><span class="upg-sent"><span style="color:#f4d98c;font-weight:900">総合評価</span>は、<span style="color:#ff9d7a;font-weight:900">火力</span>・<span style="color:#4ade80;font-weight:900">回復量</span>・<span style="color:#c4b5fd;font-weight:900">制御</span>・<span style="color:#7dd3fc;font-weight:900">防御/吸収率</span>のバランスと安定度を合わせた点数です。</span><span class="upg-sent">合わせ方の細かい配分は非公開です。</span></p>'
  +'<p class="upg-disc"><span class="upg-disc-label">総期待値・1T期待値・支援</span><span class="upg-sent"><span style="color:#67e8f9;font-weight:900">総期待値</span>は、<span style="color:#ff9d7a;font-weight:900">火力</span>＋<span style="color:#4ade80;font-weight:900">回復量（実際に効く分）</span>＋<span style="color:#7dd3fc;font-weight:900">防御/吸収率</span>の合計を点数化したもので、単位はptです（確率ではありません）。</span><span class="upg-sent"><span style="color:#fdba74;font-weight:900">1T期待値</span>は<span style="color:#67e8f9;font-weight:900">総期待値</span>を8で割った、1ターンあたりの目安です。</span><span class="upg-sent"><span style="color:#fbbf24;font-weight:900">支援</span>は<span style="color:#67e8f9;font-weight:900">総期待値</span>に入れず、別に表示します。</span></p>'
  +'<p class="upg-disc"><span class="upg-disc-label">見方</span><span class="upg-sent"><span style="color:#c4b5fd;font-weight:900">制御</span>で相手を止める編成や、<span style="color:#4ade80;font-weight:900">回復量</span>で長く戦う編成は、<span style="color:#67e8f9;font-weight:900">総期待値</span>が低くても勝ちやすいことがあります。</span><span class="upg-sent"><span style="color:#ffe9ae;font-weight:900">速度</span>は、先に動けるかと発動順に影響します。</span><span class="upg-sent"><span style="color:#ff9d9d;font-weight:900">T継続ダメ</span>は<span style="color:#ff9d7a;font-weight:900">火力</span>の内訳なので、<span style="color:#67e8f9;font-weight:900">総期待値</span>に二重に足しません。</span><span class="upg-sent"><span style="color:#4ade80;font-weight:900">回復量</span>は、余る分を除いた実際に効く量です。</span></p>'
  +'<p class="upg-disc"><span class="upg-disc-label">期待値の計算方法</span><span class="upg-sent">期待値は8ターン分を、発動する確率込みで計算しています。</span><span class="upg-sent">乱数で何度も試す方法ではないため、試行回数による誤差はありません。</span><span class="upg-sent">戦法の対象数・大将技・兵種の相性も反映し、新しい戦報の実測で随時直しています。</span><span class="upg-sent">能動戦法の発動実効と比翼連理・三州総大将は、実戦の戦報集計で検証し期待値へ反映済みです。</span><span class="upg-sent">ただし実戦では、発動するか・誰に当たるかで結果が変わります。</span></p>';
 if(out&&out.ev){
  var ev=out.ev,fire=+ev.fire||0,heal=+(ev.healEff!=null?ev.healEff:ev.heal)||0,ctrl=+ev.ctrl||0,def=+ev.def||0;
  var total=fire+heal+def;
  /* 変動幅の目安: 制御が薄い・火力集中ほど実戦の振れが大きいという推定（試作） */
  var swing=Math.round(Math.min(35,Math.max(8,22-ctrl*2+(fire>5000?5:0))));
  html+='<p class="upg-disc"><span class="upg-disc-label">変動幅</span><span class="upg-sent">変動幅は、実戦で結果がどれくらい振れるかの目安です。</span><span class="upg-sent"><span style="color:#c4b5fd;font-weight:900">制御</span>が厚い編成ほど、振れは小さくなります。</span><span class="upg-sent">この編成では<span style="color:#67e8f9;font-weight:900">総期待値</span> '+Math.round(total).toLocaleString()+'ptに対して±約'+swing+'%（約'+Math.round(total*(1-swing/100)).toLocaleString()+'pt〜約'+Math.round(total*(1+swing/100)).toLocaleString()+'pt）です。</span></p>';
  var lacks=[];
  if(slots.length<3)lacks.push('あと武将'+(3-slots.length)+'名');
  var tacMissing=slots.reduce(function(a,s){return a+(2-(s.tac||[]).filter(Boolean).length);},0);
  if(tacMissing>0)lacks.push('あと戦法'+tacMissing+'つ');
  if(heal<500)lacks.push('回復が薄い（回復量'+Math.round(heal)+'%）');
  if(ctrl<1)lacks.push('制御が薄い（約'+ctrl.toFixed(1)+'回分）');
  if(def<500)lacks.push('耐久が薄い（防御・吸収率'+Math.round(def)+'%）');
  html+='<p class="upg-disc"><span class="upg-disc-label">不足分レコメンド</span><span class="upg-sent">不足分レコメンドは、<span style="color:#4ade80;font-weight:900">回復</span>・<span style="color:#c4b5fd;font-weight:900">制御</span>・耐久のうち薄いところを示します。</span><span class="upg-sent">この編成：'+(lacks.length?lacks.map(esc).join('／'):'大きな不足なし')+'</span></p>';
 }else{
  html+='<p class="upg-disc"><span class="upg-disc-label">変動幅・不足分</span><span class="upg-sent">武将を選ぶと変動幅と不足分を表示します。</span></p>';
 }
 html+='<p class="upg-disc"><span class="upg-disc-label">保存・共有</span><span class="upg-sent">編成の保存・共有は、本人が操作したときだけ行います。</span><span class="upg-sent">自動公開はしません（公開は既定OFF）。</span></p>';
 if(panel.innerHTML!==html)panel.innerHTML=html;
}
if(document.getElementById('sim-result')){setInterval(disclosePanel,1000);disclosePanel();}

/* 6. 全体検索グループ表示（試作） */
var bushoInput=document.getElementById('busho-search-input');
if(bushoInput){
 var gbox=document.createElement('div');gbox.id='upg-search-groups';gbox.className='upg-panel';gbox.style.display='none';
 var searchWrap=bushoInput.closest('.busho-search-wrap')||bushoInput.parentNode;
 if(searchWrap.parentNode)searchWrap.parentNode.insertBefore(gbox,searchWrap.nextSibling);
 else document.body.appendChild(gbox);
 var gdata=null;
 bushoInput.addEventListener('input',function(){
  var q=bushoInput.value.trim();
  if(q.length<1){gbox.style.display='none';return;}
  function render(){
   if(!gdata)return;
   var bs=gdata.busho.filter(function(b){return (b.name+b.reading+(b.faction||'')).indexOf(q)>=0;}).slice(0,5);
   var ss=gdata.senpo.filter(function(s){return s.name.indexOf(q)>=0;}).slice(0,5);
   if(!bs.length&&!ss.length){gbox.style.display='none';return;}
   gbox.innerHTML='<h3>検索候補</h3>'
    +(bs.length?'<p>武将：'+bs.map(function(b){return '<a href="busho/'+esc(b.slug)+'.html">'+esc(b.name)+(b.pre_release?'（実装前）':'')+'</a>';}).join('、')+'</p>':'')
    +(ss.length?'<p>戦法：'+ss.map(function(s){return '<a href="senpo.html">'+esc(s.name)+'</a>';}).join('、')+'</p>':'');
   gbox.style.display='';
  }
  if(gdata)render();
  else Promise.all([fetch('data/busho.json').then(function(r){return r.json();}),
                    (window.__shinsenSenpoData?window.__shinsenSenpoData():fetch('data/senpo.json').then(function(r){return r.json();}))])
   .then(function(a){gdata={busho:a[0].busho||[],senpo:a[1].senpo||[]};render();}).catch(function(){});
 });
}
})();
