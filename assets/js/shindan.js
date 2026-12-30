/* 手持ち診断 簡易版（2026-12-19）。
   推奨案: 専用ページ＋導線のみ / 次に引くべきは上昇目安＋完成編成 /
   凸任意 / 戦法所持は揃っている前提 / 第1層+第2層+事前スコア第3層。
   所持保存はシミュレーターと同一キー・同一形式を共用する。 */
(function(){
'use strict';
var OWNED_KEY='shinsen-owned-v1';
var TEMPLATES=[{"label":"黒田弓（計略・回復・制御）","heishu":"弓兵","totsu":[1,0,0],"members":["黒田官兵衛","豊臣秀吉","ねね"],"tactics":[["一行三昧","草木皆兵"],["三河弓兵隊","深慮遠謀"],["罵詈雑言","沈魚落雁"]]},{"label":"武田弓 C19（耐久火力）","heishu":"弓兵","totsu":[0,0,0],"members":["武田信玄","馬場信春","山本勘助"],"tactics":[["乱世の華","境目奮戦"],["罵詈雑言","沈魚落雁"],["一行三昧","草木皆兵"]]},{"label":"立花足軽（麻痺・耐久）","heishu":"足軽","totsu":[0,0,0],"members":["立花誾千代","立花道雪","北条氏康"],"tactics":[["一領具足","毘沙門天"],["雷神斬り","霹靂一撃"],["草木皆兵","深慮遠謀"]]},{"label":"伊達鉄砲 C20（制御）","heishu":"鉄砲","totsu":[0,0,0],"members":["伊達政宗","真田昌幸","三好実休"],"tactics":[["攻其不備","竜騎兵"],["帰還の凱歌","嚢沙之計"],["瞬息万変","百術千慮"]]},{"label":"武田騎兵","heishu":"騎兵","totsu":[0,0,0],"members":["武田信玄","山県昌景","馬場信春"],"tactics":[["百戦錬磨","回天転運"],["勇猛無比","神妙剣"],["自立の志","三方挟撃"]]},{"label":"上杉騎馬（速攻）","heishu":"騎兵","totsu":[0,0,0],"members":["上杉謙信","柿崎景家","宇佐美定満"],"tactics":[["気勢衝天","越後先手組"],["威風凜々","戦意崩壊"],["帰還の凱歌","直諫敢行"]]},{"label":"徳川足軽 C19（耐久）","heishu":"足軽","totsu":[0,0,0],"members":["徳川家康","本多忠勝","本多正信"],"tactics":[["三河武士","一領具足"],["乗勝追撃","堅忍不抜"],["所領役帳","大智不智"]]},{"label":"織田鉄砲","heishu":"鉄砲","totsu":[0,0,0],"members":["織田信長","明智光秀","帰蝶"],"tactics":[["鉄砲僧兵","知者楽水"],["七十二の計","紅蓮の炎"],["恵風和雨","草木皆兵"]]},{"label":"豊臣弓","heishu":"弓兵","totsu":[0,0,0],"members":["豊臣秀吉","真田昌幸","ねね"],"tactics":[["三河弓兵隊","深慮遠謀"],["瞬息万変","草木皆兵"],["罵詈雑言","沈魚落雁"]]},{"label":"明智鉄砲 S5","heishu":"鉄砲","totsu":[0,0,0],"members":["明智光秀","真田昌幸","明智秀満"],"tactics":[["七十二の計","瞬息万変"],["自立の志","深慮遠謀"],["竜騎兵","回天転運"]]},{"label":"北条騎兵（多重制御）","heishu":"騎兵","totsu":[0,0,0],"members":["北条綱成","今川義元","北条氏康"],"tactics":[["運勝の鼻","越後先手組"],["神妙剣","乱世の華"],["草木皆兵","深慮遠謀"]]},{"label":"龍造寺弓","heishu":"弓兵","totsu":[0,0,0],"members":["龍造寺隆信","佐竹義重","島津義久"],"tactics":[["自立の志","血戦奮闘"],["勇猛無比","一行三昧"],["回天転運","甲斐弓騎兵"]]},{"label":"松永弓 C19（群雄・能動発動率）","heishu":"弓兵","totsu":[0,0,0],"members":["松永久秀","北条氏康","島津貴久"],"tactics":[["嚢沙之計","一行三昧"],["有備無患","気炎万丈"],["甲斐弓騎兵","鉄砲猛撃"]]},{"label":"本願寺鉄砲（計略・回復・制御）","heishu":"鉄砲","totsu":[0,0,0],"members":["本願寺顕如","妻木熙子","長野業正"],"tactics":[["鉄砲僧兵","知者楽水"],["五里霧中","深慮遠謀"],["戮力同心","草木皆兵"]]},{"label":"北条・高橋足軽（以逸待労・耐久）","heishu":"足軽","totsu":[0,0,0],"members":["北条氏康","高橋紹運","立花道雪"],"tactics":[["三河武士","有備無患"],["以逸待労","五里霧中"],["霹靂一撃","気勢衝天"]]},{"label":"伊達・島津・龍造寺鉄砲（回転型）","heishu":"鉄砲","totsu":[0,0,0],"members":["伊達政宗","島津義久","龍造寺隆信"],"tactics":[["竜騎兵","攻其不備"],["三方挟撃","深慮遠謀"],["自立の志","血戦奮闘"]]},{"label":"長宗我部国親鉄砲（計略・回復・耐久）","heishu":"鉄砲","totsu":[0,0,0],"members":["長宗我部国親","三好実休","高橋紹運"],"tactics":[["知者楽水","草木皆兵"],["有備無患","威風凜々"],["以逸待労","五里霧中"]]},{"label":"佐々成政騎兵（兵刃・回復）","heishu":"騎兵","totsu":[0,0,0],"members":["佐々成政","前田慶次","柴田勝家"],"tactics":[["勇猛無比","神妙剣"],["乱世の華","威風凜々"],["血戦奮闘","一領具足"]]},{"label":"榊原康政騎兵（徳川・耐久回復）","heishu":"騎兵","totsu":[0,0,0],"members":["榊原康政","本多忠勝","徳川家康"],"tactics":[["気勢衝天","勇猛無比"],["乗勝追撃","堅忍不抜"],["戮力同心","一領具足"]]},{"label":"柴田勝家先手騎兵（速攻・制御）","heishu":"騎兵","totsu":[0,0,0],"members":["柴田勝家","前田慶次","まつ"],"tactics":[["血戦奮闘","三方挟撃"],["乱世の華","威風凜々"],["恵風和雨","草木皆兵"]]},{"label":"柳生宗厳足軽（耐久・回復）","heishu":"足軽","totsu":[0,0,0],"members":["柳生宗厳","佐竹義重","まつ"],"tactics":[["毘沙門天","草木皆兵"],["威風凜々","有備無患"],["恵風和雨","沈魚落雁"]]},{"label":"福島正則弓（突撃・回復・制御）","heishu":"弓兵","totsu":[0,0,0],"members":["福島正則","豊臣秀吉","ねね"],"tactics":[["乗勝追撃","一触即発"],["三河弓兵隊","深慮遠謀"],["罵詈雑言","沈魚落雁"]]},{"label":"台湾伊達鉄砲C19（最前線実戦）・完凸","heishu":"鉄砲","totsu":[5,5,5],"members":["伊達政宗","三好実休","島津義久"],"tactics":[["攻其不備","竜騎兵"],["帰還の凱歌","境目奮戦"],["深慮遠謀","三方挟撃"]]},{"label":"台湾元親・国親足軽（最前線実戦）・完凸","heishu":"足軽","totsu":[5,5,5],"members":["長宗我部元親","長宗我部国親","土居清良"],"tactics":[["身命一擲","一領具足"],["即断即決","能鷹隠爪"],["虚を衝く","境目奮戦"]]},{"label":"台湾立花足軽（最前線実戦）・完凸","heishu":"足軽","totsu":[5,5,5],"members":["立花誾千代","立花道雪","北条氏康"],"tactics":[["御旗楯無","五里霧中"],["陣形崩し","所向無敵"],["三河武士","一領具足"]]},{"label":"台湾利家・佐々騎兵C19（最前線実戦）・完凸","heishu":"騎兵","totsu":[5,5,5],"members":["前田利家","佐々成政","まつ"],"tactics":[["勇猛無比","武者の覚え"],["越後先手組","気勢衝天"],["恵風和雨","気炎万丈"]]},{"label":"伊達真田歳久鉄砲","heishu":"鉄砲","totsu":[0,0,0],"members":["伊達政宗","真田昌幸","島津義久"],"tactics":[["攻其不備","竜騎兵"],["深慮遠謀","所領役帳"],["回天転運","三方挟撃"]],"hei":["返り討ちの計","軍律擾乱","手当の心得"],"hi":[["慧眼II","恩顧II","乱戦I"],["神算II","多謀II","鬼気I"],["協同II","仁愛II","果敢I"]]},{"label":"田BOX騎馬","heishu":"騎兵","totsu":[0,0,0],"members":["織田信長","柴田勝家","前田慶次"],"tactics":[["知者楽水","戮力同心"],["勇猛無比","越後先手組"],["縦横馳突","威風凜々"]],"hei":["陽動の策","勇猛果敢","舟中敵国"],"hi":[["不敵II","兵心II","逆境I"],["逆境II","不敵II","恩顧I"],["剛力II","胆力II","豪勇I"]]},{"label":"龍造徳川の祝い弓","heishu":"弓兵","totsu":[0,0,0],"members":["龍造寺隆信","徳川家康","大祝鶴"],"tactics":[["御旗楯無","自立の志"],["三河弓兵隊","戮力同心"],["電光石火","燕飛"]],"hei":["右往左往","達人大観","勇猛果敢"],"hi":[["才気II","不敵II","恩顧I"],["明鏡II","不惑II","天時I"],["才気II","不敵II","恩顧I"]]},{"label":"徳川弓C19","heishu":"弓兵","totsu":[0,0,0],"members":["徳川家康","本多忠勝","本多正信"],"tactics":[["三河弓兵隊","一領具足"],["乗勝追撃","堅忍不抜"],["所領役帳","大智不智"]]},{"label":"豊臣成田弓C19","heishu":"弓兵","totsu":[0,0,0],"members":["豊臣秀吉","成田甲斐","福島正則"],"tactics":[["三河弓兵隊","深慮遠謀"],["威風凜々","血戦奮闘"],["乗勝追撃","一触即発"]]},{"label":"利家柴田騎兵C18","heishu":"騎兵","totsu":[0,0,0],"members":["前田利家","柴田勝家","まつ"],"tactics":[["勇猛無比","武者の覚え"],["血戦奮闘","三方挟撃"],["恵風和雨","気炎万丈"]]},{"label":"豊臣成田ねね弓C19","heishu":"弓兵","totsu":[0,0,0],"members":["豊臣秀吉","成田甲斐","ねね"],"tactics":[["三河弓兵隊","深慮遠謀"],["威風凜々","血戦奮闘"],["罵詈雑言","沈魚落雁"]]},{"label":"武田騎兵C19","heishu":"騎兵","totsu":[0,0,0],"members":["武田信玄","馬場信春","山本勘助"],"tactics":[["百戦錬磨","回天転運"],["自立の志","三方挟撃"],["一行三昧","草木皆兵"]]},{"label":"武田足軽C19","heishu":"足軽","totsu":[0,0,0],"members":["武田信玄","馬場信春","山本勘助"],"tactics":[["百戦錬磨","回天転運"],["自立の志","三方挟撃"],["一行三昧","草木皆兵"]]},{"label":"武田飯富騎兵C19","heishu":"騎兵","totsu":[0,0,0],"members":["武田信玄","山本勘助","飯富虎昌"],"tactics":[["百戦錬磨","回天転運"],["一行三昧","草木皆兵"],["赤備え隊","血戦奮闘"]]},{"label":"黒田鉄砲C20","heishu":"鉄砲","totsu":[1,0,0],"members":["黒田官兵衛","豊臣秀吉","ねね"],"tactics":[["一行三昧","草木皆兵"],["鉄砲僧兵","深慮遠謀"],["罵詈雑言","沈魚落雁"]]},{"label":"立花高橋足軽C20","heishu":"足軽","totsu":[0,0,0],"members":["立花誾千代","立花道雪","高橋紹運"],"tactics":[["一領具足","毘沙門天"],["雷神斬り","霹靂一撃"],["以逸待労","五里霧中"]]},{"label":"上泉弓C20","heishu":"弓兵","totsu":[0,0,0],"members":["上泉信綱","長野業正","宇佐美定満"],"tactics":[["勇猛無比","神妙剣"],["戮力同心","草木皆兵"],["帰還の凱歌","直諫敢行"]]},{"label":"豊臣福島足軽C19","heishu":"足軽","totsu":[0,0,0],"members":["豊臣秀吉","ねね","福島正則"],"tactics":[["三河武士","深慮遠謀"],["罵詈雑言","沈魚落雁"],["乗勝追撃","一触即発"]]},{"label":"武田内藤騎兵C19","heishu":"騎兵","totsu":[0,0,0],"members":["武田信玄","馬場信春","内藤昌豊"],"tactics":[["百戦錬磨","回天転運"],["自立の志","三方挟撃"],["一行三昧","草木皆兵"]]},{"label":"伊達北条鉄砲C20","heishu":"鉄砲","totsu":[0,0,0],"members":["伊達政宗","北条氏康","真田昌幸"],"tactics":[["攻其不備","竜騎兵"],["草木皆兵","深慮遠謀"],["帰還の凱歌","嚢沙之計"]]},{"label":"福島成田弓C18","heishu":"弓兵","totsu":[0,0,0],"members":["福島正則","成田甲斐","お初"],"tactics":[["乗勝追撃","一触即発"],["威風凜々","血戦奮闘"],["恵風和雨","沈魚落雁"]]},{"label":"上泉足軽C20","heishu":"足軽","totsu":[0,0,0],"members":["上泉信綱","長野業正","宇佐美定満"],"tactics":[["勇猛無比","神妙剣"],["戮力同心","草木皆兵"],["帰還の凱歌","直諫敢行"]]},{"label":"山県飯富騎兵C19","heishu":"騎兵","totsu":[0,0,0],"members":["山県昌景","山本勘助","飯富虎昌"],"tactics":[["勇猛無比","神妙剣"],["一行三昧","草木皆兵"],["赤備え隊","血戦奮闘"]]},{"label":"酒井足軽C19","heishu":"足軽","totsu":[0,0,0],"members":["酒井忠次","本多忠勝","本多正信"],"tactics":[["三河武士","一領具足"],["乗勝追撃","堅忍不抜"],["所領役帳","大智不智"]]},{"label":"元親国親十河足軽C19","heishu":"足軽","totsu":[0,0,0],"members":["長宗我部元親","長宗我部国親","十河一存"],"tactics":[["身命一擲","一領具足"],["即断即決","能鷹隠爪"],["前後挟撃","威風凜々"]]},{"label":"元親今川里見弓C18","heishu":"弓兵","totsu":[0,0,0],"members":["長宗我部元親","今川義元","里見義堯"],"tactics":[["身命一擲","一領具足"],["運勝の鼻","独立独歩"],["境目奮戦","虚を衝く"]]}];
var busho=[],byName={},owned={};
function esc(x){return String(x==null?'':x).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function seasonNum(v){var m=String(v||'').match(/S(\d+)/);return m?parseInt(m[1],10):1;}
function norm(v){return String(v||'').toLowerCase().replace(/[\u30a1-\u30f6]/g,function(c){return String.fromCharCode(c.charCodeAt(0)-0x60);}).replace(/\s+/g,'');}
function save(){
 var prev={};
 try{prev=JSON.parse(localStorage.getItem(OWNED_KEY)||'{}')||{};}catch(e){}
 prev.owned=Object.keys(owned).map(function(n){return{name:n,totsu:owned[n]};});
 prev.season='S'+document.getElementById('sh-season').value;
 prev.cost=document.getElementById('sh-cost').value;
 try{localStorage.setItem(OWNED_KEY,JSON.stringify(prev));}catch(e){}
}
function load(){
 try{
  var d=JSON.parse(localStorage.getItem(OWNED_KEY)||'null');
  if(d&&Array.isArray(d.owned))d.owned.forEach(function(o){
   if(o&&o.name)owned[o.name]=Math.max(0,Math.min(5,parseInt(o.totsu,10)||0));});
  if(d&&d.season)document.getElementById('sh-season').value=String(seasonNum(d.season));
  if(d&&d.cost)document.getElementById('sh-cost').value=String(d.cost);
 }catch(e){}
 /* 共有URL: ?o=名前:凸,名前:凸 */
 try{
  var q=new URLSearchParams(location.search).get('o');
  if(q){owned={};q.split(',').forEach(function(part){
   var m=part.split(':');if(m[0])owned[decodeURIComponent(m[0])]=Math.max(0,Math.min(5,parseInt(m[1],10)||0));});}
 }catch(e){}
}
function renderGrid(){
 var q=norm(document.getElementById('sh-search').value);
 var fac=document.getElementById('sh-faction').value;
 var list=busho.filter(function(b){
  if(fac&&b.faction!==fac)return false;
  if(q&&norm([b.name,b.reading,b.faction].join(' ')).indexOf(q)<0)return false;
  return true;
 }).slice().sort(function(a,b){return b.score-a.score;});
 document.getElementById('sh-grid').innerHTML=list.map(function(b){
  var on=Object.prototype.hasOwnProperty.call(owned,b.name);
  return '<label class="sh-item'+(on?' on':'')+'"><input type="checkbox" data-sh="'+esc(b.name)+'"'+(on?' checked':'')+'>'
   +'<span><b>'+esc(b.name)+'</b><small>'+esc(b.rank)+' 評価'+b.score+'・対メタ'+b.anti_meta+'・COST'+b.cost+'</small>'
   +'<small>'+esc(b.faction)+'・'+esc(b.season)+'〜</small></span></label>';
 }).join('')||'<p class="sh-note">候補がありません。</p>';
 Array.prototype.forEach.call(document.querySelectorAll('[data-sh]'),function(el){
  el.addEventListener('change',function(){
   var n=el.getAttribute('data-sh');
   if(el.checked)owned[n]=owned[n]||0;else delete owned[n];
   save();renderAll();
  });
 });
}
function renderSelected(){
 var names=Object.keys(owned);
 document.getElementById('sh-count').textContent=names.length?'（'+names.length+'名選択中）':'';
 document.getElementById('sh-selected').innerHTML=names.length?names.map(function(n){
  return '<span class="sh-chip"><b>'+esc(n)+'</b><label>凸<select data-totsu="'+esc(n)+'">'
   +[0,1,2,3,4,5].map(function(v){return '<option value="'+v+'"'+(v===owned[n]?' selected':'')+'>'+v+'</option>';}).join('')
   +'</select></label><button type="button" data-remove="'+esc(n)+'" aria-label="'+esc(n)+'を外す">×</button></span>';
 }).join(''):'<span class="sh-note">まだ選択されていません。</span>';
 Array.prototype.forEach.call(document.querySelectorAll('[data-totsu]'),function(el){
  el.addEventListener('change',function(){owned[el.getAttribute('data-totsu')]=parseInt(el.value,10)||0;save();});
 });
 Array.prototype.forEach.call(document.querySelectorAll('[data-remove]'),function(el){
  el.addEventListener('click',function(){delete owned[el.getAttribute('data-remove')];save();renderAll();});
 });
}
function templateStatus(){
 var capS=parseInt(document.getElementById('sh-season').value,10)||6;
 var capC=parseInt(document.getElementById('sh-cost').value,10)||20;
 var ready=[],near=[];
 TEMPLATES.forEach(function(t){
  var cost=t.members.reduce(function(a,n){return a+(byName[n]?byName[n].cost:0);},0);
  var maxS=Math.max.apply(null,t.members.map(function(n){return byName[n]?seasonNum(byName[n].season):1;}));
  if(cost>capC||maxS>capS)return;
  var missing=t.members.filter(function(n){return !Object.prototype.hasOwnProperty.call(owned,n);});
  if(!missing.length)ready.push(t);
  else if(missing.length===1)near.push({t:t,missing:missing[0]});
 });
 return {ready:ready,near:near};
}
function renderNear(){
 var st=templateStatus();
 var html='';
 if(st.ready.length)html+='<h3 style="color:#ffe9ae">組める編成（'+st.ready.length+'件）</h3><ul class="sh-list">'
  +st.ready.map(function(t){return '<li><b>'+esc(t.label)+'</b>（'+esc(t.heishu)+'）：'+t.members.map(esc).join('＋')+'</li>';}).join('')+'</ul>';
 if(st.near.length)html+='<h3 style="color:#ffe9ae">あと1人で完成する編成（'+st.near.length+'件）</h3><ul class="sh-list">'
  +st.near.map(function(x){var b=byName[x.missing];
   return '<li><b>'+esc(x.t.label)+'</b>：不足は <b>'+esc(x.missing)+'</b>'
    +(b?'（'+esc(b.rank)+'・評価'+b.score+'・COST'+b.cost+'・'+esc(b.faction)+'・'+esc(b.season)+'〜）':'')+'</li>';}).join('')+'</ul>';
 document.getElementById('sh-near').innerHTML=html||'<p class="sh-note">条件内で組める編成・あと1人の編成はまだありません。所持を増やすか、シーズン・COST上限を広げてください。</p>';
 /* 次に引くべき武将: あと1人完成数×評価・対メタの事前スコア */
 var cand={};
 st.near.forEach(function(x){
  if(!cand[x.missing])cand[x.missing]={name:x.missing,count:0,labels:[]};
  cand[x.missing].count++;cand[x.missing].labels.push(x.t.label);
 });
 var ranked=Object.keys(cand).map(function(n){
  var c=cand[n],b=byName[n]||{score:0,anti_meta:0,cost:7,rank:'',faction:'',season:''};
  c.score=c.count*2+(b.score-8)+(b.anti_meta-8)*0.5-(b.cost-6)*0.2;c.b=b;return c;
 }).sort(function(a,b){return b.score-a.score;}).slice(0,3);
 document.getElementById('sh-next').innerHTML=ranked.length
  ?'<ul class="sh-list">'+ranked.map(function(c,i){
    return '<li><b>'+(i+1)+'位 '+esc(c.name)+'</b>（'+esc(c.b.rank)+'・評価'+c.b.score+'・対メタ'+c.b.anti_meta+'・COST'+c.b.cost+'）'
     +'：引けたら完成する編成 '+c.count+'件（'+c.labels.map(esc).join('／')+'）</li>';}).join('')+'</ul>'
  :'<p class="sh-note">あと1人で完成する編成が無いため、候補はまだ出せません。</p>';
}
function renderAll(){renderGrid();renderSelected();renderNear();
 document.getElementById('sh-run').disabled=Object.keys(owned).length<3;}
function apiHeaders(){
 var h={'Content-Type':'application/json'};
 try{
  var a=window.__shinsenAnalytics;
  if(a&&a.token&&a.token())h['X-Shinsen-Actor-Token']=a.token();
  if(a&&a.apiToken&&a.apiToken())h['X-Shinsen-Api-Token']=a.apiToken();
 }catch(e){}
 return h;
}
function runOptimize(){
 var out=document.getElementById('sh-result');
 var list=Object.keys(owned).map(function(n){return{name:n,totsu:owned[n]};});
 if(list.length<3){out.innerHTML='<p class="sh-note">所持3名以上で診断できます。</p>';return;}
 out.innerHTML='<p class="sh-note">探索中…</p>';
 var base=(location.hostname==='ik1-410-37451.vs.sakura.ne.jp')?'':'https://ik1-410-37451.vs.sakura.ne.jp';
 function call(){
  return fetch(base+'/api/optimize',{method:'POST',headers:apiHeaders(),
   body:JSON.stringify({owned:list,
    season:'S'+document.getElementById('sh-season').value,
    costCap:parseInt(document.getElementById('sh-cost').value,10)})});
 }
 call().then(function(r){
  if(r.status===403)return fetch(base+'/api/token',{credentials:'omit',cache:'no-store'})
   .then(function(){return call();});
  return r;
 }).then(function(r){if(!r.ok)throw new Error(r.status);return r.json();})
 .then(function(data){
  if(!data.results||!data.results.length){
   out.innerHTML='<p class="sh-note">'+esc(data.note||'候補がありません。')+'</p>';return;}
  out.innerHTML=data.results.slice(0,5).map(function(r,i){
   return '<div class="sh-result"><b>'+(i+1)+'位 '+esc(r.label)+'　総合'+Number(r.total).toFixed(2)+'（'+esc(r.grade)+'）</b>'
    +'<div class="sh-meta">火力'+Number(r.ev.fire).toLocaleString()+'%／回復量（実効量）'+Number(r.ev.healEff).toLocaleString()
    +'%／制御約'+r.ev.ctrl+'回／防御'+Number(r.ev.def).toLocaleString()+'%／対メタ平均'+r.antiMeta+'<br>'
    +r.state.slots.map(function(s){return esc(s.name)+'：'+s.tac.filter(Boolean).map(esc).join('・');}).join('／')
    +'<br><a href="./#simulator">シミュレーターで相手指定して確認する</a></div></div>';
  }).join('');
 }).catch(function(){
  out.innerHTML='<p class="sh-note">探索に接続できませんでした。時間をおいて再試行してください。</p>';
 });
}
function share(){
 var q=Object.keys(owned).map(function(n){return encodeURIComponent(n)+':'+owned[n];}).join(',');
 var url=location.origin+location.pathname+(q?'?o='+q+'&via=share':'?via=share');
 function done(){document.getElementById('sh-share').textContent='コピーしました';}
 if(navigator.clipboard&&navigator.clipboard.writeText)
  navigator.clipboard.writeText(url).then(done,function(){window.prompt('手持ちURL',url);});
 else window.prompt('手持ちURL',url);
}
fetch('data/busho.json').then(function(r){return r.json();}).then(function(d){
 busho=(d.busho||[]).filter(function(b){return !b.pre_release;}); /* 実装前武将は所持・診断対象外 */
 busho.forEach(function(b){byName[b.name]=b;});
 var facs=[];busho.forEach(function(b){if(facs.indexOf(b.faction)<0)facs.push(b.faction);});
 var sel=document.getElementById('sh-faction');
 facs.sort().forEach(function(f){
  var o=document.createElement('option');o.value=f;o.textContent=f;sel.appendChild(o);});
 load();
 Object.keys(owned).forEach(function(n){if(!byName[n])delete owned[n];});
 renderAll();
}).catch(function(){
 document.getElementById('sh-grid').innerHTML='<p class="sh-note">武将データを読み込めませんでした。再読み込みしてください。</p>';
});
['sh-search','sh-faction'].forEach(function(id){
 document.getElementById(id).addEventListener('input',renderGrid);
 document.getElementById(id).addEventListener('change',renderGrid);
});
['sh-season','sh-cost'].forEach(function(id){
 document.getElementById(id).addEventListener('change',function(){save();renderNear();});
});
document.getElementById('sh-run').addEventListener('click',runOptimize);
document.getElementById('sh-share').addEventListener('click',share);
})();
