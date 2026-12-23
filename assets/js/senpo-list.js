'use strict';
/* 戦法一覧: 編成まとめ形式のカード格納＋後読み込み（2026-12-20 J指示）
   初期HTMLは各セクション先頭2段分のみ。残りは data/senpo.json から
   「もっと見る」押下時・検索/絞り込み時に生成し、結果だけ描画する。 */
(function(){
var root=document.getElementById('senpo-list-root');
if(!root)return;
var input=document.getElementById('senpo-search');
var countEl=document.getElementById('senpo-count');

/* 拓印戦法（限定）: 2026-12-19 J提供一覧で確定。効果文は未収録のため推測で書かない */
var TAKU=[
 {name:'赤備え隊・拓',season:'S4',note:'武田家勢力特性「武田精鋭」で選択（全武将習得可）',base:'senpo/akazonaetai.html',baseName:'赤備え隊'},
 {name:'甲斐弓騎兵・拓',season:'S4',note:'武田家勢力特性「武田精鋭」で選択（全武将習得可）',base:'senpo/kaikyuukihei.html',baseName:'甲斐弓騎兵'},
 {name:'所向無敵・拓',season:'S6',note:'時勢英傑「榊原康政」の特別強化で選択（榊原康政のみ習得可）',base:'senpo/shokoumuteki.html',baseName:'所向無敵'},
 {name:'乱世の華・拓',season:'S6',note:'時勢英傑「今川義元」の特別強化で選択（今川義元のみ習得可）',base:'senpo/ranseinohana.html',baseName:'乱世の華'},
 {name:'千軍辟易・拓',season:'S6',note:'時勢英傑「浅井長政」の特別強化で選択（浅井長政のみ習得可）',base:'senpo/sengunhekieki.html',baseName:'千軍辟易'},
 {name:'縦横馳突・拓',season:'S6',note:'時勢英傑「十河一存」の特別強化で選択（十河一存のみ習得可）',base:'senpo/juuouchitotsu.html',baseName:'縦横馳突'}
];

var TYPE_ORDER=['指揮','受動','能動','突撃','兵種','陣形'];
var CAT_ORDER=['兵刃','計略','回復','制御','防御','強化','弱体','継続ダメ','その他'];
var EFFECT_TAGS=[['会心',/会心/],['奇策',/奇策/],['連撃',/連撃/],['浄化',/浄化/],
 ['封撃',/封撃/],['無策',/無策/],['混乱',/混乱/],['威圧',/威圧/],['挑発',/挑発/],
 ['牽制',/牽制/],['回避',/回避/],['反撃',/反撃/],['鉄壁',/鉄壁/],['吸収',/吸収/],
 ['中毒',/中毒/],['火傷',/火傷/],['水攻め',/水攻め/],['恐慌',/恐慌/],['萎縮',/萎縮/],
 ['離反',/離反/],['洞察',/洞察/],['準備',/準備/]];

function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){
 return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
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

/* セクション定義 */
var sections=[].slice.call(root.querySelectorAll('.senpo-section')).map(function(sec){
 return {el:sec,key:sec.dataset.section,grid:sec.querySelector('.senpo-grid'),
  btn:sec.querySelector('.senpo-toggle'),expanded:false,models:[],rendered:0};
});
var byKey={};sections.forEach(function(s){byKey[s.key]=s;});

var state={category:'',cls:'',sort:'default'};
var models=null,bushoSlug={},loadPromise=null;

function columns(){
 var g=sections[0].grid;
 var cols=getComputedStyle(g).gridTemplateColumns;
 var n=cols&&cols!=='none'?cols.trim().split(/\s+/).length:0;
 return n>0?n:1;
}
function rowLimit(){return columns()*2;}

function modelFromItem(it,category,idx){
 var parts=String(it.classification||'').split('｜');
 var typeRaw=(parts[0]||'').trim();
 var m=typeRaw.match(/^(指揮|受動|能動|突撃|兵種|陣形)/);
 var type=m?m[1]:'その他';
 var labelText=parts.slice(1).join('・');
 var tokens=labelText.split('・').map(function(t){return t.replace(/（[^）]*）/g,'').trim();})
  .filter(function(t){return t&&t!=='固有のみ'&&t!=='守備軍専用';});
 var mainLabel=tokens[0]||'';
 var subTags=tokens.slice(1);
 EFFECT_TAGS.forEach(function(pair){
  if(pair[1].test(labelText+' '+(it.effect||''))&&subTags.indexOf(pair[0])<0&&pair[0]!==mainLabel)
   subTags.push(pair[0]);
 });
 var seasonNum=it.season?parseInt(String(it.season).replace('S',''),10)||99:99;
 return {idx:idx,item:it,category:category,
  section:category==='S戦法'?'s':category==='A戦法'?'a':'event',
  type:type,typeRaw:typeRaw,labelText:labelText,main:mainLabel,subTags:subTags,
  cats:catsOf(labelText+' '+(it.effect||'')),
  name:it.name,season:seasonNum,
  hay:normQ(it.name+' '+(it.reading||'')+' '+(it.classification||'')+' '+(it.owner||'')+' '
   +(it.exchange||'')+' '+(it.effect||'')+' '+category+' '+type+' '+labelText+' '+subTags.join(' ')
   +' '+((it.search_aliases||[]).join(' ')))};
}

function loadData(){
 if(loadPromise)return loadPromise;
 loadPromise=Promise.all([
  fetch('data/senpo.json').then(function(r){return r.json();}),
  fetch('data/busho.json').then(function(r){return r.json();}).catch(function(){return{busho:[]};})
 ]).then(function(res){
  (res[1].busho||[]).forEach(function(b){bushoSlug[b.name]=b.slug;});
  var list=[],idx=0;
  (res[0].senpo||[]).forEach(function(it){
   (it.categories||[]).forEach(function(cat){
    var category=cat==='固有・伝授戦法'?'S戦法':cat;
    list.push(modelFromItem(it,category,idx++));
   });
  });
  TAKU.forEach(function(t){
   var it={name:t.name,reading:'',classification:'限定｜拓印',effect:'',
    owner:'',season:t.season,exchange:t.note,related_busho:[],url:t.base,taku:t};
   list.push(modelFromItem(it,'限定戦法',idx++));
  });
  models=list;
  sections.forEach(function(s){
   s.models=list.filter(function(m){return m.section===s.key;});
  });
  return list;
 }).catch(function(){loadPromise=null;return[];});
 return loadPromise;
}

function effectHtml(effect){
 if(!effect)return'';
 var sentences=String(effect).split('。').filter(function(x){return x.trim();})
  .map(function(x){return x+'。';});
 return '<p class="effect senpo-effect">'+sentences.map(function(x,i){
  return '<span class="'+(i===0?'senpo-effect-lead':'senpo-effect-sentence')+'">'+esc(x)+'</span>';
 }).join('')+'</p>';
}

function tagKind(t){
 t=String(t||'');
 if(t==='能動')return' is-type-active';
 if(t==='突撃')return' is-type-charge';
 if(t==='指揮')return' is-type-command';
 if(t==='受動')return' is-type-passive';
 if(/弱体|制御|離反|混乱|威圧|無策/.test(t))return' is-label-debuff';
 if(/回復|浄化/.test(t))return' is-label-heal';
 if(/防御|挑発/.test(t))return' is-label-defense';
 if(/強化|会心|連撃|反撃/.test(t))return' is-label-buff';
 if(/計略|奇策/.test(t))return' is-label-strategy';
 if(/兵刃/.test(t))return' is-label-damage';
 if(/兵種/.test(t))return' is-label-troop';
 return' is-label-other';
}

function cardHtml(m){
 var it=m.item;
 var meta='';
 if(it.reading)meta+='<span class="senpo-meta-item is-reading">'+esc(it.reading)+'</span>';
 if(it.pre_release)meta+='<span class="senpo-meta-item is-pre-release" style="background:#8e2323;color:#ffe1de;border:1px solid rgba(255,150,140,.7);font-weight:800">実装前</span>';
 if(m.category!=='S戦法')meta+='<span class="senpo-meta-item is-category">'+esc(m.category)+'</span>';
 if((m.category==='事件戦法'||m.category==='限定戦法')&&it.season)
  meta+='<span class="senpo-meta-item is-season">'+esc(it.season)+'〜</span>';
 if(m.typeRaw)meta+='<span class="senpo-meta-item is-class'+tagKind(m.typeRaw)+'">'+esc(m.typeRaw)+'</span>';
 if(m.labelText)meta+='<span class="senpo-meta-item is-class senpo-main-label'+tagKind(m.labelText)+'">'+esc(m.labelText)+'</span>';
 if(m.category==='A戦法'&&it.owner)
  meta+='<span class="senpo-meta-item is-owner">伝授元 '+esc(it.owner)+'</span>';
 var tags='';
 if(m.subTags.length){
  var shown=m.subTags.slice(0,5),rest=m.subTags.slice(5);
  tags='<p class="senpo-tags"><span class="senpo-tags-label">副タグ</span>'
   +shown.map(function(t){return '<span class="senpo-tag">'+esc(t)+'</span>';}).join('')
   +(rest.length?'<span class="senpo-tag is-more">ほか'+rest.length+'</span>':'')+'</p>';
 }
 var notes='';
 if(it.exchange){
  notes+='<p class="senpo-card-note is-exchange"><strong class="senpo-note-label">'
   +(m.category==='限定戦法'?'入手条件：':'交換条件：')+'</strong>'
   +'<span class="senpo-note-body">'+esc(it.exchange)+'。</span></p>';
 }
 if(m.category==='S戦法'&&(it.related_busho||[]).length){
  var rel=it.related_busho[0];
  var slug=bushoSlug[rel.name];
  var relName=slug?'<a class="senpo-relation-link" href="busho/'+esc(slug)+'.html">'+esc(rel.name)+'</a>':esc(rel.name);
  notes+='<p class="senpo-card-note is-relation"><strong class="senpo-note-label">関係武将：</strong>'
   +relName+'<span class="senpo-relation-kind">（'+esc(rel.relation)
   +(it.season?'・'+esc(it.season)+'〜':'')+'）</span>。'
   +'<span class="senpo-note-sub">武将カードで評価・ステータス・特性を確認できます。</span></p>';
 }
 if(it.taku){
  notes+='<p class="senpo-sim-link">基礎戦法 <a href="'+esc(it.taku.base)+'">'+esc(it.taku.baseName)+'</a> の限定版です。</p>';
 }else if(m.category!=='S戦法'){
  notes+='<p class="senpo-sim-link"><a href="simulator.html">戦闘シミュレーター</a>で検索できます。</p>';
 }
 var detail='';
 if(notes){
  detail='<details class="senpo-detail"'+(window.innerWidth>760?' open':'')
   +'><summary>内訳（関係武将・交換条件など）</summary>'+notes+'</details>';
 }
 return '<article class="senpo-card" id="senpo-'+esc(m.name)+'" data-category="'+esc(m.category)+'">'
  +'<h3><a href="'+esc(it.url)+'">'+esc(m.name)+'</a></h3>'
  +'<p class="meta senpo-meta">'+meta+'</p>'+tags+effectHtml(it.effect)+detail+'</article>';
}

function matches(m,exceptKey){
 var q=input.value.trim();
 if(q){
  var toks=q.split(/[\s　]+/).map(normQ).filter(Boolean);
  for(var i=0;i<toks.length;i++)if(m.hay.indexOf(toks[i])<0)return false;
 }
 if(exceptKey!=='category'&&state.category&&m.category!==state.category)return false;
 if(exceptKey!=='cls'&&state.cls){
  if(state.cls.indexOf('cat:')===0){if(m.cats.indexOf(state.cls.slice(4))<0)return false;}
  else if(m.type!==state.cls.slice(5))return false;
 }
 return true;
}
function sorted(list){
 var arr=list.slice();
 arr.sort(function(a,b){
  if(state.sort==='name')return a.name.localeCompare(b.name,'ja')||a.idx-b.idx;
  if(state.sort==='type')return (TYPE_ORDER.indexOf(a.type)-TYPE_ORDER.indexOf(b.type))
   ||a.name.localeCompare(b.name,'ja');
  if(state.sort==='main')return (a.main||'').localeCompare(b.main||'','ja')
   ||a.name.localeCompare(b.name,'ja');
  if(state.sort==='season')return a.season-b.season||a.name.localeCompare(b.name,'ja');
  return a.idx-b.idx;
 });
 return arr;
}

var chipRefs={};
function render(){
 if(!models)return;
 var limit=rowLimit(),total=0;
 sections.forEach(function(s){
  var hits=sorted(s.models.filter(function(m){return matches(m,null);}));
  total+=hits.length;
  var show=s.expanded?hits:hits.slice(0,limit);
  s.grid.innerHTML=show.map(cardHtml).join('');
  s.rendered=show.length;
  s.el.hidden=hits.length===0;
  s.el.classList.toggle('is-expanded',s.expanded);
  var remaining=hits.length-limit;
  s.btn.hidden=remaining<=0;
  s.btn.setAttribute('aria-expanded',s.expanded?'true':'false');
  s.btn.textContent=s.expanded?'閉じる':'もっと見る（残り'+remaining+'件）';
 });
 if(countEl)countEl.textContent=total+'件表示';
 /* フィルター件数 */
 ['category','cls'].forEach(function(key){
  Object.keys(chipRefs[key]||{}).forEach(function(opt){
   var b=chipRefs[key][opt];
   var cnt=models.filter(function(m){
    if(!matches(m,key))return false;
    if(!opt)return true;
    if(key==='cls'){
     return opt.indexOf('cat:')===0?m.cats.indexOf(opt.slice(4))>=0:m.type===opt.slice(5);
    }
    return m.category===opt;
   }).length;
   b.textContent=(opt?opt.replace(/^(cat|type):/,''):'すべて')+'（'+cnt+'）';
   b.classList.toggle('on',state[key]===opt);
   b.classList.toggle('is-zero',cnt===0&&state[key]!==opt);
  });
 });
}

/* フィルターUI（入手区分／分類＋並び替え） */
function buildFilters(){
 var AXES=[
  {key:'category',label:'入手区分',options:['事件戦法','限定戦法','S戦法','A戦法']},
  {key:'cls',label:'分類',options:CAT_ORDER.map(function(c){return 'cat:'+c;})
    .concat(TYPE_ORDER.map(function(t){return 'type:'+t;}))}
 ];
 var panel=document.createElement('div');panel.className='senpo-filters';
 panel.setAttribute('aria-label','戦法フィルター');
 AXES.forEach(function(axis){
  var row=document.createElement('div');row.className='senpo-filter-row';
  row.innerHTML='<span class="senpo-filter-label">'+axis.label+'</span>';
  chipRefs[axis.key]={};
  [''].concat(axis.options).forEach(function(opt){
   var b=document.createElement('button');b.type='button';
   b.className='senpo-filter-chip'+(opt===''?' on':'');
   b.dataset.value=opt;b.textContent=opt?opt.replace(/^(cat|type):/,''):'すべて';
   b.onclick=function(){state[axis.key]=opt;resetExpanded();ensureRender();};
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
  +'<span class="senpo-filter-total">全267種・掲載274件</span>';
 panel.appendChild(sortRow);
 var headSec=input.closest('section');
 headSec.parentNode.insertBefore(panel,headSec.nextSibling);
 document.getElementById('senpo-sort').addEventListener('change',function(){
  state.sort=this.value;resetExpanded();ensureRender();
 });
 document.getElementById('senpo-reset').onclick=function(){
  state={category:'',cls:'',sort:'default'};
  input.value='';document.getElementById('senpo-sort').value='default';
  resetExpanded();ensureRender();
 };
 /* スマホではフィルターを折りたたむ */
 var ftoggle=document.createElement('button');ftoggle.type='button';
 ftoggle.className='senpo-filter-toggle';ftoggle.textContent='絞り込み条件を開く';
 if(window.innerWidth<=760)panel.classList.add('is-collapsed');
 ftoggle.onclick=function(){
  var c=panel.classList.toggle('is-collapsed');
  ftoggle.textContent=c?'絞り込み条件を開く':'絞り込み条件を閉じる';
 };
 panel.parentNode.insertBefore(ftoggle,panel);
}
function resetExpanded(){sections.forEach(function(s){s.expanded=false;});}
function ensureRender(){loadData().then(render);}

/* 検索候補 */
var sug=document.createElement('div');sug.className='senpo-suggest';sug.hidden=true;
sug.setAttribute('role','listbox');sug.setAttribute('aria-label','戦法検索候補');
input.closest('section').appendChild(sug);
function renderSuggest(){
 var q=input.value.trim();
 if(!q||!models){sug.hidden=true;sug.innerHTML='';return;}
 var toks=q.split(/[\s　]+/).map(normQ).filter(Boolean);
 var seen={},hits=[];
 models.forEach(function(m){
  if(seen[m.name])return;
  if(toks.every(function(t){return m.hay.indexOf(t)>=0;})){seen[m.name]=1;hits.push(m);}
 });
 hits=hits.slice(0,12);
 sug.innerHTML=hits.length?hits.map(function(m){
  return '<button type="button" class="senpo-suggest-item" role="option" data-name="'+esc(m.name)+'">'
   +esc(m.name)+'<small>'+esc(m.category)+'・'+esc(m.type)+'</small></button>';
 }).join(''):'<div class="senpo-suggest-none">該当する戦法がありません</div>';
 sug.hidden=false;
 [].slice.call(sug.querySelectorAll('.senpo-suggest-item')).forEach(function(btn){
  btn.addEventListener('mousedown',function(ev){ev.preventDefault();});
  btn.addEventListener('click',function(){
   input.value=btn.getAttribute('data-name');
   sug.hidden=true;resetExpanded();ensureRender();
  });
 });
}

input.placeholder='戦法名・読み・武将名・効果名で検索（例：有備無患、封撃、黒田）';
buildFilters();
sections.forEach(function(s){
 s.btn.addEventListener('click',function(){
  s.expanded=!s.expanded;
  loadData().then(render);
 });
});
/* IME変換中は再描画を止め、確定後に実行（スマホで変換が壊れる防止） */
var composing=false;
input.addEventListener('compositionstart',function(){composing=true;});
input.addEventListener('compositionend',function(){composing=false;resetExpanded();ensureRender();renderSuggest();});
input.addEventListener('input',function(e){if(composing||e.isComposing)return;resetExpanded();ensureRender();renderSuggest();});
input.addEventListener('focus',function(){loadData().then(renderSuggest);});
document.addEventListener('click',function(ev){
 if(!ev.target.closest||!ev.target.closest('.senpo-head'))sug.hidden=true;
});
var resizeTimer=0;
window.addEventListener('resize',function(){
 clearTimeout(resizeTimer);
 resizeTimer=setTimeout(function(){if(models)render();},150);
});

/* 初期表示: 静的HTMLの2段分をそのまま見せ、データはアイドル時に先読みする。
   検索・絞り込み・もっと見る・ハッシュ指定時は全件データから描画する。 */
try{
 var q0=new URLSearchParams(location.search).get('q');
 if(q0)input.value=q0;
}catch(e){}
if(input.value||location.hash){
 loadData().then(function(){
  if(location.hash){
   var name=decodeURIComponent(location.hash.slice(1)).replace(/^senpo-/,'');
   var hit=models.filter(function(m){return m.name===name;})[0];
   if(hit){byKey[hit.section].expanded=true;}
  }
  render();
  if(location.hash){
   var t=document.getElementById(decodeURIComponent(location.hash.slice(1)));
   if(t)t.scrollIntoView();
  }
 });
}else if('requestIdleCallback' in window){
 requestIdleCallback(function(){loadData();},{timeout:4000});
}else{
 setTimeout(loadData,1500);
}
})();
