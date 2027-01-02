/* 戦報形式表示: 対戦結果（勝敗バナー・推定ターンログ）／判定詳細（既存パネル）の2タブ。
   既存パネルは移動のみで中身は変えない。数値は __simLastResult と __simBattleData（武将別配分推定）を使う。 */
(function(){
 var res=document.getElementById('sim-result');if(!res)return;
 function esc(x){return String(x==null?'':x).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
 function fmt(n){return Math.round(n||0).toLocaleString('en-US');}
 /* 計算の内訳欄はJ指示（2027-01-02）で一時停止中。
    再開時はtrueへ戻す（描画コード・データは保持）。 */
 var COVERAGE_PANEL_ENABLED=false;
 /* ACTIVATION_START */
 /* 戦法分類は「能動｜…」の接頭辞で判定する。全体文字列で判定すると
    「受動｜強化（能動発動率）」（一行三昧）等を能動と誤判定する。 */
 function tacType(cls){return String(cls||'').split('｜')[0];}
 function isActiveTac(cls){return /能動|突撃/.test(tacType(cls));}
 function isStaticTac(cls){return /指揮|受動|兵種|陣形|内政/.test(tacType(cls));}
 function hash01(str){
  var h=2166136261;
  for(var i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}
  return ((h>>>0)%10000)/10000;
 }
 /* 能動・突撃の代表1戦発動判定。火力・回復寄与の有無にかかわらず
    全戦法に同じ判定を適用する（制御・支援のみの戦法が毎ターン発動扱いに
    なる／記載が消える不具合の再発防止、2026-12-19）。 */
 function activationOn(side,name,what,cls,rate,turn){
  if(!isActiveTac(cls))return true;
  var r=(typeof rate==='number'&&rate>0)?rate:35;
  if(r>=100)return true;
  return hash01(side+'|'+name+'|'+what+'|'+turn)<Math.min(100,r)/100;
 }
 /* 再発動不可・クールタイムの抽出（表記ゆれ全型、2026-12-21フルスキャン）。
    「発動後は1ターン再発動不可」「再発動不可1ターン」
    「発動後1ターンは再発動不可」「発動後1ターンのクールタイム」
    「クールタイム1ターン」を拾う。「クールタイム付き固有戦法」
    （種子島銃の対象説明）や兵種戦法の通常攻撃クールタイム
    （薩摩鉄砲隊「1ターンのクールタイム」）は戦法自体の再発動制限
    ではないため拾わない。 */
 function cooldownOf(eff){
  var t=String(eff||''),m;
  m=t.match(/発動後は\s*(\d+)\s*ターン再発動不可/)
   ||t.match(/再発動不可\s*(\d+)\s*ターン/)
   ||t.match(/発動後\s*(\d+)\s*ターンは再発動不可/)
   ||t.match(/発動後\s*(\d+)\s*ターンのクールタイム/)
   ||t.match(/クールタイム\s*(\d+)\s*ターン/);
  return m?parseInt(m[1],10):0;
 }
 /* 発動回数の期待値（準備・再発動不可・発動率逓減込み、8ターン）。
    状態遷移の動的計画法で厳密に求める。表示配分と寄与推定の
    割引係数に使う（計算式総量には触れない）。 */
 function expectedActivations(rate,prep,cooldown,decay,decayMax){
  var r0=(typeof rate==='number'&&rate>0)?rate:35;
  prep=prep||0;cooldown=cooldown||0;decay=decay||0;decayMax=decayMax||0;
  var memo={};
  function go(t,pending,cd,acts){
   if(t>=8)return 0;
   var key=t+'|'+pending+'|'+cd+'|'+acts;
   if(memo[key]!=null)return memo[key];
   var v;
   if(pending>0){
    v=pending===1?1+go(t+1,0,cooldown,acts+1):go(t+1,pending-1,cd,acts);
   }else if(cd>0){
    v=go(t+1,0,cd-1,acts);
   }else{
    var r=Math.max(0,Math.min(100,r0-decay*Math.min(acts,decayMax)))/100;
    var hit=prep>0?go(t+1,prep,0,acts):1+go(t+1,0,cooldown,acts+1);
    v=r*hit+(1-r)*go(t+1,0,0,acts);
   }
   memo[key]=v;return v;
  }
  return go(0,0,0,0);
 }
 /* 代表1戦の発動状態遷移。戻り値はターンごとの
    'on'（発動）/'off'（不発）/'prep'（発動準備）/'cooldown'（再発動不可）。
    準備戦法は判定成功ターンに準備し、prepターン後に発動する。
    再発動不可は発動の翌ターンからcooldownターン判定自体を行わない。
    発動率逓減（鬼小島）は発動回数に応じて判定率を下げる。
    以前はターン独立抽選で、再発動不可戦法の連続発動と準備戦法の
    毎ターン判定が表示されていた（2026-12-21 J指摘・フルスキャン）。 */
 function activationSequence(side,name,what,cls,rate,prep,cooldown,decay,decayMax){
  var out=[],pending=0,cd=0,acts=0;
  prep=prep||0;cooldown=cooldown||0;decay=decay||0;decayMax=decayMax||0;
  for(var t=0;t<8;t++){
   if(!isActiveTac(cls)){out.push('on');continue;}
   if(pending>0){
    pending--;
    if(pending===0){out.push('on');acts++;cd=cooldown;}
    else out.push('prep');
    continue;
   }
   if(cd>0){cd--;out.push('cooldown');continue;}
   var r=Array.isArray(rate)?(rate[t]||35):((typeof rate==='number'&&rate>0)?rate:35);
   r=Math.max(0,r-decay*Math.min(acts,decayMax));
   var hit=r>=100||(r>0&&hash01(side+'|'+name+'|'+what+'|'+t)
    <Math.min(100,r)/100);
   if(!hit){out.push('off');continue;}
   if(prep>0){pending=prep;out.push('prep');}
   else{out.push('on');acts++;cd=cooldown;}
  }
  return out;
 }
 /* ログ表示順は実ゲーム戦報どおり判定順序に合わせる（2026-12-23 J指示）:
    行動開始→準備期間（継続ダメージ・効果消失）→戦法（指揮・受動・
    能動・突撃すべての発動判定と効果）→剣圧の反撃・阻止判定→通常攻撃。
    兵種・陣形と指揮・受動の常時効果は戦闘開始前に同時適用されるため
    戦法フェーズの先頭に置く。 */
 function linePhase(x){
  if(x&&typeof x._phase==='number')return x._phase;
  if(x&&(x.prepEffect||x.stateEffect))return -1; /* 準備期間（行動前） */
  if(x&&x.extraLine==='counter')return 25; /* 反撃は通常攻撃の直前 */
  if(x&&x.extraLine==='gun')return 45; /* 斉射は行動後 */
  if(x&&x.extraLine==='guard')return 46; /* 守禦は斉射の後・回復前 */
  if(!x||x.what==='通常攻撃')return 30;
  var type=tacType(x.cls);
  if(/兵種|陣形/.test(type))return 0;
  if(/指揮|受動|内政/.test(type)){
   /* 回復を含む常時戦法（鬼美濃等）は被ダメージ後に発生するため
      通常攻撃・突撃の後に置く（回復が未来兵力に見える是正） */
   if((x.heal||0)>0&&(x.fire||0)<=0)return 36;
   var specs=x.effectSpec||x.supportSpec||[];
   if(!specs.length||specs.some(function(sp){return sp.staticSupport;}))return 10;
   return 20;
  }
  /* 突撃は通常攻撃後に発動する（理非曲直・一刀両断・一触即発の説明どおり）。
     能動・指揮・受動は通常攻撃より前（戦法→通常攻撃→突撃）。 */
  if(/突撃/.test(type))return 35;
  return 20;
 }
 /* ACTIVATION_END */

 /* RANDOM_EFFECT_START */
 /* ランダム付与（うち1種）の代表1戦表示抽選（2026-12-19 段階A）。
    計算は不変。対象ごとに独立に、編成・ターン・対象名のハッシュで
    再現性のある1種へ絞る。未付与優先・既付与再付与なしの戦法では
    excludeStates（対象に持続中の状態）を候補から除く。
    地黄八幡は封撃・無策の両方付与で抽選ではないため、集合ラベルは
    生成されず個別ラベルのまま表示する。 */
 function resolveRandomEffectLabel(label,seedStr,excludeStates,tacticName){
  var m=String(label||'').match(/^(.+?)のうち1種(付与|発動)(.*)$/);
  var suffix;
  if(m){suffix=m[2]+m[3];}
  else if(tacticName==='越後流軍学'){
   m=String(label||'').match(/^(.+?)への耐性付与(.*)$/);
   if(!m)return null;
   suffix='への耐性付与'+m[2];
  }else return null;
  var states=m[1].split('・').filter(Boolean);
  if(states.length<2)return null;
  var pool=states.filter(function(st){return !(excludeStates||[]).includes(st);});
  if(!pool.length)pool=states;
  var idx=Math.min(pool.length-1,Math.floor(hash01(seedStr+'|effect')*pool.length));
  return {state:pool[idx],text:pool[idx]+suffix};
 }
 /* RANDOM_EFFECT_END */
 /* DOT_SOURCE_START */
 /* 準備期間の継続ダメージは汎用名で出さず、対象に継続中の状態名
    （潰走・水攻め・一揆等）で発生源を示す（2026-12-23 J指示）。
    継続状態行が無い代表過程では、付与側の継続戦法から状態名を引く。
    計算側の継続分総量・分布は変えず、表示名だけを決める。 */
 var DOT_SOURCE_STATE={'梟雄の計':'中毒・火傷','嚢沙之計':'水攻め',
  '紅蓮の炎':'火傷','水攻干計':'水攻め','積水成淵':'水攻め',
  '旋乾転坤':'恐慌','大智不智':'消沈','時は今':'火傷・水攻め・中毒・消沈',
  '破天の轟':'火傷','一切皆空':'一揆','上州の黄斑':'消沈',
  '梅雪縦横':'水攻め','武者の覚え':'潰走','攻めの三左':'潰走',
  '満ちゆく月':'潰走','回山倒海':'潰走','五龍城忠弓':'潰走'};
 function dotSourceLabel(attackerMembers,targetName,foeLines,seedIdx){
  var states=[];
  (foeLines||[]).forEach(function(x){
   if(!x||!x.stateEffect||x.name!==targetName)return;
   var parts=x.stateParts&&x.stateParts.length?x.stateParts:[{text:x.stateEffect}];
   parts.forEach(function(pt){
    var text=String(pt.text||'');
    if(/効果が消失/.test(text))return;
    var m=text.match(/(潰走|水攻め|火傷|中毒|恐慌|消沈|一揆|破壊|乱兵)/);
    if(m&&states.indexOf(m[1])<0)states.push(m[1]);
   });
  });
  if(states.length)return states[(seedIdx||0)%states.length]+'による継続ダメージ';
  var sources=[];
  (attackerMembers||[]).forEach(function(m){
   (m.tacs||[]).forEach(function(tc){
    var src=DOT_SOURCE_STATE[tc.name];
    if(!src&&(tc.dot||0)>10){
     var labels=(tc.effectSpec||tc.supportSpec||[]).map(function(sp){return sp.label||'';});
     var found=['潰走','水攻め','火傷','中毒','恐慌','消沈','一揆','破壊','乱兵']
      .filter(function(st){return labels.some(function(l){return l.indexOf(st)===0;});});
     src=found.length?found.join('・'):tc.name;
    }
    if(src&&sources.indexOf(src)<0)sources.push(src);
   });
  });
  /* 付与状態が特定できない代表過程でも、全状態を並べた汎用名にしない。
     対象ごとに継続中の状態を1つ選び、発生源を単一状態で示す
     （2026-12-27 J指摘）。総量・分布は変えない。 */
  if(sources.length){
   var flat=[];
   sources.forEach(function(src){src.split('・').forEach(function(st){
    if(flat.indexOf(st)<0)flat.push(st);});});
   return flat[(seedIdx||0)%flat.length]+'による継続ダメージ';}
  return '付与済み継続状態による継続ダメージ';
 }
 /* DOT_SOURCE_END */
 /* 兵力数値表示: 開始兵力はLv50・1人10,000（部隊30,000）想定。
    期待値%から兵力への換算係数はモデルに無いため推定換算とし画面に明記する。
    分布がある場合は兵損中央値（抽象値×6を兵力換算）へ最終残兵が合うよう
    攻守の係数を解き、勝率と残兵の向きを一致させる。無い場合は1%=5兵。 */
 var START_TROOPS=10000,PCT_TROOP=5;
 function troopState(list){
  return (list||[]).map(function(p,i){return {name:p.name,slotIdx:(typeof p.slotIdx==='number'?p.slotIdx:i),remain:START_TROOPS,kills:0,rescue:0,taken:0,
   weight:Math.max(10,150-((p.stats||{})['統率']||80))};});
 }
 function troopScales(out){
  var d=out.distribution,ev=out.ev||{},foe=out.enemyEv;
  if(!d||!foe||typeof d.remainOwn!=='number'||typeof d.remainEnemy!=='number')
   return {own:PCT_TROOP,enemy:PCT_TROOP};
  var ownFire=ev.fire||0,ownHeal=(typeof ev.healEff==='number'?ev.healEff:ev.heal)||0;
  var foeFire=foe.fire||0,foeHeal=(typeof foe.healEff==='number'?foe.healEff:foe.heal)||0;
  var targetOwn=Math.min(30000,Math.max(0,30000-d.remainOwn));
  var targetEnemy=Math.min(30000,Math.max(0,30000-d.remainEnemy));
  /* netOwn = b*foeFire - a*ownHeal / netEnemy = a*ownFire - b*foeHeal。
     兵力低下による火力低下分は applyTroops 側で掛けるため、
     ここでは平均低下分を見込んで少し大きめに解く。 */
  var h=0.5; /* 回復の兵力換算は火力換算に対する比率 */
  var det=ownFire*foeFire-h*h*ownHeal*foeHeal;
  if(det<=0)return {own:PCT_TROOP,enemy:PCT_TROOP};
  var a=(targetEnemy*foeFire+h*targetOwn*foeHeal)/det/0.78;
  var b=(targetOwn*ownFire+h*targetEnemy*ownHeal)/det/0.78;
  function clamp(v){return Math.max(0.5,Math.min(20,v));}
  if(!(a>0)||!(b>0))return {own:PCT_TROOP,enemy:PCT_TROOP};
  return {own:clamp(a),enemy:clamp(b)};
 }
 function allocInt(total,shares){
  /* total（整数）を shares 比で整数配分し、合計を厳密に一致させる（最大剰余法） */
  var sum=shares.reduce(function(a,v){return a+v;},0);
  if(total<=0||sum<=0)return shares.map(function(){return 0;});
  var raw=shares.map(function(v){return total*v/sum;});
  var out=raw.map(function(v){return Math.floor(v);});
  var left=total-out.reduce(function(a,v){return a+v;},0);
  var order=raw.map(function(v,i){return {i:i,f:v-Math.floor(v)};})
   .sort(function(a,b){return b.f-a.f;});
  for(var k=0;k<left&&k<order.length;k++)out[order[k].i]++;
  return out;
 }
 function applyTroops(data,ownTurns,enemyTurns,out,normalTargetMap){
  /* 離反・三河魂・発動履歴は戦闘ごとに初期化（描画またぎ累積で
     ターン1に離反累計7回が出た2026-12-26 J指摘の是正） */
  applyTroops._rihan={};applyTroops._mikawa={};applyTroops._lastFired={};applyTroops._kaido={};applyTroops._counterOnce={};applyTroops._counterCycle={};applyTroops._borrow={};applyTroops._borrowHeal={};
  var own=troopState(data.own),enemy=troopState(data.enemy);
  /* 同名ミラー帰属: 武将名でなく配置インデックスで引く。
     同名武将が両軍にいても被弾・撃破・残兵が混ざらない。 */
  function memberOf(arr,x){
   if(x&&typeof x.slotIdx==='number'&&arr[x.slotIdx]
    &&arr[x.slotIdx].name===x.name)return arr[x.slotIdx];
   return arr.filter(function(y){return y.name===(x&&x.name);})[0];
  }
  /* 通常攻撃1回分のモデル上限（2026-12-25 J指摘是正）:
     代表過程のターン総量を発動行へ按分すると、常時・準備・不発の
     戦法が多いターンでは通常攻撃へ配分が集中し、バフ無しでも
     1,000頭打ちになる。固定上限の切り下げではなく、計算側の
     兵刃ダメージ式（1.37×(武勇-相手統率平均)+兵数項）へ兵種相性と
     バフ余裕15%を掛けた武将別モデル値を上限とし、超過分は発生源
     武将の合成行へ寄せて総量を変えない。実測ターン1の通常攻撃
     423〜638・残差推定95%点約860〜1,030と整合する水準。
     計略限定の与ダメージ上昇（風流武者等）は通常攻撃へ乗せない。 */
  var NORMAL_BEATS={'足軽':'騎兵','騎兵':'弓兵','弓兵':'鉄砲','鉄砲':'足軽'};
  function normalCapFor(sideLabel,x,remain){
   var atkList=(sideLabel==='自軍'?data.own:data.enemy)||[];
   var foeList=(sideLabel==='自軍'?data.enemy:data.own)||[];
   var atk=atkList.filter(function(p){
    return (typeof x.slotIdx==='number'&&atkList[x.slotIdx]===p)||p.name===x.name;})[0]
    ||atkList[x.slotIdx]||{};
   var buyou=(atk.stats||{})['武勇']||150;
   var foeTou=foeList.length?foeList.reduce(function(a,p){
    return a+(((p.stats||{})['統率'])||175);},0)/foeList.length:175;
   var troops=Math.max(0,typeof remain==='number'?remain:START_TROOPS);
   var troopTerm=(0.037*troops+175)*Math.pow(Math.min(1,troops/START_TROOPS),0.22);
   var base=1.37*(buyou-foeTou)+troopTerm;
   var atkHeishu=atk.heishu||(atkList[0]||{}).heishu||'';
   var foeHeishu=(foeList[0]||{}).heishu||'';
   var aff=1;
   if(atkHeishu&&foeHeishu&&atkHeishu!==foeHeishu){
    if(NORMAL_BEATS[atkHeishu]===foeHeishu)aff=1.125;
    else if(NORMAL_BEATS[foeHeishu]===atkHeishu)aff=0.875;
   }
   var buffPct=0;
   (atk.tacs||[]).forEach(function(tc){
    if(!isStaticTac(tc.cls))return;
    (tc.effectSpec||tc.supportSpec||[]).forEach(function(sp){
     var m=String(sp.label||'').match(/(?:兵刃与ダメージ|通常攻撃ダメージ|通常攻撃の与ダメージ|与ダメージ)(?:上昇が)?(\d+(?:\.\d+)?)%(?:上昇|に増加|増加)/);
     if(m&&!/計略与ダメージ/.test(sp.label))buffPct+=parseFloat(m[1]);
    });
   });
   buffPct=Math.min(50,buffPct);
   return Math.max(150,Math.round(base*aff*1.15*(1+buffPct/100)));
  }
  var turnRemain=[];
  var rep=out&&out.distribution&&out.distribution.rep;
  var seq=0;
  function initLines(t){
   ownTurns[t].concat(enemyTurns[t]).forEach(function(x){
    /* バフ・デバフ付与行は annotateEffects が先に付けるため保持し、
       兵損・回復の配分行だけを作り直す（配分→不発判定の順序逆転是正）。 */
    x.effects=(x.effects||[]).filter(function(e){return e.kind==='buff'||e.kind==='debuff';});
    x.dmgTroops=0;x.healTroops=0;x.seq=seq++;});
  }
  function endTurn(t,ended){
   turnRemain.push({own:own.reduce(function(a,m){return a+m.remain;},0),
    enemy:enemy.reduce(function(a,m){return a+m.remain;},0),ended:!!ended});
  }
  if(rep&&data.enemy&&data.enemy.length){
   /* サーバーの逐次過程（代表1戦＝残兵差中央値付近）と一致させる。
      各ターン・各軍の武将別被ダメ／回復総量はサーバー値そのままで、
      行への配分だけを戦法寄与比で行う。攻撃は相手軍へ、回復は自軍へ。
      処理順はサーバーと同じ「両軍ダメージ→両軍回復」。 */
   var ended=false,endedTurn=-1;
   /* 制約付き配分（2026-12-27 段階1）: 行水準下限のために代表過程の
      ターン総量を超えて配分する分（借入）は、後続ターンの総量から
      返済できる枠（各ターン最大50%返済の保守見積り45%）以内に限る。
      枠を超える場合は下限を単純に上げるのではなく発動行数を絞り
      （不発化）、戦闘総量と行水準を両立させる。分布 calc v590 は不変。 */
   function sumArr(a){return (a||[]).reduce(function(s2,v){return s2+(v||0);},0);}
   function futureCapacity(label,kind){
    var cap=0;
    for(var tt=t+1;tt<rep.turns.length;tt++){
     var fr=rep.turns[tt];if(!fr)continue;
     var gross,extra;
     if(kind==='dmg'){
      gross=sumArr(label==='自軍'?fr.takenEnemy:fr.takenOwn);
      extra=sumArr(label==='自軍'?fr.counterTakenEnemy:fr.counterTakenOwn)
       +sumArr(label==='自軍'?fr.dotTakenEnemy:fr.dotTakenOwn)
       +sumArr(label==='自軍'?fr.gunTakenEnemy:fr.gunTakenOwn);
     }else{
      gross=sumArr(label==='自軍'?fr.healedOwn:fr.healedEnemy);
      extra=sumArr(label==='自軍'?fr.gunHealedOwn:fr.gunHealedEnemy);
     }
     cap+=Math.max(0,gross-extra)*0.45;
    }
    return Math.floor(cap);
   }
   /* 傭兵（臨時兵力）継続中は表示残兵0でも行動できる。残兵0だけを
      根拠に潰走扱いすると、通常攻撃だけ出て能動・突撃の判定行が
      消える表示になる。 */
   function isMercenaryAt(sideLabel,name,tt){
    var lines=(sideLabel==='自軍'?ownTurns:enemyTurns)[tt]||[];
    return lines.some(function(x){
     if(x.name===name&&x.stateEffect&&/傭兵継続中/.test(x.stateEffect))return true;
     return (x.effects||[]).some(function(e){
      return e.kind==='buff'&&e.side===sideLabel&&e.name===name
       &&/傭兵.*付与/.test(e.text||'');});});
   }
   var teppekiCharges={}; /* 鉄壁: side|name -> [{tactic,prob,left,until}] 実ログ形式の消費表示用 */
   for(var t=0;t<8;t++){
    /* 三方挟撃の連動攻撃は次ターン開始時に発生源（友軍複数）ごとに
       1対1で出す（2026-12-26 J指摘）。付与ターンの馬場行へ
       まとめて兵損を付けない。 */
    if(t>0)[[ownTurns,data.own,'自軍'],[enemyTurns,data.enemy,'相手軍']]
    .forEach(function(cfg){
     (cfg[0][t-1]||[]).forEach(function(x){
      if(x.what!=='三方挟撃'||x.inactive||x.dead||x.blockedBy
       ||!(x._rendouSources||[]).length)return;
      x._rendouSources.forEach(function(srcName){
       var mem=(cfg[1]||[]).filter(function(m){return m.name===srcName;})[0];
       if(!mem)return;
       cfg[0][t].push({side:cfg[2],name:srcName,
        slotIdx:(typeof mem.slotIdx==='number'?mem.slotIdx:0),
        what:'三方挟撃',cls:'連動',fire:1,heal:0,rate:100,tgFire:1,tgHeal:1,
        speed:(mem.stats||{})['速度']||0,effSpeed:(mem.stats||{})['速度']||0,
        effects:[],dmgPct:x._rendouPct||174,extraLine:'rendou',_phase:-0.5,
        _rendouFrom:x.name});
      });
     });
    });
    initLines(t);
    ownTurns[t].forEach(function(x){var m=memberOf(own,x);
     if(m)x._snap={remain:m.remain,kills:m.kills,rescue:m.rescue};});
    enemyTurns[t].forEach(function(x){var m=memberOf(enemy,x);
     if(m)x._snap={remain:m.remain,kills:m.kills,rescue:m.rescue};});
    /* 副将潰走後はその武将の全行動を止める（計算側の生存人数比と同仕様）。
       配分側残兵と代表過程残兵の両方が0のときだけ潰走とする。
       配分側だけ0で表示残兵が残っている武将を「潰走（行動不可）」
       と表示しない（2026-12-26 J指摘）。 */
    [[ownTurns[t],own,'remainOwn'],[enemyTurns[t],enemy,'remainEnemy']]
    .forEach(function(cfg){
     cfg[0].forEach(function(x){
      var m=memberOf(cfg[1],x);
      var idx=m?cfg[1].indexOf(m):-1;
      var repPrev=(t>0&&rep.turns[t-1]&&rep.turns[t-1][cfg[2]])
       ?rep.turns[t-1][cfg[2]][idx]:START_TROOPS;
      if(m&&m.remain<=0&&!(repPrev>0)
       &&!isMercenaryAt(x.side,x.name,t)){x.dead=true;x.inactive=true;}
     });
    });
    var rt=rep.turns[t];
    /* 剣圧阻止（2026-12-23フルスキャン是正）: 阻止された通常攻撃・
       突撃行は配分前に不発として actShare を0にし、兵損は他行へ
       再配分する（表示兵損合計=計算総量を保つ）。 */
    var preventedNames={},preventedKeys={};
    (rt&&rt.events||[]).forEach(function(e,ei){
     var pm=String(e).match(/^\[([^\]]+)\]「通常攻撃」発動失敗/);
     if(!pm)return;
     var meta=(rt.eventMeta||[])[ei];
     if(meta&&meta.side&&typeof meta.slot==='number'&&meta.slot>=0)
      preventedKeys[meta.side+'|'+meta.slot]=true;
     else preventedNames[pm[1]]=true;});
    if(Object.keys(preventedNames).length||Object.keys(preventedKeys).length){
     ownTurns[t].concat(enemyTurns[t]).forEach(function(x){
      var prevented=preventedKeys[x.side+'|'+x.slotIdx]
       ||(preventedNames[x.name]
        &&!(ownTurns[t].some(function(y){return y.name===x.name;})
         &&enemyTurns[t].some(function(y){return y.name===x.name;})));
      if(prevented&&(x.what==='通常攻撃'||/突撃/.test(tacType(x.cls)))){
       x.inactive=true;x.blockedBy='剣圧封撃';x.diverted=false;
       x.effects=(x.effects||[]).filter(function(e){return e.kind!=='buff'&&e.kind!=='debuff';});
      }
     });
    }
    if(ended||!rt){
     ownTurns[t].concat(enemyTurns[t]).forEach(function(x){x.afterEnd=true;});
     endTurn(t,true);continue;
    }
    var sides=[
     {label:'自軍',lines:ownTurns[t],mine:own,foe:enemy,foeLabel:'相手軍',
      taken:rt.takenEnemy,healed:rt.healedOwn,
      counterTaken:rt.counterTakenEnemy||[],dotTaken:rt.dotTakenEnemy||[],
      gunTaken:rt.gunTakenEnemy||[],gunHealed:rt.gunHealedOwn||[],
      divertedTotal:(rt.divertedOwn||[]).reduce(function(a,v){return a+v;},0),
      foeDivertedTotal:(rt.divertedEnemy||[]).reduce(function(a,v){return a+v;},0)},
     {label:'相手軍',lines:enemyTurns[t],mine:enemy,foe:own,foeLabel:'自軍',
      taken:rt.takenOwn,healed:rt.healedEnemy,
      counterTaken:rt.counterTakenOwn||[],dotTaken:rt.dotTakenOwn||[],
      gunTaken:rt.gunTakenOwn||[],gunHealed:rt.gunHealedEnemy||[],
      divertedTotal:(rt.divertedEnemy||[]).reduce(function(a,v){return a+v;},0),
      foeDivertedTotal:(rt.divertedOwn||[]).reduce(function(a,v){return a+v;},0)}];
    /* 発動サンプリング: 能動・突撃は発動率で発動ターンだけ大きく出す。
       期待値を毎ターン薄く配ると1回あたり兵損が実戦（戦法1回数百〜千級）と合わない。 */
    function actShare(x,kind){
     var base=kind==='fire'?x.fire:x.heal;
     if(base<=0||x.dead)return 0;
     if(x.blockedBy)return 0; /* 剣圧阻止・制御不発行へ兵損/回復を付けない */
     /* 混乱で味方へ逸れた通常攻撃は相手軍への兵損に含めない。
        逸れ分はサーバー側で自軍被ダメ総量へ入っており、ここで相手軍へ
        配分すると二重計上と誤帰属になる。 */
     if(x.diverted)return 0;
     if(x.what==='通常攻撃'||isStaticTac(x.cls))return x.inactive?0:base;
     var rate=Math.max(1,Math.min(100,x.rate||35));
     /* 1回あたりの大きさは期待発動回数（準備・再発動不可込み）で割る。
        独立判定前提の100/発動率のままだと、再発動不可戦法の1回分が
        小さく表示される（総量は代表過程へ正規化されるため不変）。 */
     return x.inactive?0:base*100/rate*(x.actBoost||1);
    }
    function pickTargets(members,count,seedStr,pick,foeStats,provokeIdx,focus,quota){
     var idx=members.map(function(m,i){return i;})
      .filter(function(i){return members[i].remain>0;});
     if(!idx.length)idx=[0];
     /* 対象指定（敵大将・能力最高）を配分でも尊重する */
     if(pick==='leader')return [idx.indexOf(0)>=0?0:idx[0]];
     if(pick&&foeStats){
      var best=idx.slice().sort(function(a,b){
       return ((foeStats[b]||{})[pick]||0)-((foeStats[a]||{})[pick]||0);})[0];
      return [best];
     }
     var scored=idx.map(function(i){
      var w=(i===0?0.35:1)*members[i].weight
       *(quota?((quota[i]||0)+80)/500:1);
      /* 罵詈雑言の挑発（計算と同じ重み2.5・3ターン目まで・副将配置のみ） */
      if(provokeIdx===i&&t<3)w*=2.5;
      /* 挑発・牽制の逐次配分: 付与が有効な間、対象を付与者へ寄せる */
      if(focus&&focus.idx===i)w*=focus.weight;
      return {i:i,score:Math.pow(hash01(seedStr+'|'+i)+0.001,1/Math.max(w,1))};
     }).sort(function(a,b){return b.score-a.score;});
     return scored.slice(0,Math.max(1,Math.min(count,idx.length)))
      .map(function(x){return x.i;});
    }
    /* 挑発・牽制・援護/肩代わりの有効付与を付与行から再構成する。
       代表過程の総量は変えず、対象配分と被弾移転だけを正確化する。
       挑発7件（罵詈雑言以外）・牽制7件・援護/肩代わり8件が対象。 */
    var GRANT_DUR={'前後挟撃':1,'耐苦鍛錬':3,'機に乗ず':1,'金城湯池':1,'懐刀の謀臣':1,
     '陣前無我':1,'生死一顧':1,'罵詈雑言':1,'斗星北天':2,'殿軍奮戦':2};
    var grants=[],grantPurifies=[];
    [[ownTurns,'自軍'],[enemyTurns,'相手軍']].forEach(function(cfg){
     for(var gt=0;gt<=t;gt++)(cfg[0][gt]||[]).forEach(function(x){
      if(x.inactive||x.dead||x.blockedBy)return;
      (x.effects||[]).forEach(function(e){
       if(!e||e.negatedByInsight||(e.kind!=='buff'&&e.kind!=='debuff'))return;
       var txt=e.text||'',tac=e.tactic||x.what;
       if(e.kind==='buff'&&/浄化（([^）]*)）/.test(txt)){
        grantPurifies.push({side:e.side,target:e.name,turn:gt,
         speed:x.speed||0,items:txt.match(/浄化（([^）]*)）/)[1].split('・')});
       }
       var dm=txt.match(/(\d+)ターン/);
       var dur=/戦闘中/.test(txt)?8:(dm?parseInt(dm[1],10):(GRANT_DUR[tac]||1));
       if(t>gt+dur)return;
       var base={holderSide:x.side,holderIdx:(typeof x.slotIdx==='number'?x.slotIdx:0),
        holderName:x.name,targetSide:e.side,targetName:e.name,tactic:tac,
        holderCls:x.cls||'',gt:gt,dur:dur,grantSpeed:x.speed||0};
       if(/連撃.*付与/.test(txt)){base.kind='rengeki';grants.push(base);}
       else if(/挑発付与/.test(txt)){base.kind='provoke';grants.push(base);}
       else if(/牽制付与/.test(txt)){base.kind='restrain';grants.push(base);}
       else if(/^援護/.test(txt)||/肩代わり/.test(txt)){
        base.kind='support';
        /* 援護（2026-12-30 J確定）: 被弾移転率ではなく通常攻撃の対象変更。
           説明文に%が無い援護へ仮定移転率（旧85%）を付けない。
           肩代わりは説明文に明示された%（姻戚同盟20・勇志不抜20・
           樽俎折衝4/大将7・表裏比興3）だけを移転率として使う。 */
        var sm=txt.match(/(\d+)%肩代わり/);
        base.share=sm?parseInt(sm[1],10)/100:null;
        base.retarget=!sm;
        /* 保持者・被援護者の対応は戦法ごとに効果文から決める */
        if(tac==='電光石火'||tac==='三河魂'){
         base.supporterSide=e.side;base.supporterName=e.name;
         base.protectedSide=x.side;base.protectedName=x.name;
        }else if(tac==='樽俎折衝'||tac==='表裏比興'){
         base.supporterSide=e.side;base.supporterName=e.name;
         base.protectedSide=x.side;base.protectedName=x.name;
         if(tac==='樽俎折衝'&&(typeof x.slotIdx==='number'&&x.slotIdx===0))base.share=0.07;
        }else if(tac==='姻戚同盟'){
         base.supporterSide=x.side;base.supporterName=x.name;
         base.protectedSide=x.side;base.protectedName='';
        }else{
         base.supporterSide=x.side;base.supporterName=x.name;
         base.protectedSide=e.side;base.protectedName=e.name;
        }
        grants.push(base);
       }
      });
     });
    });
    function grantActive(gr,x,stateName){
     /* 付与は次ターンから持続分まで有効。付与ターン内は
        付与者より遅い武将にだけ効く。浄化で解除されたら無効。 */
     var on=(t>gr.gt&&t<=gr.gt+gr.dur)
      ||(t===gr.gt&&gr.grantSpeed>(x.speed||0));
     if(!on)return false;
     return !grantPurifies.some(function(pu){
      return pu.side===gr.targetSide&&pu.target===gr.targetName
       &&pu.items.indexOf(stateName)>=0&&pu.turn>=gr.gt
       &&(pu.turn<t||(pu.turn===t&&pu.speed>=(x.speed||0)));});
    }
    function focusFor(sd,x){
     var kind=x.what==='通常攻撃'?'provoke':'restrain';
     var g=grants.filter(function(gr){
      return gr.kind===kind&&gr.targetSide===sd.label
       &&gr.targetName===x.name&&gr.holderSide!==sd.label
       &&grantActive(gr,x,kind==='provoke'?'挑発':'牽制');})[0];
     if(!g)return null;
     var w=g.tactic==='斗星北天'?6:(kind==='provoke'?4:3);
     return {idx:g.holderIdx,weight:w,kind:kind};
    }
    function supportMapFor(sd){
     /* 被弾側（sd.foe）の中での移転: protectedIdx→{supporterIdx,share} */
     var foeLabel=sd.label==='自軍'?'相手軍':'自軍';
     var map={};
     grants.forEach(function(gr){
      if(gr.kind!=='support'||gr.share==null||gr.protectedSide!==foeLabel
       ||gr.supporterSide!==foeLabel||t>=gr.gt+gr.dur)return;
      var pi=sd.foe.map(function(m){return m.name;}).indexOf(gr.protectedName);
      var si=sd.foe.map(function(m){return m.name;}).indexOf(gr.supporterName);
      if(pi>=0&&si>=0&&pi!==si)
       map[pi]={supporterIdx:si,share:gr.share};
     });
     return map;
    }
    sides.forEach(function(sd){
     /* 相手軍の被ダメ総量には相手自身の混乱逸れ（味方攻撃）が含まれる。
        逸れ行がログにある場合だけ分離し、自軍の与ダメへ誤帰属させない。
        逸れ分は下で逸れた通常攻撃行へ味方損失として付ける。 */
     var divLines=sd.lines.filter(function(x){return x.diverted&&!x.dead;});
     sd._divLines=divLines;
     var foeDivLines=(sd.label==='自軍'?enemyTurns[t]:ownTurns[t])
      .filter(function(x){return x.diverted&&!x.dead;});
     var takenGross=sd.taken.reduce(function(a,v){return a+v;},0)
      -(foeDivLines.length?Math.min(sd.foeDivertedTotal,
        sd.taken.reduce(function(a,v){return a+v;},0)):0);
     /* 反撃（剣圧）・継続ダメージ（準備期間）・斉射は発生源とタイミングが
        決まっているため、汎用配分から分離して専用行で表示する。
        分離しないと義輝ブロック等へ即時ダメージとして誤帰属する。 */
     var extraTaken=Math.min(takenGross,
      sd.counterTaken.concat(sd.dotTaken,sd.gunTaken)
       .reduce(function(a,v){return a+(v||0);},0));
     sd._extraTaken=extraTaken;
     var takenTotal=Math.max(0,takenGross-extraTaken);
     /* 継続ティックの実測水準化（2026-12-27 J指摘）: 代表過程の継続分は
        繰延べ占有率×2ターン分割×敵3名配分で希釈され、実測
        （中毒・火傷96%で536〜640）に対し22程度まで薄まる。表示では
        「率×基礎値（計略: 知略差×1.37＋兵数項）」を付与対象のみへ出し、
        増分は同ターンの即時分（takenTotal）から差し引いて総量を保存する。
        分布（calc v590）は不変で表示配分のみの是正。 */
     (function(){
      var dotArr=sd.dotTaken||[];
      if(!dotArr.some(function(v){return v>0;})||takenTotal<=0)return;
      var atkList=(sd.label==='自軍'?data.own:data.enemy)||[];
      var foeList=(sd.label==='自軍'?data.enemy:data.own)||[];
      var maxChi=Math.max.apply(null,atkList.map(function(p){
       return (p.stats||{})['知略']||175;}).concat([175]));
      var foeChi=foeList.length?foeList.reduce(function(a,p){
       return a+(((p.stats||{})['知略'])||175);},0)/foeList.length:175;
      var avgRemain=sd.mine.length?sd.mine.reduce(function(a,m){
       return a+Math.max(0,m.remain);},0)/sd.mine.length:START_TROOPS;
      var troopTerm=(0.037*avgRemain+175)
       *Math.pow(Math.min(1,avgRemain/START_TROOPS),0.22);
      var tick=Math.max(200,Math.min(900,
       Math.round((1.37*(maxChi-foeChi)+troopTerm)*0.98)));
      var boosted=dotArr.map(function(v,i){
       if(!(v>0)||!sd.foe[i]||sd.foe[i].remain<=0)return v||0;
       if(v>=tick*0.5)return v; /* 既に実測水準なら触らない */
       return Math.min(tick,sd.foe[i].remain);});
      var extra=boosted.reduce(function(a,v,i){
       return a+Math.max(0,v-(dotArr[i]||0));},0);
      if(extra<=0)return;
      var capExtra=Math.floor(takenTotal*0.5);
      if(extra>capExtra){
       var ratio=capExtra/extra;
       boosted=boosted.map(function(v,i){
        return (dotArr[i]||0)+Math.floor(Math.max(0,v-(dotArr[i]||0))*ratio);});
       extra=boosted.reduce(function(a,v,i){
        return a+Math.max(0,v-(dotArr[i]||0));},0);
      }
      if(extra<=0)return;
      sd.dotTaken=boosted;
      takenTotal=Math.max(0,takenTotal-extra);
      sd._extraTaken+=extra;
     })();
     if(divLines.length){
      /* 代表過程の逸れ総量が0でも、付与表示がある混乱は逸れとして
         表示する（総量0で敵攻撃に戻る control_violation 是正） */
      var divAlloc=allocInt(Math.max(sd.divertedTotal,1),divLines.map(function(x){return Math.max(1,x.fire||1);}));
      divLines.forEach(function(x,di){
       x._divTotal=Math.min(900,Math.max(divAlloc[di],Math.round(normalCapFor(sd.label,x,START_TROOPS)*0.5)));
       var allyIdx=sd.mine.map(function(m,i){return i;})
        .filter(function(i){return (typeof x.slotIdx==='number'?i!==x.slotIdx:sd.mine[i].name!==x.name)&&sd.mine[i].remain>0;});
       if(!allyIdx.length)allyIdx=[sd.mine.map(function(m){return m.name;}).indexOf(x.name)];
       x._divTargets=[allyIdx[Math.floor(hash01(sd.label+'|div|'+x.name+'|'+t)*allyIdx.length)]];
      });
     }
     /* 代表過程の武将別被ダメ・回復量へ対象配分を寄せる（残兵整合用） */
     sd._takenQuota=sd.taken.map(function(v,i){
      return Math.max(0,v-(sd.counterTaken[i]||0)-(sd.dotTaken[i]||0)-(sd.gunTaken[i]||0));});
     sd._healQuota=sd.healed.map(function(v,i){
      return Math.max(0,v-(sd.gunHealed[i]||0));});
     var fireLines=sd.lines.filter(function(x){return x.fire>0;});
     if(takenTotal>0&&!fireLines.length&&sd.mine.length){
      var syn={side:sd.label,name:sd.mine[0].name,what:'通常攻撃',cls:'',fire:1,heal:0,
       rate:100,tgFire:1,tgHeal:1,speed:0,effects:[],dmgTroops:0,healTroops:0,seq:seq++};
      sd.lines.push(syn);fireLines=[syn];
     }
     /* 配分はモデル水準（通常攻撃=武勇-統率式、戦法=ダメージ率×
        通常攻撃水準、回復=回復率×水準）を基準にし、代表過程の
        ターン総量へ比例スケールする（2026-12-26 J指摘是正）。
        スケールは0.45〜1.25に制限し、倍率に見合わない極小
        （かかれ柴田154%で各22）・極大（同1,190）のぶれをなくす。
        総量が大きいターンは不発戦法を発動扱いにし、小さいターンは
        効果行の無い戦法から不発扱いにして水準を保つ。
        分布（calc v590）は不変で、表示配分のみの是正。 */
     function staticDmgSpec(x){
      return (x.effectSpec||[]).some(function(sp){
       return /(計略|兵刃)ダメージ\d+%/.test(sp.label||'')
        &&(!sp.turnList||sp.turnList.indexOf(t)>=0);});
     }
     /* 反撃14件（明示7＋公方之太刀＋被弾返し6、2026-12-27）: ダメージは
        被弾時の反撃専用行で出すため、戦法行自体へ兵損配分を付けない。
        静的戦法の反撃行に兵損が付かず配分0化していた／逆に汎用配分で
        対象誤りになる二重構造を解消する。総量は反撃切り分けで保存。 */
     var COUNTER_TACTICS={'大太刀力士隊':1,'古今独歩':1,'堅忍不抜':1,'腹中鱗甲':1,
      '不屈の精神':1,'肥前の熊':1,'洞察反撃':1,'公方之太刀':1,'剛毅木訥':1,
      '御旗楯無':1,'月華鶴影':1,'援護射撃':1,'耐苦鍛錬':1,'三河武士':1};
     function isDamageLine(x){
      if(COUNTER_TACTICS[x.what])return false;
      if(!(x.fire>0)||x.dead||x.diverted||x.blockedBy
       ||x.cooldownPhase||x.prepPhase||x.counterOnly)return false;
      if(x.what==='三方挟撃'&&x.extraLine!=='rendou')return false;
      if(isStaticTac(x.cls)&&!staticDmgSpec(x))return false;
      return true;
     }
     /* 被ダメ減・与ダメ増プール（2026-12-27）: 加算プール・合計90%頭打ち・
        相殺後判定を表示配分重みへ適用する。種別限定（兵刃/計略/通常攻撃/
        能動/突撃）は該当種別にだけ効く。対象人数で按分し、総量は
        dmgScale の再正規化で保存するため分布（calc v590）は不変。 */
     function poolFactor(x,kind){
      /* desiredDmgは反転判定ループで反復呼ばれるためターン内キャッシュ */
      var cacheKey=t+'|'+kind;
      if(x._poolCache&&x._poolCache[cacheKey]!=null)return x._poolCache[cacheKey];
      var inc=0,red=0;
      var foeLines2=sd.label==='自軍'?enemyTurns[t]:ownTurns[t];
      function kindOk(pk){
       if(!pk)return true;
       if(pk==='通常攻撃')return x.what==='通常攻撃';
       if(pk==='能動戦法')return /能動/.test(tacType(x.cls));
       if(pk==='突撃戦法')return /突撃/.test(tacType(x.cls));
       return pk===kind;}
      function cumPoolPct(ps,grantTurn){
       if(!ps.cum)return ps.pct;
       var c=ps.cum;
       if(c.decayPct)return c.base*Math.pow(1-c.decayPct/100,t);
       if(c.poolStacks)return ps.pct*c.poolStacks;
       if(c.dur){
        /* 持続型は付与ターンから dur ターン有効。重ねは付与回数で数え
           上限で頭打ち（威風凜々・松柏之操・風流武者・直諫敢行）。 */
        return ps.pct; /* 重ね分は scan 側で付与行ごとに加算 */
       }
       var stacks=c.max!=null?Math.min(c.max,t+1):t+1;
       if(c.base)return c.base+c.per*Math.max(0,stacks-1);
       return ps.pct*stacks;
      }
      function scan(lines,isOwn,grantTurn){
       (lines||[]).forEach(function(ln){
        if(ln.dead||ln.blockedBy)return;
        if(grantTurn==null&&!isStaticTac(ln.cls)&&ln.inactive)return;
        if(grantTurn!=null&&(ln.inactive||ln.afterEnd))return;
        (ln.poolSpec||[]).forEach(function(ps){
         if(!kindOk(ps.kind))return;
         if(grantTurn!=null&&!(ps.cum&&ps.cum.dur))return;
         if(grantTurn!=null&&t>grantTurn+ps.cum.dur-1)return;
         if(t<(ps.minTurn||0))return;
         if(ps.maxTurn>=0&&t>ps.maxTurn)return;
         if(grantTurn==null&&ps.turnList&&ps.turnList.indexOf(t)<0)return;
         if(grantTurn!=null&&ps.turnList&&ps.turnList.indexOf(grantTurn)<0)return;
         var wgt=ps.selfOnly?(ln.name===x.name?1:0)
          :ps.excludeSelf?(ln.name===x.name?0:Math.min(1,(ps.count||1)/2))
          :Math.min(1,(ps.count||1)/3);
         if(!wgt)return;
         if(isOwn&&ps.side==='与ダメージ'&&ps.dir==='上昇'&&ps.targetSide==='own')inc+=cumPoolPct(ps,grantTurn)*wgt;
         else if(isOwn&&ps.side==='被ダメージ'&&ps.dir==='上昇'&&ps.targetSide==='enemy')inc+=cumPoolPct(ps,grantTurn)*wgt;
         else if(!isOwn&&ps.side==='被ダメージ'&&ps.dir==='低下'&&ps.targetSide==='own')red+=cumPoolPct(ps,grantTurn)*wgt;
         else if(!isOwn&&ps.side==='与ダメージ'&&ps.dir==='低下'&&ps.targetSide==='enemy')red+=cumPoolPct(ps,grantTurn)*wgt;
        });});}
      scan(sd.lines,true);scan(foeLines2,false);
      for(var gt2=Math.max(0,t-3);gt2<t;gt2++){
       scan((sd.label==='自軍'?ownTurns:enemyTurns)[gt2],true,gt2);
       scan((sd.label==='自軍'?enemyTurns:ownTurns)[gt2],false,gt2);
      }
      var factor=Math.max(0.1,Math.min(2,1+(inc-Math.min(90,red))/100));
      x._poolCache=x._poolCache||{};x._poolCache[cacheKey]=factor;
      return factor;
     }
     function stratCapFor(x,actor0){
      var atkList=(sd.label==='自軍'?data.own:data.enemy)||[];
      var foeList=(sd.label==='自軍'?data.enemy:data.own)||[];
      var atk=atkList[x.slotIdx]||atkList.filter(function(q){return q.name===x.name;})[0]||{};
      var foeChi=foeList.length?foeList.reduce(function(a,q){
       return a+(((q.stats||{})['知略'])||175);},0)/foeList.length:175;
      var troops=actor0?actor0.remain:START_TROOPS;
      var troopTerm=(0.037*troops+175)*Math.pow(Math.min(1,troops/START_TROOPS),0.22);
      return Math.max(150,1.37*(((atk.stats||{})['知略']||150)-foeChi)+troopTerm);
     }

     /* 累積型の平均保存ターン傾斜（accumFactor置換・表示配分のみ）:
        属性累積は後半ほど強く、相手の三河魂累積は後半ほど弱く配分する。
        TW加重平均で正規化し総量・分布（calc v590）は変えない。
        代表行のダメージを引き直すのではなく配分重みだけを傾ける。 */
     var TW_CUM=[.07,.11,.13,.14,.14,.14,.135,.135];
     function cumTilt(x){
      var f=1;
      (x.effectSpec||[]).forEach(function(sp){
       if(!sp.cum||!sp.cum.attr)return;
       var per=sp.cum.unit==='%'?sp.cum.per*0.005:sp.cum.per*0.0025;
       if(!per)return;
       var stacks=function(tt){return sp.cum.max!=null?Math.min(sp.cum.max,tt+1):tt+1;};
       var avg=0;for(var i=0;i<8;i++)avg+=TW_CUM[i]*stacks(i);
       f*=1+per*(stacks(t)-avg);
      });
      var foeMembers=sd.label==='自軍'?data.enemy:data.own;
      if((foeMembers||[]).some(function(m){
       return (m.tacs||[]).some(function(tc){return tc.name==='三河魂';});})){
       var exp=function(tt){return Math.min(8,0.67*tt);};
       var avg2=0;for(var j=0;j<8;j++)avg2+=TW_CUM[j]*exp(j);
       f*=1-0.0125*(exp(t)-avg2);
      }
      return Math.max(0.8,Math.min(1.25,f));
     }
     function desiredDmg(x){
      var actor0=memberOf(sd.mine,x);
      var cap=normalCapFor(sd.label,x,actor0?actor0.remain:START_TROOPS);
      if(x.what==='通常攻撃')
       return cap*0.9*(x.rengeki?1.94:1)*poolFactor(x,'兵刃')*cumTilt(x);
      if(x.dmgParts&&x.dmgParts.length){
       /* 兵刃＋計略同時戦法: 部品ごとに基礎値を分離して合算する。
          兵刃=武勇vs統率（cap）、計略=知略vs知略。従来は最大率1部品分
          しか計上されず、海道一563（1射分水準）の過小表示になっていた。 */
       var atkList2=(sd.label==='自軍'?data.own:data.enemy)||[];
       var foeList2=(sd.label==='自軍'?data.enemy:data.own)||[];
       var atk2=atkList2[x.slotIdx]||atkList2.filter(function(q){return q.name===x.name;})[0]||{};
       var foeChi=foeList2.length?foeList2.reduce(function(a,q){
        return a+(((q.stats||{})['知略'])||175);},0)/foeList2.length:175;
       var troops2=actor0?actor0.remain:START_TROOPS;
       var troopTerm2=(0.037*troops2+175)*Math.pow(Math.min(1,troops2/START_TROOPS),0.22);
       var stratCap=Math.max(150,1.37*(((atk2.stats||{})['知略']||150)-foeChi)+troopTerm2);
       var parts2=x.dmgParts.slice();
       if(x.dmgLeaderExtra&&t>x.dmgLeaderExtra.afterCumMaxTurn)
        parts2=parts2.concat(x.dmgLeaderExtra.parts);
       x._mixedWeights=parts2.map(function(pt){
        return (pt.kind==='計略'?stratCap:cap)*0.87*pt.pct/100
         *poolFactor(x,pt.kind);});
       x._mixedParts=parts2;
       var renFactorM=x._rengekiAssault&&/突撃/.test(tacType(x.cls))
        ?(x._rengekiSecondOnly?1:2):1;
       return x._mixedWeights.reduce(function(a,v){return a+v;},0)*renFactorM*cumTilt(x);
      }
      var pct=x.dmgPct>0?x.dmgPct:160;
      var ren=(x.effectSpec||[]).filter(function(sp){
       return /^連動攻撃/.test(sp.label||'');})[0];
      if(ren){var rm=String(ren.label).match(/連動攻撃(\d+(?:\.\d+)?)%/);
       if(rm)pct=parseFloat(rm[1]);}
      var targets=Math.max(1,x.tgFire||1);
      if(isStaticTac(x.cls)){
       var dn=(x.effects||[]).filter(function(e){
        return e.kind==='debuff'&&/(計略|兵刃)ダメージ\d+%/.test(e.text||'');}).length;
       if(dn)targets=dn;
      }
      /* 計略のみ・高い方依存・継続知略依存は計略式（知略vs知略）で配分。
         風林火山は旗ターン（林=計略92／火=兵刃156）で種別・率を切り替える。 */
      var baseCap=cap,poolKind='兵刃';
      if(x.what==='風林火山'){
       var flag=(x.effectSpec||[]).filter(function(sp){
        return /(計略|兵刃)ダメージ\d+%/.test(sp.label||'')
         &&(!sp.turnList||sp.turnList.indexOf(t)>=0);})[0];
       if(flag){var fm=String(flag.label).match(/(計略|兵刃)ダメージ(\d+(?:\.\d+)?)%/);
        if(fm){poolKind=fm[1];pct=parseFloat(fm[2]);
         baseCap=poolKind==='計略'?stratCapFor(x,actor0):cap;}}
      }else if(x.dmgKind==='計略'){baseCap=stratCapFor(x,actor0);poolKind='計略';}
      else if(x.dmgKind==='高い方'){
       var sc=stratCapFor(x,actor0);
       baseCap=Math.max(cap,sc);poolKind=sc>cap?'計略':'兵刃';}
      /* 連撃時は突撃を2回判定するため期待配分重みは2倍
         （2回目のみ発動の場合は1回分）。総量は再正規化で保存し分布不変。 */
      var renFactor=x._rengekiAssault&&/突撃/.test(tacType(x.cls))
       ?(x._rengekiSecondOnly?1:2):1;
      return baseCap*0.87*pct/100*targets*poolFactor(x,poolKind)*renFactor*cumTilt(x);
     }
     function synthBuffRows(x){
      (x.effectSpec||[]).forEach(function(sp){
       if(sp.staticSupport)return;
       /* 制御付与行は annotateEffects が付与対象・持続・行動停止と
          一体で生成する正本。ここで合成すると、付与行だけ表示され
          制御停止が伴わない（無策・威圧付与後に行動する）表示になる
          （2026-12-27 J指摘・総当たり監査 control_violation） */
       if(sp.kind==='debuff'
        &&/^(無策|封撃|麻痺|威圧|混乱|挑発|牽制|疲弊|通常攻撃不可|能動発動阻止)/.test(sp.label||''))return;
       var poolNames=(sp.targetSide==='enemy'
        ?(sd.label==='自軍'?data.enemy:data.own)
        :(sd.label==='自軍'?data.own:data.enemy))||[];
       var names=poolNames.map(function(m){return m.name;});
       var targets;
       if(sp.selfOnly)targets=[x.name];
       else if(/突撃/.test(tacType(x.cls))&&sp.targetSide==='enemy'
        &&normalTargetMap&&normalTargetMap[sd.label+'|'+x.name+'|'+t])
        targets=[normalTargetMap[sd.label+'|'+x.name+'|'+t]];
       else if(sp.excludeSelf)targets=names.filter(function(n){return n!==x.name;}).slice(0,sp.count||2);
       else targets=names.slice(0,sp.count||1);
       targets.forEach(function(n){
        if((x.effects||[]).some(function(e){
         return e.kind===(sp.kind||'buff')&&e.name===n&&e.text===sp.label;}))return;
        x.effects.push({kind:sp.kind||'buff',
         side:sp.targetSide==='enemy'?sd.foeLabel:sd.label,
         name:n,text:sp.label,tactic:x.what,grantSide:sd.label,grantTurn:t});
       });
      });
     }
     /* 連撃は付与ターン（能動発動時・通常攻撃前）に付与され同ターンに発動し、
        翌ターンの準備期間に消失する（2026-12-26実ゲーム動画）。
        戦闘中持続の常時連撃は毎ターン。 */
     /* 連撃付与の再判定は発動化（flip）後にも行う。総量調整で後から
        発動化した突撃戦法（身命一擲等）の連撃付与行だけ表示され、
        連撃の通常攻撃・突撃再判定が欠ける表示を防ぐ。 */
     function assignRengeki(){
      fireLines.forEach(function(x){
       if(x.what!=='通常攻撃'||x.inactive||x.dead||x.blockedBy)return;
       var rg=grants.filter(function(g){
        return g.kind==='rengeki'&&g.targetSide===sd.label
         &&g.targetName===x.name
         /* 突撃付与（荒切）は通常攻撃後の付与のため翌ターンに発動する */
         &&(/突撃/.test(tacType(g.holderCls))?t===g.gt+1
          :(t===g.gt||g.dur>=8));})[0];
       if(!rg){
        sd.lines.forEach(function(ln){
         if(rg||ln.inactive||ln.dead||ln.blockedBy)return;
         if(/突撃/.test(tacType(ln.cls)))return;
         (ln.effects||[]).forEach(function(e){
          if(!rg&&e.kind==='buff'&&e.side===sd.label&&e.name===x.name
           &&/連撃.*付与/.test(e.text||''))
           rg={tactic:e.tactic||ln.what};});});
       }
       if(rg){x.rengeki=true;x.rengekiTactic=rg.tactic;}
      });
      var rengekiActors={};
      fireLines.forEach(function(x){
       if(x.what==='通常攻撃'&&x.rengeki&&!x.inactive)
        rengekiActors[x.name]=x.rengekiTactic||true;});
      fireLines.forEach(function(x){
       if(x.what==='通常攻撃'||!/突撃/.test(tacType(x.cls)))return;
       if(!rengekiActors[x.name]||x.dead||x.blockedBy)return;
       x._rengekiAssault=true;
       if(x.inactive&&hash01(sd.label+'|rengekiAssault2|'+x.name+'|'+x.what+'|'+t)
         <(x.rate||35)/100){
        x.inactive=false;x._rengekiSecondOnly=true;x._flipped=true;
        synthBuffRows(x);
       }
      });
     }
     assignRengeki();
     var dmgLines=fireLines.filter(isDamageLine);
     /* 相模の獅子の計略178%は鉄壁残存時のみ（従来仕様を維持） */
     dmgLines.forEach(function(x){
      if(x.what!=='相模の獅子')return;
      var grantTargets=(x.effects||[]).filter(function(e){
       return e.kind==='buff'&&/鉄壁\d+(?:\.\d+)?%・\d+回分付与/.test(e.text||'');});
      var branch=grantTargets.some(function(e){
       return (teppekiCharges[sd.label+'|'+e.name]||[])
        .some(function(c){return c.left>0&&t<=c.until;});});
      if(branch)x._sagamiBranch=true;
      else x._sagamiOff=true;
     });
     var activeDmg=dmgLines.filter(function(x){return !x.inactive&&!x._sagamiOff;});
     var dmgFloorScale=t===0?0.9:0.65;
     var borrowKey=sd.label;
     var borrowLeft=(applyTroops._borrow||{})[borrowKey]||0;
     var repayCap=Math.floor(takenTotal*0.5);
     var repay=borrowLeft>0?Math.min(repayCap,borrowLeft):0;
     var takenAdj=takenTotal-repay;
     function desiredSumOf(list){
      return list.reduce(function(a,x){return a+desiredDmg(x);},0);}
     /* 総量が大きい: 不発戦法を発動扱い（クールタイム遵守） */
     var flipGuard=0;
     while(desiredSumOf(activeDmg)*1.15<takenTotal&&flipGuard++<4){
      var lastFired0=applyTroops._lastFired||{};
      var cand=dmgLines.filter(function(x){
       /* 準備戦法は判定成功ターンに即発動化しない（準備→翌ターン発動） */
       if(!x.inactive||x.blockedBy||x.dead||x._sagamiOff||(x.prep||0)>0||activeDmg.indexOf(x)>=0)return false;
       /* 制御付与を持つ行は発動化しない（付与行・停止が合成できず消える） */
       if((x.effectSpec||[]).some(function(sp){return sp.kind==='debuff'
        &&/^(無策|封撃|麻痺|威圧|混乱|挑発|牽制|疲弊)/.test(sp.label||'');}))return false;
       var lk=sd.label+'|'+x.name+'|'+x.what;
       return !(typeof lastFired0[lk]==='number'
        &&t-lastFired0[lk]<=(x.cooldown||0));
      }).sort(function(a,b){
       return hash01(sd.label+'|flip|'+b.name+'|'+b.what+'|'+t)
        -hash01(sd.label+'|flip|'+a.name+'|'+a.what+'|'+t);})[0];
      if(!cand)break;
      cand.inactive=false;cand._flipped=true;synthBuffRows(cand);
      activeDmg.push(cand);
     }
     /* 総量が小さい: 効果行の無い戦法から不発扱いにして水準を保つ */
     var deactGuard=0;
     while(desiredSumOf(activeDmg)*0.4>takenTotal&&deactGuard++<8){
      var dcand=activeDmg.filter(function(x){
       /* 準備完了ターンの発動は不発化しない（前ターン発動準備と矛盾する） */
       return x.what!=='通常攻撃'&&!(x.heal>0)&&!isStaticTac(x.cls)
        &&!x.prepCompleted&&x.extraLine!=='rendou'
        /* 制御付与行を持つ行は不発化しない（annotate済みpendingと矛盾） */
        &&!(x.effects||[]).some(function(e){return e.kind==='debuff'
         &&/^(無策|封撃|麻痺|威圧|混乱)/.test(e.text||'');})
        /* 浄化行を不発化すると制御判定（finalControlCheck）と表示が
           食い違い control_violation になるため不発化しない */
        &&!(x.effects||[]).some(function(e){return /浄化/.test(e.text||'');});})
       .sort(function(a,b){
        function rank(x){
         var hasEff=(x.effects||[]).some(function(e){
          return e.kind==='buff'||e.kind==='debuff';});
         if(!hasEff)return 0;
         if(/突撃/.test(tacType(x.cls)))return 1;
         return 2;}
        return rank(a)-rank(b)||desiredDmg(a)-desiredDmg(b);})[0];
      if(!dcand)break;
      dcand.inactive=true;dcand._deactivated=true;
      dcand.effects=(dcand.effects||[]).filter(function(e){
       return e.kind!=='buff'&&e.kind!=='debuff';});
      activeDmg=activeDmg.filter(function(x){return x!==dcand;});
     }
     assignRengeki();
     /* 連撃時突撃で発動化した行が配分対象から漏れていたら加える */
     fireLines.forEach(function(x){
      if(x._rengekiAssault&&!x.inactive&&isDamageLine(x)
       &&activeDmg.indexOf(x)<0)activeDmg.push(x);});
     var dmgDesired=activeDmg.map(desiredDmg);
     var dmgDesiredSum=dmgDesired.reduce(function(a,v){return a+v;},0);
     /* 1ターン目は代表過程のターン配分（TW=0.07、平均の56%）で総量が
        小さく、表示行は通常攻撃・反撃とも全量出るため配分スケールが
        0.3前後まで沈み「全然通っていない」表示になっていた
        （2026-12-27 J指摘）。実ゲームの1ターン目通常攻撃は満額のため、
        1ターン目の下限を0.85・以降0.65へ引き上げる。分布（calc v590）は不変で
        表示配分のみ。総量は代表過程から乖離する分が残件として残る。 */
     /* ターン間借入（2026-12-27）: 下限スケールで代表過程総量を超えた分は
        後続ターンの総量から差し引き（各ターン最大50%減）、戦闘総量と
        最終残兵を代表過程へ一致させたまま1ターン目を実水準にする。 */
     var dmgScale=dmgDesiredSum>0
      ?Math.max(t===0?0.9:0.65,Math.min(1.15,takenAdj/dmgDesiredSum)):0;
     /* 制約付き配分: 下限スケールの借入は台帳で後続ターンから返済し
        戦闘総量を保存する。ただし1ターンの配分が代表過程ターン総量の
        2倍+1,000を超える極端な乖離は頭打ちにする（行水準は下限以上を
        保ったまま総量乖離の突出だけを抑える）。 */
     var turnCap=Math.max(takenAdj,
      sd.taken.reduce(function(a,v){return a+v;},0)*2+1000-(sd._extraTaken||0));
     if(dmgDesiredSum>0)dmgScale=Math.min(dmgScale,turnCap/dmgDesiredSum);
     var dmgTotalAlloc=Math.round(dmgDesiredSum*dmgScale);
     applyTroops._borrow[borrowKey]=Math.max(0,
      borrowLeft-repay+(dmgTotalAlloc-takenAdj));
     var dmgAlloc=allocInt(dmgTotalAlloc,dmgDesired);
     (function(){
      var nIdx=[],tIdx=[];
      activeDmg.forEach(function(x,i){
       (x.what==='通常攻撃'?nIdx:tIdx).push(i);});
      if(!nIdx.length||!tIdx.length)return;
      var nDes=nIdx.reduce(function(a,i){return a+dmgDesired[i];},0);
      var nTarget=Math.min(Math.round(nDes*dmgFloorScale),
       Math.round(dmgTotalAlloc*0.75));
      var nCur=nIdx.reduce(function(a,i){return a+dmgAlloc[i];},0);
      if(nTarget<=nCur)return;
      var nAlloc=allocInt(nTarget,nIdx.map(function(i){return dmgDesired[i];}));
      var tAlloc=allocInt(dmgTotalAlloc-nTarget,
       tIdx.map(function(i){return dmgDesired[i];}));
      nIdx.forEach(function(idx,k){dmgAlloc[idx]=nAlloc[k];});
      tIdx.forEach(function(idx,k){dmgAlloc[idx]=tAlloc[k];});
     })();
     /* 武将別下限保証（2026-12-30 案A）: 通常攻撃はモデル値×下限率の床、
        全体・複数対象で率140%以上の戦法はper対象床を持つ。不足分は
        床を超える行から上限50%で徴収し、残りは借入台帳へ積む。
        poolFactor沈下・turnCap・75%頭打ちで通常が平均90未満へ沈む是正。 */
     (function(){
      var floors=activeDmg.map(function(x){
       var actor0=memberOf(sd.mine,x);
       var cap=normalCapFor(sd.label,x,actor0?actor0.remain:START_TROOPS);
       var f=0;
       if(x.what==='通常攻撃')
        f=Math.round(cap*0.9*(x.rengeki?1.94:1)*(t===0?0.55:0.55));
       else if((x.tgFire||1)>=2&&(x.dmgPct||0)>=140)
        f=Math.round(cap*0.87*(x.dmgPct/100)*0.56)*Math.max(1,x.tgFire||1);
       x._dmgFloor=f;
       x._normalFloor=x.what==='通常攻撃'?(x.rengeki?f/1.94:f):0;
       return f;});
      var short=0;
      floors.forEach(function(f,i){if(dmgAlloc[i]<f)short+=f-dmgAlloc[i];});
      if(short<=0)return;
      var donors=[];
      floors.forEach(function(f,i){
       var over=dmgAlloc[i]-Math.max(f,Math.round(dmgDesired[i]*0.75));
       if(over>0)donors.push({i:i,cap:Math.min(over,Math.floor(dmgAlloc[i]*0.5))});});
      var donorCap=donors.reduce(function(a,d){return a+d.cap;},0);
      var fund=Math.min(short,donorCap);
      if(fund>0){
       var cuts=allocInt(fund,donors.map(function(d){return d.cap;}));
       donors.forEach(function(d,k){dmgAlloc[d.i]-=Math.min(cuts[k],d.cap);});
      }
      /* 借入は後続ターン返済枠（futureCapacity）以内に限る。
         枠を超える分は床を比例的に部分適用し、総量乖離を増やさない */
      var borrowRoom=Math.max(0,futureCapacity(sd.label,'dmg')
       -Math.max(0,applyTroops._borrow[borrowKey]||0));
      var added=Math.min(short-fund,borrowRoom);
      if(added>0){
       dmgTotalAlloc+=added;
       applyTroops._borrow[borrowKey]=(applyTroops._borrow[borrowKey]||0)+added;
      }
      var raiseRatio=short>0?Math.min(1,(fund+added)/short):1;
      floors.forEach(function(f,i){
       if(dmgAlloc[i]<f)dmgAlloc[i]+=Math.round((f-dmgAlloc[i])*raiseRatio);});
     })();
     /* 配分後クランプ＋通常床優先（2027-01-01総当たり監査是正）:
        - 通常行はモデル上限（normalCapFor、連撃は1.94倍）でクランプし
          超過分は戦法行へ比例再配分する（前田利家T2の上限超過）。
        - 戦法行は率×モデル基礎値水準（desiredの1.35倍）でクランプし
          超過分は通常行（上限内）へ再配分、残りは総量から落とす
          （turn_mean_anomaly高値側）。
        - 通常床が未達なら戦法行の床超え分から優先的に充てる
          （turn_normal_average_low）。総量は増やさない。 */
     (function(){
      var caps=activeDmg.map(function(x,i){
       var actor0=memberOf(sd.mine,x);
       var cap=normalCapFor(sd.label,x,actor0?actor0.remain:START_TROOPS);
       if(x.what==='通常攻撃')return Math.round(cap*(x.rengeki?1.94:1));
       return Math.max(Math.round(dmgDesired[i]*1.35),
        Math.round(cap*0.87*((x.dmgPct||160)/100)*Math.max(1,x.tgFire||1)*1.15));
      });
      /* 通常床優先: 戦法行から徴収 */
      activeDmg.forEach(function(x,i){
       if(x.what!=='通常攻撃')return;
       var floor=x._dmgFloor||0;
       if(dmgAlloc[i]>=floor)return;
       var need=Math.min(floor,caps[i])-dmgAlloc[i];
       if(need<=0)return;
       var donors=[];
       activeDmg.forEach(function(y,j){
        if(y.what==='通常攻撃')return;
        var keep=Math.max(y._dmgFloor||0,Math.round(dmgDesired[j]*0.75));
        if(dmgAlloc[j]>keep)donors.push({j:j,cap:dmgAlloc[j]-keep});});
       var donorCap=donors.reduce(function(a,d){return a+d.cap;},0);
       var fund=Math.min(need,donorCap);
       if(fund<=0)return;
       var cuts=allocInt(fund,donors.map(function(d){return d.cap;}));
       donors.forEach(function(d,k){dmgAlloc[d.j]-=Math.min(cuts[k],d.cap);});
       dmgAlloc[i]+=fund;
      });
      /* per-line上限クランプと超過再配分（2巡） */
      for(var pass=0;pass<2;pass++){
       var excess=0;
       activeDmg.forEach(function(x,i){
        if(dmgAlloc[i]>caps[i]){excess+=dmgAlloc[i]-caps[i];dmgAlloc[i]=caps[i];}});
       if(excess<=0)break;
       var receivers=[];
       activeDmg.forEach(function(x,i){
        if(dmgAlloc[i]<caps[i])receivers.push({i:i,room:caps[i]-dmgAlloc[i],
         w:Math.max(1,dmgDesired[i])});});
       var room=receivers.reduce(function(a,r){return a+r.room;},0);
       var give=Math.min(excess,room);
       if(give>0){
        var adds=allocInt(give,receivers.map(function(r){return r.w;}));
        receivers.forEach(function(r,k){
         dmgAlloc[r.i]+=Math.min(adds[k],r.room);});
       }
       /* 再配分できない超過分は総量から落とし借入も戻す */
       var dropped=excess-give;
       if(dropped>0){
        dmgTotalAlloc-=dropped;
        applyTroops._borrow[borrowKey]=Math.max(0,
         (applyTroops._borrow[borrowKey]||0)-dropped);
       }
      }
      /* 高率・複数対象戦法（かかれ柴田154%全体等）の水準保証:
         per対象が同一武将の通常攻撃を大きく下回る逆転表示を防ぐ。
         不足分は他戦法行の余剰、次いで借入枠から充てる。 */
      activeDmg.forEach(function(x,i){
       if(x.what==='通常攻撃'||(x.dmgPct||0)<140||(x.tgFire||1)<2)return;
       var nIdx=activeDmg.findIndex(function(y){
        return y.what==='通常攻撃'&&y.name===x.name&&!y.rengeki;});
       if(nIdx<0)return;
       /* 通常行は後段の統合で増えるため、配分時点の通常量でなく
          モデル上限（normalCapFor）を基準にする */
       var actor1=memberOf(sd.mine,x);
       var cap1=normalCapFor(sd.label,x,actor1?actor1.remain:START_TROOPS);
       var need=Math.round(Math.max(dmgAlloc[nIdx],cap1*1.15)
        *(x.tgFire||1))-dmgAlloc[i];
       if(need<=0)return;
       activeDmg.forEach(function(y,j){
        if(need<=0||j===i||y.what==='通常攻撃')return;
        var keep=Math.max(y._dmgFloor||0,Math.round(dmgDesired[j]*0.75));
        var take=Math.min(need,Math.max(0,dmgAlloc[j]-keep));
        dmgAlloc[j]-=take;dmgAlloc[i]+=take;need-=take;
       });
       if(need>0){
        dmgAlloc[i]+=need;dmgTotalAlloc+=need;
        applyTroops._borrow[borrowKey]=(applyTroops._borrow[borrowKey]||0)+need;
       }
      });
     })();
     fireLines.forEach(function(x){x._dmgTotal=0;});
     activeDmg.forEach(function(x,i){x._dmgTotal=dmgAlloc[i];});
     /* 発動履歴（クールタイム遵守用） */
     applyTroops._lastFired=applyTroops._lastFired||{};
     fireLines.forEach(function(x){
      if(!x.inactive&&x.what!=='通常攻撃')
       applyTroops._lastFired[sd.label+'|'+x.name+'|'+x.what]=t;
     });
     var normalTargetByActor={};
     var rendouUsedTargets={};
     fireLines.forEach(function(x){
      if(x.what!=='通常攻撃')return;
      var foeMembers=(sd.label==='自軍'?data.enemy:data.own)||[];
      var mapName=normalTargetMap
       ?normalTargetMap[sd.label+'|'+x.name+'|'+t]:null;
      var mapIdx=mapName
       ?sd.foe.map(function(m){return m.name;}).indexOf(mapName):-1;
      var focus=focusFor(sd,x);
      if(focus&&focus.kind==='provoke'&&sd.foe[focus.idx]){
       x._dmgTargets=[focus.idx];x._provokeTarget=true; /* 挑発中は攻撃対象を挑発者へ固定 */
      }else if(mapIdx>=0){
       x._dmgTargets=[mapIdx];
      }else{
       x._dmgTargets=pickTargets(sd.foe,1,sd.label+'|'+x.name+'|'+x.what+'|'+t,
        x.tgPick,foeMembers.map(function(m){return m.stats||{};}),-1,focus,sd._takenQuota);
      }
      normalTargetByActor[x.name]=x._dmgTargets;
      x._supportMap=supportMapFor(sd);
     });
     fireLines.forEach(function(x){
      if(x.what==='通常攻撃')return;
      var foeMembers=(sd.label==='自軍'?data.enemy:data.own)||[];
      if(x.dmgParts&&x.dmgParts.length&&x.dmgTargetMode){
       /* 部品ごとの対象選定（正本ルール targetMode）。突撃でも通常攻撃
          対象へ固定しない（海道一・乱世の華は仕様どおり部品別対象）。 */
       var aliveIdx=sd.foe.map(function(m,i){return i;})
        .filter(function(i){return sd.foe[i].remain>0;});
       if(!aliveIdx.length)aliveIdx=[0];
       var baseIdx=(normalTargetByActor[x.name]||[aliveIdx[0]])[0];
       var parts3=x._mixedParts||x.dmgParts;
       x._partTargets=parts3.map(function(pt,pi){
        if(x.dmgTargetMode==='random'){
         var cand=aliveIdx.slice().sort(function(a,b){
          return hash01(sd.label+'|mixed|'+x.name+'|'+x.what+'|'+t+'|'+pi+'|'+b)
           -hash01(sd.label+'|mixed|'+x.name+'|'+x.what+'|'+t+'|'+pi+'|'+a);});
         return cand[0];
        }
        if(x.dmgTargetMode==='minStat'&&pt.stat){
         return aliveIdx.slice().sort(function(a,b){
          var sa=((foeMembers[a]||{}).stats||{})[pt.stat]||175;
          var sb=((foeMembers[b]||{}).stats||{})[pt.stat]||175;
          return sa-sb;})[0];
        }
        return baseIdx; /* same / ally は同対象 */
       });
       x._dmgTargets=x._partTargets.slice();
      }else if(/突撃/.test(tacType(x.cls))&&normalTargetByActor[x.name]){
       x._dmgTargets=normalTargetByActor[x.name].slice();
      }else if(x.extraLine==='rendou'){
       /* 連動攻撃は発生源ごとに対象1名、発生源間で対象を分ける */
       var candIdx=sd.foe.map(function(m,i){return i;})
        .filter(function(i){return !rendouUsedTargets[i];});
       if(!candIdx.length)candIdx=sd.foe.map(function(m,i){return i;});
       var scoredR=candIdx.map(function(i){
        return {i:i,score:hash01(sd.label+'|rendou|'+x.name+'|'+t+'|'+i)};})
        .sort(function(a,b){return b.score-a.score;});
       x._dmgTargets=[scoredR[0].i];
       rendouUsedTargets[scoredR[0].i]=true;
      }else{
       var debuffNames=[];
       (x.effects||[]).forEach(function(e){
        if(e.kind==='debuff'&&e.side===sd.foeLabel
         &&debuffNames.indexOf(e.name)<0)debuffNames.push(e.name);});
       var wantCount=Math.max(1,x.tgFire||1);
       if(isStaticTac(x.cls)){
        var dmgNames=(x.effects||[]).filter(function(e){
         return e.kind==='debuff'&&/(計略|兵刃)ダメージ\d+%/.test(e.text||'');})
         .map(function(e){return e.name;});
        if(dmgNames.length)wantCount=dmgNames.length;
        debuffNames=dmgNames.length?dmgNames:debuffNames;
       }
       if(debuffNames.length>=wantCount){
        x._dmgTargets=debuffNames.slice(0,wantCount).map(function(n){
         return sd.foe.map(function(m){return m.name;}).indexOf(n);})
         .filter(function(i){return i>=0;});
       }else if(debuffNames.length===1&&wantCount<=1){
        x._dmgTargets=[sd.foe.map(function(m){return m.name;})
         .indexOf(debuffNames[0])];
       }else{
        x._dmgTargets=pickTargets(sd.foe,wantCount,
         sd.label+'|'+x.name+'|'+x.what+'|'+t,
         x.tgPick,foeMembers.map(function(m){return m.stats||{};}),-1,
         focusFor(sd,x),sd._takenQuota);
       }
      }
      x._supportMap=supportMapFor(sd);
     });
     /* 回復配分もモデル水準（回復率）基準でスケールし、超過回復の
        計上（鬼美濃569等）と守禦の極大回復をなくす。 */
     var healedGross=sd.healed.reduce(function(a,v){return a+v;},0);
     var gunHealTotal=Math.min(healedGross,
      sd.gunHealed.reduce(function(a,v){return a+(v||0);},0));
     sd._gunHealTotal=gunHealTotal;
     var healedTotal=Math.max(0,healedGross-gunHealTotal);
     var healBorrowLeft=(applyTroops._borrowHeal||{})[sd.label]||0;
     var healRepayCap=Math.floor(healedTotal*0.5);
     var healRepay=healBorrowLeft>0?Math.min(healRepayCap,healBorrowLeft):0;
     var healedAdj=healedTotal-healRepay;
     /* 回復借入枠はターン総量比でも上限を付ける（2027-01-01監査
        rep_heal_total_diff是正）: 借入は当ターン回復総量の80%+400まで。
        ログ回復が代表過程の2.5倍級へ膨らむ経路を塞ぐ。 */
     var healBorrowCap=Math.min(
      Math.max(0,futureCapacity(sd.label,'heal')+600
       -Math.max(0,healBorrowLeft-healRepay)),
      Math.round(healedTotal*0.8)+400);
     var healBudget=healedAdj+healBorrowCap;
     var healLines=sd.lines.filter(function(x){
      return x.heal>0&&!x.dead&&!x.blockedBy&&!x.cooldownPhase&&!x.prepPhase;});
     if(healedTotal>0&&!healLines.length&&sd.mine.length){
      var synH={side:sd.label,name:sd.mine[0].name,what:'守禦（軍学）',cls:'',fire:0,heal:1,
       rate:100,tgFire:1,tgHeal:2,speed:0,effSpeed:0,effects:[],dmgTroops:0,
       healTroops:0,seq:seq++,healPct:160};
      sd.lines.push(synH);healLines=[synH];
     }
     function desiredHeal(x){
      var actor0=memberOf(sd.mine,x);
      var cap=normalCapFor(sd.label,x,actor0?actor0.remain:START_TROOPS);
      var pct=x.healPct>0?x.healPct:180;
      /* 能動回復の実測水準化（2026-12-27 J指摘）: 有備無患108%は
         基礎値約600水準で1名約650が実水準だが、代表過程の配分希釈で
         180まで薄まっていた。継続ティック同方式で「率×基礎値」を
         対象のみへ出し、増分は他回復行から差し引いて総量を保存する。 */
      var base=/能動/.test(tacType(x.cls))&&x.healPct>0
       ?620*pct/100*Math.max(1,x.tgHeal||1)
        *Math.pow(Math.min(1,(actor0?actor0.remain:START_TROOPS)/START_TROOPS),0.22)
       :cap*0.72*pct/100*Math.max(1,x.tgHeal||1);
      /* 鬼美濃型（被ダメージ時35%で自回復）: 回復量が被ダメージ量と
         完全一致する表示を避けるため1回分へ決定的なゆらぎを入れ、
         下の35%判定・1回上限と合わせて実仕様へ寄せる。分布は不変。 */
      if(x.what==='鬼美濃')
       base*=0.8+0.35*hash01(sd.label+'|鬼美濃量|'+x.name+'|'+t);
      return base;
     }
     var activeHeal=healLines.filter(function(x){
      if(x.inactive)return false;
      /* 鬼美濃はダメージを受けた際35%判定。毎ターン確定回復にしない */
      if(x.what==='鬼美濃'
       &&hash01(sd.label+'|鬼美濃判定|'+x.name+'|'+t)>=0.35)return false;
      return true;});
     var healFlipGuard=0;
      while(activeHeal.reduce(function(a,x){return a+desiredHeal(x);},0)*1.15
       <healedAdj&&healFlipGuard++<3){
      var hcand=healLines.filter(function(x){
       return x.inactive&&x.what!=='鬼美濃'&&!x.blockedBy&&!x.dead&&!(x.prep>0)&&activeHeal.indexOf(x)<0;})
       .sort(function(a,b){
        return hash01(sd.label+'|healFlip|'+b.name+'|'+b.what+'|'+t)
         -hash01(sd.label+'|healFlip|'+a.name+'|'+a.what+'|'+t);})[0];
      if(!hcand)break;
      hcand.inactive=false;hcand._flipped=true;synthBuffRows(hcand);
      /* 回復側で発動化した兵損付き戦法（草木皆兵等）にも兵損を配分する */
      if(isDamageLine(hcand)&&!hcand._sagamiOff&&!(hcand._dmgTotal>0))
       hcand._dmgTotal=Math.round(desiredDmg(hcand)*dmgScale);
      activeHeal.push(hcand);
     }
     if(healedTotal>0&&!activeHeal.length&&!healLines.length&&sd.mine.length){
      var synH2={side:sd.label,name:sd.mine[0].name,what:'守禦（軍学）',cls:'',fire:0,heal:1,
       rate:100,tgFire:1,tgHeal:2,speed:0,effSpeed:0,effects:[],dmgTroops:0,
       healTroops:0,seq:seq++,healPct:160};
      sd.lines.push(synH2);healLines.push(synH2);activeHeal=[synH2];
     }
     assignRengeki();
     /* 制約付き配分（回復）: 下限0.4でも返済可能枠を超える場合は
        回復専用の能動・突撃行から不発化して行水準を保つ。兵損付き・
        常時・制御付与行は不発化しない。 */
     var healDeactGuard=0;
     while(activeHeal.reduce(function(a,x){return a+desiredHeal(x);},0)*0.4
       >healBudget&&healDeactGuard++<4){
      var hdcand=activeHeal.filter(function(x){
       return !(x.fire>0)&&!isStaticTac(x.cls)&&!x.prepCompleted
        &&/能動|突撃/.test(tacType(x.cls))
        &&!(x.effects||[]).some(function(e){return e.kind==='debuff'
         &&/^(無策|封撃|麻痺|威圧|混乱)/.test(e.text||'');})
        &&!(x.effects||[]).some(function(e){return /浄化/.test(e.text||'');});})
       .sort(function(a,b){return desiredHeal(b)-desiredHeal(a);})[0];
      if(!hdcand)break;
      hdcand.inactive=true;hdcand._deactivated=true;
      hdcand.effects=(hdcand.effects||[]).filter(function(e){
       return e.kind!=='buff'&&e.kind!=='debuff';});
      activeHeal=activeHeal.filter(function(x){return x!==hdcand;});
     }
     var healDesired=activeHeal.map(desiredHeal);
     var healDesiredSum=healDesired.reduce(function(a,v){return a+v;},0);
     var healScale=healDesiredSum>0
      ?Math.max(0.4,Math.min(1.15,healedAdj/healDesiredSum)):0;
     if(healDesiredSum>0)healScale=Math.min(healScale,healBudget/healDesiredSum);
     var healAlloc=allocInt(Math.round(healDesiredSum*healScale),healDesired);
     healLines.forEach(function(x){x._healTotal=0;});
     activeHeal.forEach(function(x,i){
      x._healTotal=x.what==='鬼美濃'
       ?Math.min(healAlloc[i],Math.ceil(desiredHeal(x))):healAlloc[i];});
     /* 能動回復を実測水準（desiredの90%）へ引き上げる。増分は
        非能動行からの差し引き（各行80%まで）と返済可能枠の残りで賄い、
        賄えない分は引き上げ自体を比例縮小する（総量保存を優先し、
        下限の単純引き上げで総量乖離を増やさない）。 */
     (function(){
      var boosts=[];
      activeHeal.forEach(function(x){
       if(!/能動/.test(tacType(x.cls))||!(x.healPct>0))return;
       var target=Math.round(desiredHeal(x)*0.9);
       if(x._healTotal<target)boosts.push({x:x,amt:target-x._healTotal});
      });
      var excess=boosts.reduce(function(a,b){return a+b.amt;},0);
      if(excess<=0)return;
      var donors=activeHeal.filter(function(x){
       return !/能動/.test(tacType(x.cls));});
      var donorCap=donors.reduce(function(a,x){
       return a+Math.floor((x._healTotal||0)*0.8);},0);
      var headroom=Math.max(0,healBudget-activeHeal.reduce(function(a,x){
       return a+(x._healTotal||0);},0));
      var fund=Math.min(excess,donorCap+headroom);
      if(fund<=0)return;
      boosts.forEach(function(b){
       b.x._healTotal+=Math.floor(b.amt*fund/excess);});
      var cutLeft=Math.min(fund,donorCap);
      donors.forEach(function(x){
       if(cutLeft<=0)return;
       var cut=Math.min(cutLeft,Math.floor((x._healTotal||0)*0.8));
       x._healTotal-=cut;cutLeft-=cut;
      });
     })();
     applyTroops._borrowHeal[sd.label]=Math.max(0,healBorrowLeft-healRepay
      +(activeHeal.reduce(function(a,x){return a+(x._healTotal||0);},0)-healedAdj));
     sd._healLines=healLines;
     sd._healedTotal=healedGross;
    });
    /* 専用行の生成と兵力反映。継続ダメージは準備期間（行動前）、
       反撃は攻撃者の行動時、斉射・守禦は行動後（回復前）に置く。 */
    function extraLine(sideLabel,name,what,cls,speed,extra){
     var line={side:sideLabel,name:name,what:what,cls:cls||'',fire:0,heal:0,
      rate:100,tgFire:1,tgHeal:1,speed:speed,effects:[],dmgTroops:0,
      healTroops:0,seq:seq++,extraLine:extra,effSpeed:speed};
     return line;
    }
    sides.forEach(function(sd){
     var foeTurns=sd.label==='自軍'?enemyTurns[t]:ownTurns[t];
     function applyTaken(arr,what,cls,speed,extra,inFoeBlock,grantLabelFn){
      (arr||[]).forEach(function(v,i){
       var m=sd.foe[i];if(!m||!(v>0))return;
       /* 剣圧反撃の下限（2026-12-30 ゲートNG）: 代表過程の反撃量は
          義輝の通常攻撃表示水準（枯渇+15%・剣豪将軍+5%等の上乗せ込み）
          と連動していないため、125%表記に対して反撃だけが沈む。
          同ターンの義輝通常攻撃配分×125%×0.56を下限とし、超過分は
          総量整合trimで汎用行から差し引く（分布不変）。 */
       if(extra==='counter'){
        var nLine=sd.lines.filter(function(x){
         return x.name==='足利義輝'&&x.what==='通常攻撃'&&x._dmgTotal>0;})[0];
        if(nLine)v=Math.max(v,Math.round(nLine._dmgTotal/(nLine.rengeki?1.94:1)*1.25*0.56));
       }
       var delta=Math.min(v,m.remain);if(delta<1)return;
       m.remain-=delta;m.taken+=delta;
       var line=extraLine(inFoeBlock?sd.foeLabel:sd.label,
        inFoeBlock?m.name:(sd.mine[0]||m).name,
        typeof what==='function'?what(m,i):what,cls,speed,extra);
       line.dmgSide=sd.label;line.dmgTroops=delta;line._extraApplied=true;
       /* 剣圧反撃の攻撃者は対象武将でなく義輝（対象名を攻撃側名として出さない） */
       if(extra==='counter')line.actorName='足利義輝';
       line.slotIdx=inFoeBlock?i:0;
       if(extra==='dot')line.prepEffect=true;
       var effLoss={kind:'loss',side:sd.foeLabel,name:m.name,
        delta:delta,remain:m.remain};
       if(grantLabelFn){
        var gl=grantLabelFn(m,line.what);
        if(gl)effLoss.subLabel=gl;}
       line.effects.push(effLoss);
       (inFoeBlock?foeTurns:sd.lines).push(line);
       var credit=extra==='counter'
        ?sd.mine.filter(function(y){return y.name==='足利義輝';})[0]
        :sd.mine[0];
       if(credit)credit.kills+=delta;
      });
     }
     /* 継続ティックへ付与元戦法・付与ターンを残す（2026-12-27 J指摘:
        2ターン目の継続ダメージがどの付与から来たか追えなかった）。
        前々ターンまでの付与行を優先し、無ければ付与側の継続戦法から引く。
        分布側の継続分と代表ログの発動判定がずれる場合は残件（二重構造）。 */
     function dotGrantLabel(m,label){
      var state=String(label||'').replace(/による継続ダメージ$/,'');
      /* 状態行が付与元・付与ターンを保持している場合はそれを正本とする。
         ティック行だけ付与元が欠け、状態行と食い違う表示を防ぐ。 */
      var stateGrant=null;
      (foeTurns||[]).forEach(function(x){
       if(stateGrant||!x||!x.stateEffect||x.name!==m.name)return;
       var parts=x.stateParts&&x.stateParts.length?x.stateParts:[{text:x.stateEffect}];
       parts.forEach(function(pt){
        if(stateGrant)return;
        var txt=String(pt.text||'');
        if(txt.indexOf(state)<0)return;
        var gm=txt.match(/（付与: ([^・]+)・(\d+)ターン目）/);
        if(gm)stateGrant='付与: '+gm[1]+'・'+gm[2]+'ターン目';});});
      if(stateGrant)return '';
      var atkTurns=sd.label==='自軍'?ownTurns:enemyTurns;
      for(var gt=t-1;gt>=Math.max(0,t-3);gt--){
       var found=null;
       (atkTurns[gt]||[]).forEach(function(x){
        if(found||x.inactive||x.prepPhase)return;
        (x.effects||[]).forEach(function(e){
         if(!found&&e.kind==='debuff'&&e.name===m.name
          &&String(e.text||'').indexOf(state)===0)found=x.what;});});
       if(found)return '';
      }
      var atkMembers=sd.label==='自軍'?data.own:data.enemy;
      var tacName=null;
      (atkMembers||[]).forEach(function(mm){
       (mm.tacs||[]).forEach(function(tc){
        if(tacName)return;
        var src=DOT_SOURCE_STATE[tc.name];
        if(src&&src.split('・').indexOf(state)>=0){tacName=tc.name;return;}
        /* DOT_SOURCE_STATE未収録でも、効果文が状態名で始まる継続戦法は
           発生源として引く（dotSourceLabelと同基準）。 */
        if((tc.dot||0)>10&&(tc.effectSpec||tc.supportSpec||[]).some(function(sp){
         return String(sp.label||'').indexOf(state)===0;}))tacName=tc.name;});});
      return '';
     }
     applyTaken(sd.dotTaken,function(m,i){
      return dotSourceLabel(sd.label==='自軍'?data.own:data.enemy,m.name,foeTurns,i+t);
     },'',999,'dot',true,dotGrantLabel);
     applyTaken(sd.counterTaken,'剣圧（反撃）','指揮',500,'counter',true,
      function(){return '[足利義輝]の反撃';});
     sd._planGun=function(){
      var leader=sd.mine[0];if(!leader)return;
      var leaderSpeed=Math.max.apply(null,sd.lines
       .filter(function(x){return x.slotIdx===0;})
       .map(function(x){return x.effSpeed||x.speed||0;}).concat([0]));
      var gunLine=extraLine(sd.label,leader.name,'斉射（軍学）','兵種',leaderSpeed,'gun');
      gunLine.dmgSide=sd.label;gunLine.slotIdx=0;gunLine._phase=45;
      gunLine._gunPlan=sd.gunTaken||[];gunLine._sdRef=sd;
      sd.lines.push(gunLine);
      var guardLine=extraLine(sd.label,leader.name,'守禦（軍学）','兵種',leaderSpeed,'guard');
      guardLine.dmgSide=sd.label;guardLine.slotIdx=0;guardLine._phase=46;
      guardLine._guardPlan=sd.gunHealed||[];guardLine._sdRef=sd;
      sd.lines.push(guardLine);
     };
    });
    sides.forEach(function(sd){if(sd._planGun)sd._planGun();});
    var ordered=ownTurns[t].concat(enemyTurns[t]).slice()
     .sort(function(a,b){return ((b.effSpeed||b.speed||0)-(a.effSpeed||a.speed||0))
      ||linePhase(a)-linePhase(b)||a.seq-b.seq;});
    /* ダメージ相: 行の兵損を対象人数（通常攻撃は単体）へ配分。
       大将潰走の時点で戦闘終了。以降の行動行は表示しない。 */
    var routedMid=false;
    /* 配分順序で大将兵力が0になっても、代表過程が引分・非決着ターンなら
       潰走終了として後続判定行を消さない（二重構造の配分順序由来。
       2027-01-01: 14:28威風凜々・12:31越後二天のT8判定行欠落）。 */
    var routGate=(typeof rep.result==='number'&&rep.result!==0
     &&t===rep.turns.length-1);
    /* 鉄壁付与を登録（付与ターン＋次ターンまで有効=2ターン） */
    ownTurns[t].concat(enemyTurns[t]).forEach(function(x){
     (x.effects||[]).forEach(function(e){
      if(e.kind!=='buff')return;
      var tm=String(e.text||'').match(/鉄壁(\d+(?:\.\d+)?)%・(\d+)回分付与/);
      if(!tm)return;
      var key=e.side+'|'+e.name;
      teppekiCharges[key]=teppekiCharges[key]||[];
      teppekiCharges[key].push({tactic:e.tactic||x.what,prob:parseFloat(tm[1])/100,
       left:parseInt(tm[2],10),until:t+1});
     });
    });
    /* 1hit分の被弾適用（2026-12-30 案A 連撃鉄壁統一）: 連撃通常・
       連撃時突撃・混乱逸れも汎用経路と同じ鉄壁判定・回数消費・
       不発消失を通す。鉄壁0損失でも突撃判定は被弾適用前に確定済み
       のため命中扱いは現行維持。 */
    function applyHit(x,targetSideLabel,m,amount,seedSuffix){
     /* 代表過程が決着ターンでない間は大将兵力を0表示にしない
        （配分順序の潰走先行で後続ターン行動と矛盾するため。
        2027-01-01台帳ledger_source_target_order増加の是正）。 */
     var cap=(m===own[0]||m===enemy[0])&&!routGate
      ?Math.max(0,m.remain-1):m.remain;
     var tkey=targetSideLabel+'|'+m.name;
     var tlist=(teppekiCharges[tkey]||[])
      .filter(function(c){return c.left>0&&t<=c.until;});
     if(tlist.length&&hash01('teppeki|'+tkey+'|'+t+'|'+x.name+'|'+x.what
       +'|'+m.taken+(seedSuffix||''))>=tlist[0].prob){
      var fail={name:m.name,tactic:tlist[0].tactic,before:tlist[0].left};
      tlist.forEach(function(c){c.left=0;});
      var d1=Math.min(amount,cap);
      m.remain-=d1;m.taken+=d1;x.dmgTroops+=d1;
      return {delta:d1,teppekiFail:fail};
     }
     if(tlist.length){
      var ch=tlist[0],before=ch.left;ch.left--;
      return {delta:0,nullified:amount,
       teppeki:{tactic:ch.tactic,before:before,left:ch.left}};
     }
     var d2=Math.min(amount,cap);
     m.remain-=d2;m.taken+=d2;x.dmgTroops+=d2;
     return {delta:d2};
    }
    function applyDamageLine(x){
     /* 大将潰走後でも判定行（不発・制御不可）は消さない
        （2027-01-01監査judgment_row_missing是正: 最終ターンに
        通常攻撃行だけ残り能動・突撃判定行がafterEndで消えていた） */
     if(routedMid&&routGate&&!x._extraApplied){
      /* 不発の判定行は配分総量(_dmgTotal)が付いていても消さない。
         通常攻撃行が残るブロックで突撃・能動の判定行だけ欠ける
         judgment_row_missing/assault_judge_row_missingの是正
         （2027-01-01: 14:28威風凜々・12:31越後二天、いずれもT8連撃時）。 */
      if(x.inactive){x.effects=(x.effects||[]).filter(function(e){
       return e.kind!=='loss'&&e.kind!=='heal';});return;}
      x.afterEnd=true;return;}
     var sd0=x.side==='自軍'?sides[0]:sides[1];
     if(x._extraApplied){
      if((own[0]&&own[0].remain<=0)||(enemy[0]&&enemy[0].remain<=0))routedMid=true;
      return;}
     if(x._gunPlan||x._guardPlan){
      var gsd=x._sdRef;
      if(x._gunPlan)(x._gunPlan||[]).forEach(function(v,i){
       var gm=gsd.foe[i];if(!gm||!(v>0))return;
       var gd=Math.min(v,gm.remain);if(gd<1)return;
       gm.remain-=gd;gm.taken+=gd;x.dmgTroops+=gd;
       x.effects.push({kind:'loss',side:gsd.foeLabel,name:gm.name,delta:gd,remain:gm.remain});
      });
      if(x._guardPlan)(x._guardPlan||[]).forEach(function(v,i){
       var hm=gsd.mine[i];if(!hm||!(v>0)||hm.remain<=0)return;
       var hd=Math.min(v,350,START_TROOPS-hm.remain);if(hd<1)return;
       hm.remain+=hd;x.healTroops+=hd;
       x.effects.push({kind:'heal',side:gsd.label,name:hm.name,delta:hd,remain:hm.remain});
      });
      if(!x.effects.length)x.afterEnd=true;
      if(gsd.mine[0]){gsd.mine[0].kills+=x.dmgTroops;gsd.mine[0].rescue+=x.healTroops;}
      if((own[0]&&own[0].remain<=0)||(enemy[0]&&enemy[0].remain<=0))routedMid=true;
      return;
     }
     if(x.diverted&&x._divTotal>0){
      var dActor=memberOf(sd0.mine,x);
      if(dActor&&dActor.remain<=0&&!isMercenaryAt(x.side,x.name,t)){
       x.dead=true;x.inactive=true;x.diverted=false;x.effects=[];return;}
      /* 混乱で味方へ逸れた通常攻撃の兵損。計算側（_battle.js）で
         自軍被ダメ総量へ入っている分を、ここで味方損失として表示する。 */
      /* 連撃中は混乱逸れも2回に分割し、2回目へ連撃副ラベルを付ける */
      var dParts=x.rengeki
       ?[Math.round(x._divTotal/1.94),x._divTotal-Math.round(x._divTotal/1.94)]
       :[x._divTotal];
      dParts.forEach(function(dPart,dpIdx){
      var dLeft=dPart,dGuard=0;
      while(dLeft>0&&dGuard++<6){
       /* 混乱で逸れた通常攻撃も単体。対象死亡時は単体再抽選し、
          オーバーキルは他者へ再配分せず消滅させる（2026-12-25是正）。 */
       var dAlive=(x._divTargets||[]).filter(function(mi){return sd0.mine[mi]&&sd0.mine[mi].remain>0;}).slice(0,1);
       if(!dAlive.length){
        var dCand=sd0.mine.map(function(m,i){return i;})
         .filter(function(i){return sd0.mine[i].remain>0&&sd0.mine[i].name!==x.name;});
        if(!dCand.length)break;
        dAlive=[dCand[Math.floor(hash01(sd0.label+'|div-retarget|'+x.name+'|'+t)*dCand.length)]];
       }
       var dAlloc=allocInt(dLeft,dAlive.map(function(mi){return sd0.mine[mi].weight;}));
       var dProg=0;
       dAlive.forEach(function(mi,ai){
        var m=sd0.mine[mi];
        if(dAlloc[ai]<=0||m.remain<=0)return;
        var hit=applyHit(x,sd0.label,m,dAlloc[ai],'|div'+dpIdx);
        var delta=hit.delta;dProg+=delta;
        var dSub=dpIdx===1?'['+x.name+']の連撃'+(x.rengekiTactic?'（'+x.rengekiTactic+'）':''):null;
        if(hit.teppeki){
         x.effects.push({kind:'loss',side:sd0.label,name:m.name,delta:0,
          remain:m.remain,subLabel:dSub,_nullified:hit.nullified,
          teppeki:hit.teppeki});return;}
        if(delta<=0)return;
        var prev=x.effects.filter(function(e){return e.kind==='loss'&&e.name===m.name&&e.side===sd0.label&&(e.subLabel||null)===dSub&&!e.teppeki;})[0];
        if(prev){prev.delta+=delta;prev.remain=m.remain;
         if(hit.teppekiFail)prev.teppekiFail=hit.teppekiFail;}
        else x.effects.push({kind:'loss',side:sd0.label,name:m.name,delta:delta,remain:m.remain,subLabel:dSub,teppekiFail:hit.teppekiFail||null});
       });
       dLeft=0; /* 単体行のオーバーキルは消滅（再配分しない） */
       x._divTargets=dAlive;
      }
      });
      if((own[0]&&own[0].remain<=0)||(enemy[0]&&enemy[0].remain<=0))routedMid=true;
      return;
     }
     if(!x._dmgTotal)return;
     var sd=sd0;
     if(x.rengeki&&x.what==='通常攻撃'){
      var rActor=memberOf(sd.mine,x);
      if(rActor&&rActor.remain<=0&&!isMercenaryAt(x.side,x.name,t)){
       x.dead=true;x.inactive=true;return;}
      var firstIdx=(x._dmgTargets||[0])[0];
      var secondCands=sd.foe.map(function(m,i){return i;})
       .filter(function(i){return sd.foe[i].remain>0&&i!==firstIdx;});
      var secondIdx=x._provokeTarget||!secondCands.length?firstIdx
       :secondCands[Math.floor(hash01(sd.label+'|rengeki|'+x.name+'|'+t)*secondCands.length)];
      applyTroops._rengekiTargets=applyTroops._rengekiTargets||{};
      applyTroops._rengekiTargets[sd.label+'|'+x.name+'|'+t]
       ={first:firstIdx,second:secondIdx};
      var firstAmt=Math.round(x._dmgTotal/1.94);
      var firstDelta=null;
      [[firstIdx,firstAmt,null],[secondIdx,x._dmgTotal-firstAmt,'['+x.name+']の連撃'+(x.rengekiTactic?'（'+x.rengekiTactic+'）':'')]].forEach(function(pair,hitIdx){
       var rm=sd.foe[pair[0]];if(!rm||pair[1]<1||rm.remain<=0)return;
       /* 連撃（2回目）は1回目通常攻撃の実兵損を超えない（2026-12-27 J指摘） */
       var amt=hitIdx===1&&firstDelta!=null?Math.min(pair[1],firstDelta):pair[1];
       if(amt<1)return;
       var hit=applyHit(x,sd.foeLabel,rm,amt,'|h'+hitIdx);
       if(hitIdx===0)firstDelta=hit.delta;
       if(hit.teppeki){
        x.effects.push({kind:'loss',side:sd.foeLabel,name:rm.name,delta:0,
         remain:rm.remain,subLabel:pair[2],_nullified:hit.nullified,
         teppeki:hit.teppeki});return;}
       if(hit.delta<1)return;
       if(hitIdx===1&&firstDelta!=null&&hit.delta>firstDelta){
        rm.remain+=hit.delta-firstDelta;hit.delta=firstDelta;}
       x.effects.push({kind:'loss',side:sd.foeLabel,name:rm.name,delta:hit.delta,
        remain:rm.remain,subLabel:pair[2],teppekiFail:hit.teppekiFail||null});
      });
      if(rActor)rActor.kills+=x.dmgTroops;
      if((own[0]&&own[0].remain<=0)||(enemy[0]&&enemy[0].remain<=0))routedMid=true;
      return;
     }
     var actor=memberOf(sd.mine,x);
     if(actor&&actor.remain<=0&&!isMercenaryAt(x.side,x.name,t)){
      x.dead=true;x.inactive=true;return;}
     if(x._rengekiAssault&&/突撃/.test(tacType(x.cls))
       &&!(x.dmgParts&&x.dmgParts.length)){
      /* 連撃時突撃再判定: 1回目は通常攻撃対象、2回目は連撃の再抽選対象へ。
         割り込み（反撃・予備）は突撃より前に置く（phase34<35）。 */
      var rt=(applyTroops._rengekiTargets||{})[sd.label+'|'+x.name+'|'+t]||{};
      var firstT=rt.first!=null?rt.first:(x._dmgTargets||[0])[0];
      var secondT=rt.second!=null?rt.second:firstT;
      var hits=x._rengekiSecondOnly
       ?[[secondT,x._dmgTotal,'連撃時突撃再判定']]
       :[[firstT,Math.round(x._dmgTotal/2),'突撃（通常攻撃時）'],
         [secondT,x._dmgTotal-Math.round(x._dmgTotal/2),'連撃時突撃再判定']];
      hits.forEach(function(pair,hitIdx){
       var rm2=sd.foe[pair[0]];
       if(!rm2||pair[1]<1)return;
       if(rm2.remain<=0){
        var aliveR=sd.foe.map(function(m,i){return i;})
         .filter(function(i){return sd.foe[i].remain>0;});
        if(!aliveR.length)return; rm2=sd.foe[aliveR[0]];}
       var hit=applyHit(x,sd.foeLabel,rm2,pair[1],'|ra'+hitIdx);
       if(hit.teppeki){
        x.effects.push({kind:'loss',side:sd.foeLabel,name:rm2.name,delta:0,
         remain:rm2.remain,subLabel:pair[2],_nullified:hit.nullified,
         teppeki:hit.teppeki});return;}
       if(hit.delta<1)return;
       x.effects.push({kind:'loss',side:sd.foeLabel,name:rm2.name,delta:hit.delta,
        remain:rm2.remain,subLabel:pair[2],teppekiFail:hit.teppekiFail||null,
        branchLabel:x._sagamiBranch?'「相模の獅子」による計略ダメージ':null});
      });
      if(actor)actor.kills+=x.dmgTroops;
      if((own[0]&&own[0].remain<=0)||(enemy[0]&&enemy[0].remain<=0))routedMid=true;
      return;
     }
     if(x.dmgParts&&x.dmgParts.length&&x.dmgTargetMode){
      /* 兵刃＋計略同時戦法7種のみ部品ごとに1行ずつ兵損を出す。
         その他の複数部品（表裏比興等）は部品リストで配分重みだけ合算し、
         行は1行にまとめる（同一対象への多重被弾表示を避ける）。鉄壁・回避も
         部品ごとに判定し、無効化分は他部品へ移さない（種別分離）。
         岐阜侍従は武勇>対象統率かつ知略>対象知略で率170%へ置換する。 */
      var mParts=x._mixedParts||x.dmgParts;
      var mWeights=(x._mixedWeights&&x._mixedWeights.length===mParts.length)
       ?x._mixedWeights.slice():mParts.map(function(pt){return pt.pct;});
      var atkList3=(sd.label==='自軍'?data.own:data.enemy)||[];
      var foeList3=(sd.label==='自軍'?data.enemy:data.own)||[];
      var atk3=atkList3[x.slotIdx]||{};
      mParts.forEach(function(pt,pi){
       var ti=(x._partTargets||[])[pi];
       if(ti==null||!sd.foe[ti]||sd.foe[ti].remain<=0){
        var alive3=sd.foe.map(function(m,i){return i;})
         .filter(function(i){return sd.foe[i].remain>0;});
        if(!alive3.length)return; ti=alive3[0];
       }
       var pctShow=pt.pct;
       if(x.dmgCondPct){
        var foeSt=((foeList3[ti]||{}).stats||{});
        if(((atk3.stats||{})['武勇']||0)>(foeSt['統率']||175)
         &&((atk3.stats||{})['知略']||0)>(foeSt['知略']||175)){
         pctShow=x.dmgCondPct;
         mWeights[pi]*=x.dmgCondPct/pt.pct;
        }
       }
       pt._pctShow=pctShow;
      });
      var mAlloc=allocInt(x._dmgTotal,mWeights);
      mParts.forEach(function(pt,pi){
       var ti=(x._partTargets||[])[pi];
       if(ti==null||!sd.foe[ti])return;
       var m=sd.foe[ti];
       /* 表記ルール: 対象選定は選定基準＋対象名を明示する
          （曖昧表記は使わない） */
       var maxBuyouName=x.name;
       if(pt.actor==='allyMaxBuyou'){
        var bestBuyou=-1;
        atkList3.forEach(function(q){
         var bv=((q.stats||{})['武勇'])||0;
         if(bv>bestBuyou){bestBuyou=bv;maxBuyouName=q.name||x.name;}});
       }
       var sub=pt.kind+'ダメージ'+(pt._pctShow||pt.pct)+'%'
        +(pt.actor==='allyMaxBuyou'
          ?'（友軍攻撃・武勇最高値'+(maxBuyouName?' '+maxBuyouName:'')+'）':'');
       var tkey2=sd.foeLabel+'|'+m.name;
       var tlist2=(teppekiCharges[tkey2]||[])
        .filter(function(c){return c.left>0&&t<=c.until;});
       if(tlist2.length&&hash01('teppeki|'+tkey2+'|'+t+'|'+x.name+'|'+x.what+'|'+pi+'|'+m.taken)>=tlist2[0].prob){
        x._teppekiFail={name:m.name,tactic:tlist2[0].tactic,before:tlist2[0].left};
        tlist2.forEach(function(c){c.left=0;});
       }else if(tlist2.length){
        var ch2=tlist2[0],before2=ch2.left;ch2.left--;
        x.effects.push({kind:'loss',side:sd.foeLabel,name:m.name,delta:0,
         remain:m.remain,subLabel:sub,_nullified:mAlloc[pi],
         teppeki:{tactic:ch2.tactic,before:before2,left:ch2.left}});
        return;
       }
       var delta=Math.min(mAlloc[pi],m.remain);
       if(delta<1&&mAlloc[pi]>=1&&m.remain>0)delta=1;
       if(delta<1)return;
       m.remain-=delta;m.taken+=delta;x.dmgTroops+=delta;
       if(sd._takenQuota)sd._takenQuota[ti]=Math.max(0,sd._takenQuota[ti]-delta);
       x.effects.push({kind:'loss',side:sd.foeLabel,name:m.name,delta:delta,
        remain:m.remain,subLabel:sub,
        branchLabel:x._sagamiBranch?'「相模の獅子」による計略ダメージ':null,
        teppekiFail:(x._teppekiFail&&x._teppekiFail.name===m.name)?x._teppekiFail:null});
      });
      /* 海道一の属性変動: 射撃ごとに統率-6%分を武勇・知略へ（最大8回）。
         累積回数は発動ターン数で近似し、表示行として残す。 */
      if(x.dmgAttrShift){
       applyTroops._kaido=applyTroops._kaido||{};
       var kk2=sd.label+'|'+x.slotIdx+'|'+x.name;
       var prevK=applyTroops._kaido[kk2]||0;
       applyTroops._kaido[kk2]=prevK+1;
       var stacks=Math.min(x.dmgAttrShift.max,applyTroops._kaido[kk2]*x.dmgParts.length);
       if(prevK*x.dmgParts.length<x.dmgAttrShift.max)
        x.effects.push({kind:'buff',side:sd.label,name:x.name,
         text:'統率'+(x.dmgAttrShift.pct*stacks)+'%低下・武勇/知略同量上昇（累計'+stacks+'回/最大'+x.dmgAttrShift.max+'回'+(stacks>=x.dmgAttrShift.max?'・最大到達':'')+'）',
         tactic:x.what,grantSide:sd.label,grantTurn:t});
      }
      if(actor)actor.kills+=x.dmgTroops;
      if((own[0]&&own[0].remain<=0)||(enemy[0]&&enemy[0].remain<=0))routedMid=true;
      return;
     }
     /* 電光雷轟ダブル雷鳴の配分表示（2027-01-01）: 麻痺中2名以上
        ターンは総量を2セットへ等分し、各セットを敵生存者へ配分する。
        合計は不変。鉄壁判定はセットごと、同一対象への2セット被弾を
        prev統合で1行へ潰さない（raimeiSetで区別）。 */
     if(x.what==='電光雷轟'&&x._raimeiSets>=2){
      var setAlloc=allocInt(x._dmgTotal,[1,1]);
      setAlloc.forEach(function(setTotal,setIdx){
       var aliveSet=sd.foe.map(function(m,i){return i;})
        .filter(function(i){return sd.foe[i].remain>0;});
       if(!aliveSet.length||setTotal<1)return;
       var allocSet=allocInt(setTotal,aliveSet.map(function(mi){
        return sd.foe[mi].weight;}));
       aliveSet.forEach(function(mi,ai){
        var m=sd.foe[mi],delta=Math.min(allocSet[ai],m.remain);
        if(delta<1)return;
        var tkey=sd.foeLabel+'|'+m.name,tlist=(teppekiCharges[tkey]||[])
         .filter(function(c){return c.left>0&&t<=c.until;});
        if(tlist.length&&hash01('teppeki|'+tkey+'|'+t+'|'+x.name+'|'+x.what
          +'|raimei'+setIdx+'|'+m.taken)>=tlist[0].prob){
         x._teppekiFail={name:m.name,tactic:tlist[0].tactic,before:tlist[0].left};
         tlist.forEach(function(c){c.left=0;});
        }else if(tlist.length){
         var ch=tlist[0],before=ch.left;ch.left--;
         x.effects.push({kind:'loss',side:sd.foeLabel,name:m.name,delta:0,
          remain:m.remain,subLabel:null,_nullified:delta,raimeiSet:setIdx,
          teppeki:{tactic:ch.tactic,before:before,left:ch.left}});
         return;
        }
        m.remain-=delta;m.taken+=delta;x.dmgTroops+=delta;
        if(sd._takenQuota)sd._takenQuota[mi]=Math.max(0,sd._takenQuota[mi]-delta);
        x.effects.push({kind:'loss',side:sd.foeLabel,name:m.name,delta:delta,
         remain:m.remain,subLabel:null,raimeiSet:setIdx,
         teppekiFail:(x._teppekiFail&&x._teppekiFail.name===m.name)
          ?x._teppekiFail:null});
       });
      });
      if(actor)actor.kills+=x.dmgTroops;
      if((own[0]&&own[0].remain<=0)||(enemy[0]&&enemy[0].remain<=0))routedMid=true;
      return;
     }
     var targets=(x._dmgTargets||[0]).slice();
     var left=x._dmgTotal,guard=0;
     /* 単体行（通常攻撃含む）は対象1名のみ。対象が既に潰走していたら
        単体再抽選し、オーバーキル分は他者へ再配分せず消滅させる。
        従来は対象死亡時に生存者全員へ配分され通常攻撃が複数対象化した
        （2026-12-25 J指摘是正）。 */
     var singleTarget=x.what==='通常攻撃'||(x.tgFire||1)<=1;
     /* 1回の発動で同一武将へ複数回被弾判定を付けない（草木皆兵は
        敵2名なのに鉄壁無効化分の再配分で3名・北条3回被弾になった
        2026-12-25 J指摘）。矢石飛交などランダム回数の戦法だけ例外。
        無効化・オーバーキル分は総量整合の残差で回収する。 */
     var multiHitOk=(x.what==='矢石飛交');
     x._hitNames=x._hitNames||{};
     while(left>0&&guard++<6){
      var alive=targets.filter(function(mi){return sd.foe[mi]&&sd.foe[mi].remain>0
       &&(multiHitOk||!x._hitNames[sd.foe[mi].name]);});
      var wantCount=x.what==='通常攻撃'?1:Math.max(1,x.tgFire||1,(x._dmgTargets||[]).length);
      alive=alive.slice(0,wantCount);
      var hitCount=Object.keys(x._hitNames).length;
      if(alive.length+hitCount<wantCount){
       var candIdx=sd.foe.map(function(m,i){return i;})
        .filter(function(i){return sd.foe[i].remain>0&&alive.indexOf(i)<0
         &&(multiHitOk||!x._hitNames[sd.foe[i].name]);});
       if(!candIdx.length&&!alive.length)break;
       while(alive.length+hitCount<wantCount&&candIdx.length){
        var pickI=Math.floor(hash01(sd.label+'|retarget|'+x.name+'|'+x.what+'|'+t+'|'+alive.length)*candIdx.length);
        alive.push(candIdx.splice(pickI,1)[0]);
       }
      }
      if(!alive.length)break;
      /* 援護/肩代わり: 被弾配分の一部を援護者へ移転する（総量不変） */
      var wmap={};
      alive.forEach(function(mi){
       var qf=Math.pow((((sd._takenQuota||[])[mi]||0)+30)/220,1);
       /* 全体・複数対象は統率差を反映しつつ極端な偏りを避ける。
          対象間比上限（案A）: weight指数を緩め、後段で中央値比へクランプ */
       if(alive.length>1&&alive.length<=Math.max(1,x.tgFire||1)){
        qf=Math.max(0.35,0.6+0.4*Math.min(1.4,Math.sqrt(qf)));
        wmap[mi]=Math.pow(sd.foe[mi].weight,0.75)*qf;
       }else wmap[mi]=Math.pow(sd.foe[mi].weight,1.5)*qf;});
      if(alive.length>1&&alive.length<=Math.max(1,x.tgFire||1)){
       var ws=alive.map(function(mi){return wmap[mi];}).sort(function(a,b){return a-b;});
       var med=ws[Math.floor(ws.length/2)]||1;
       alive.forEach(function(mi){
        wmap[mi]=Math.max(med*0.5,Math.min(med*2,wmap[mi]));});
      }
      if(x._supportMap&&x.what!=='通常攻撃')Object.keys(x._supportMap).forEach(function(pk){
       var pi=parseInt(pk,10),sup=x._supportMap[pk];
       if(wmap[pi]==null||!sd.foe[sup.supporterIdx]
        ||sd.foe[sup.supporterIdx].remain<=0)return;
       var tr=wmap[pi]*sup.share;
       wmap[pi]-=tr;
       if(wmap[sup.supporterIdx]==null){wmap[sup.supporterIdx]=0;alive.push(sup.supporterIdx);}
       wmap[sup.supporterIdx]+=tr;
      });
      var alloc=allocInt(left,alive.map(function(mi){return wmap[mi];}));
      /* 複数対象のper対象下限（案A）: 総量/(対象数×1.8)を水位調整で保証 */
      if(alive.length>1&&alive.length<=Math.max(1,x.tgFire||1)&&left>0){
       var floorCount=Math.min(alive.length,Math.max(1,x.tgFire||1));
       var perFloor=Math.floor(left/(floorCount*1.8));
       for(var wf=0;wf<6;wf++){
        var lowI=-1,highI=-1;
        alloc.forEach(function(v,ai){
         if(ai<floorCount&&v<perFloor&&(lowI<0||v<alloc[lowI]))lowI=ai;
         if(highI<0||v>alloc[highI])highI=ai;});
        if(lowI<0||highI<0||alloc[highI]<=perFloor)break;
        var move=Math.min(perFloor-alloc[lowI],alloc[highI]-perFloor);
        if(move<=0)break;
        alloc[lowI]+=move;alloc[highI]-=move;
       }
      }
      /* 複数対象は効果対象全員へ損失行を出す（風林火山の効果3名・損失2名是正） */
      if(alive.length>1&&left>=alive.length)alloc.forEach(function(v,ai){
       if(v>0)return;
       var donor=alloc.indexOf(Math.max.apply(null,alloc));
       if(alloc[donor]>1){alloc[donor]--;alloc[ai]=1;}
      });
      var progressed=0;
      alive.forEach(function(mi,ai){
       var m=sd.foe[mi],delta=Math.min(alloc[ai],m.remain);
       if(delta<=0)return;
       if(sd._takenQuota)sd._takenQuota[mi]=Math.max(0,sd._takenQuota[mi]-delta);
       x._hitNames[m.name]=true;
       /* 鉄壁消費（実ログ: 「相模の獅子」による「鉄壁（残り）」効果を発動／兵力0損失）。
          85%判定で無効化し回数を1消費。無効化分は代表過程総量を保つため
          同ターンの他被弾へ再配分される（leftへ戻す）。不発時は素通り。 */
       var tkey=sd.foeLabel+'|'+m.name,tlist=(teppekiCharges[tkey]||[])
        .filter(function(c){return c.left>0&&t<=c.until;});
       if(tlist.length&&hash01('teppeki|'+tkey+'|'+t+'|'+x.name+'|'+x.what+'|'+m.taken)>=tlist[0].prob){
        /* 実ログ: 鉄壁(1)効果が確率により不発→鉄壁効果が消失→通常損失。
           不発で残り回数も消失する（2026-12-25動画で確定） */
        x._teppekiFail={name:m.name,tactic:tlist[0].tactic,before:tlist[0].left};
        tlist.forEach(function(c){c.left=0;});
       }else if(tlist.length){
        var ch=tlist[0],before=ch.left;ch.left--;
        x.effects.push({kind:'loss',side:sd.foeLabel,name:m.name,delta:0,remain:m.remain,
         subLabel:null,_nullified:delta,
         teppeki:{tactic:ch.tactic,before:before,left:ch.left}});
        x._teppekiExclude=m.name; /* 無効化分は同行の他対象へ再配分し総量保持 */
        return;
       }
       m.remain-=delta;m.taken+=delta;x.dmgTroops+=delta;progressed+=delta;
       var prev=x.effects.filter(function(e){return e.kind==='loss'&&e.name===m.name&&e.side===sd.foeLabel&&!e.teppeki;})[0];
       if(prev){prev.delta+=delta;prev.remain=m.remain;
        if(x._sagamiBranch)prev.branchLabel='「相模の獅子」による計略ダメージ';}
       else x.effects.push({kind:'loss',side:sd.foeLabel,name:m.name,delta:delta,remain:m.remain,
        branchLabel:x._sagamiBranch?'「相模の獅子」による計略ダメージ':null,
        subLabel:null,
        teppekiFail:(x._teppekiFail&&x._teppekiFail.name===m.name)?x._teppekiFail:null});
      });
      if(singleTarget){left=0;break;} /* オーバーキル消滅 */
      left-=progressed;
      if(!progressed)break;
      targets=alive;
     }
     if(actor)actor.kills+=x.dmgTroops;
     if((own[0]&&own[0].remain<=0)||(enemy[0]&&enemy[0].remain<=0))routedMid=true;
    }
    /* 回復相: 欠員の大きい対象から人数分へ配分。兵力最大なら回復0表示。
       潰走後は回復も行わず、兵力0の武将は回復対象にしない（復活させない）。 */
    function applyHealLine(x){
     var sd=x.side==='自軍'?sides[0]:sides[1];
     if(routedMid&&routGate){
      if(sd._healLines.indexOf(x)>=0&&x._healTotal>0)x.afterEnd=true;
      return;}
     if(sd._healLines.indexOf(x)<0)return;
     var actor=memberOf(sd.mine,x);
     if(actor&&actor.remain<=0){if(!x.dmgTroops){x.dead=true;x.inactive=true;}return;}
     if(x._healTotal>0){
      var left=x._healTotal,guard=0,healCandIdx=null;
      while(left>0&&guard++<6){
       var missing=sd.mine.map(function(m){return m.remain>0?Math.max(0,START_TROOPS-m.remain):0;});
       var cand=missing.map(function(v,i){return {i:i,v:v};})
        .filter(function(o){return o.v>0;})
        /* 回復対象制限（自身のみ・友軍単体＝自身除外） */
        .filter(function(o){
         if(x.tgHealSelf)return typeof x.slotIdx==='number'?o.i===x.slotIdx:sd.mine[o.i].name===x.name;
         if(x.tgHealExcludeSelf)return typeof x.slotIdx==='number'?o.i!==x.slotIdx:sd.mine[o.i].name!==x.name;
         return true;})
        .sort(function(a,b){
         /* 有備無患は自軍2名ランダム対象。欠員・quotaの決定的順序で
            毎回同じ対象へ寄せない（編成・ターンで決まるハッシュ） */
         if(x.what==='有備無患')
          return hash01(sd.label+'|有備無患|'+x.name+'|'+t+'|'+b.i)
           -hash01(sd.label+'|有備無患|'+x.name+'|'+t+'|'+a.i);
         return (((sd._healQuota||[])[b.i]||0)+b.v)
          -(((sd._healQuota||[])[a.i]||0)+a.v);})
        .slice(0,Math.max(1,x.tgHeal||1));
       if(healCandIdx)cand=cand.filter(function(o){return healCandIdx.indexOf(o.i)>=0;});
       else healCandIdx=cand.map(function(o){return o.i;});
       if(!cand.length)break;
       var alloc=allocInt(left,cand.map(function(o){
        return x.what==='有備無患'?1
         :((sd._healQuota||[])[o.i]||0)+o.v*0.1;}));
       var progressed=0;
       cand.forEach(function(o,ai){
        var m=sd.mine[o.i],delta=Math.min(alloc[ai],o.v);
        if(sd._healQuota&&delta>0)
         sd._healQuota[o.i]=Math.max(0,sd._healQuota[o.i]-delta);
        if(delta<=0)return;
        m.remain+=delta;x.healTroops+=delta;progressed+=delta;
        var prev=x.effects.filter(function(e){return e.kind==='heal'&&e.name===m.name&&e.side===sd.label;})[0];
        if(prev){prev.delta+=delta;prev.remain=m.remain;}
        else x.effects.push({kind:'heal',side:sd.label,name:m.name,delta:delta,remain:m.remain});
       });
       left-=progressed;
       if(!progressed)break;
      }
      /* 超過分は回復量に数えず表示もしない（2026-12-26 J指摘） */
     }
     /* 回復対象数は説明文どおり表示する（天下静謐は自軍複数2名）。
        欠員が1名だけでも、もう1名は満タン回復0行として出す。 */
     if(x._healTotal>0&&(x.tgHeal||1)>1){
      var healedNames=x.effects.filter(function(e){return e.kind==='heal';})
       .map(function(e){return e.name;});
      sd.mine.forEach(function(m){
       if(healedNames.length>=(x.tgHeal||1))return;
       if(m.remain<=0||healedNames.indexOf(m.name)>=0)return;
       if(x.tgHealSelf&&m.name!==x.name)return;
       if(x.tgHealExcludeSelf&&m.name===x.name)return;
       x.effects.push({kind:'healFull',side:sd.label,name:m.name,delta:0,
        remain:m.remain});
       healedNames.push(m.name);});
     }
     if(actor)actor.rescue+=x.healTroops;
     if(x.healTroops<=0&&!x.inactive
      &&sd.mine.every(function(m){return m.remain>=START_TROOPS;}))
      x.effects.push({kind:'healFull',side:sd.label,name:x.name,delta:0,remain:actor?actor.remain:START_TROOPS});
    }
    ordered.forEach(function(x){applyDamageLine(x);applyHealLine(x);});
    /* 総量整合（2026-12-25総当たり検査是正）: 単体オーバーキル消滅・
       潰走者行スキップで表示兵損/回復が代表過程総量を下回った分は、
       継続・常時効果として明示行へ寄せ、総量を一致させる。 */
    sides.forEach(function(sd){
     var allLines=ownTurns[t].concat(enemyTurns[t]);
     function appliedSum(kind,sideLabel){
      return allLines.reduce(function(a,x){
       /* afterEnd行でも兵損効果が付いている分は適用済みとして数える
          （大将潰走ターンで残差が二重計上された是正） */
       return a+(x.effects||[]).reduce(function(b,e){
        return b+((e.kind===kind&&e.side===sideLabel)?(e.delta||0):0);},0);},0);}
     /* 超過分の総量整合（2026-12-30 ゲートNG是正）: 従来は最大の兵損行
        1行から超過全量を差し引いていたため、通常攻撃740が11まで沈む
        ような単一行の崩壊が起きた。超過分は汎用配分行へ比例分散し、
        1行あたりの削減は通常攻撃15%・戦法50%までとする（下限スケール借入による
        意図的な超過は残し、極端な乖離だけを抑える）。回復も同方式。 */
     function trimExcess(kind,sideLabel,repTotal,stateArr,creditSide){
      var excess=appliedSum(kind,sideLabel)-repTotal;
      if(excess<=0)return;
      var rows=[];
      allLines.forEach(function(x){
       if(x.afterEnd||x._extraApplied||x.side!==creditSide)return;
       (x.effects||[]).forEach(function(e){
        if(e.kind!==kind||e.side!==sideLabel||!(e.delta>1)||e.teppeki)return;
        /* 通常攻撃行は実水準を守るため削減上限15%、戦法行は50%。
           下限保証分（案A）は削減対象にしない */
        var floorPart=kind==='loss'
         ?(x.what==='通常攻撃'?(x._normalFloor||0)
           :((x._dmgFloor||0)/Math.max(1,x.tgFire||1))):0;
        if(!isFinite(floorPart))floorPart=0;
        rows.push({x:x,e:e,cap:Math.min(
         Math.floor(e.delta*(x.what==='通常攻撃'?0.15:0.5)),
         Math.max(0,Math.floor(e.delta-floorPart)))});});});
      var capSum=rows.reduce(function(a,r){return a+r.cap;},0);
      if(capSum<=0)return;
      var trimTotal=Math.min(excess,capSum);
      var alloc=allocInt(trimTotal,rows.map(function(r){return r.e.delta;}));
      rows.forEach(function(r,i){
       var cut=Math.min(alloc[i],r.cap);
       if(cut<=0)return;
       r.e.delta-=cut;r.e.remain+=cut*(kind==='loss'?1:-1);
       if(kind==='loss')r.x.dmgTroops-=cut;else r.x.healTroops-=cut;
       var mm=stateArr.filter(function(m){return m.name===r.e.name;})[0];
       if(mm){mm.remain+=cut*(kind==='loss'?1:-1);
        if(kind==='loss')mm.taken-=cut;}
       var ac=memberOf(sd.mine,r.x);
       if(ac){if(kind==='loss')ac.kills-=cut;else ac.rescue-=cut;}
      });
     }
     /* 鉄壁無効化で軍のターン与ダメが0になる場合（2026-12-30 ゲートNG）:
        代表過程では同ターンに800超の被ダメがあるため、ログ側の鉄壁判定
        サンプリングが代表過程と食い違っている。最大の無効化行を鉄壁
        不発（15%側）として通し、総量と発生源の整合を取る。 */
     (function(){
      var repTaken=sd.taken.reduce(function(a,v){return a+v;},0);
      if(repTaken<=800||appliedSum('loss',sd.foeLabel)>0)return;
      var cand=null;
      allLines.forEach(function(x){
       if(x.side!==sd.label||x.afterEnd)return;
       (x.effects||[]).forEach(function(e){
        if(e.kind==='loss'&&e.side===sd.foeLabel&&e.teppeki&&e._nullified>0
         &&(!cand||e._nullified>cand.e._nullified))cand={x:x,e:e};});});
      if(!cand)return;
      var mm=sd.foe.filter(function(m){return m.name===cand.e.name;})[0];
      if(!mm||mm.remain<=0)return;
      var delta=Math.min(cand.e._nullified,repTaken,mm.remain);
      if(delta<1)return;
      cand.e.teppekiFail={name:cand.e.name,
       tactic:cand.e.teppeki.tactic,before:cand.e.teppeki.before};
      delete cand.e.teppeki;
      cand.e.delta=delta;mm.remain-=delta;mm.taken+=delta;
      cand.e.remain=mm.remain;cand.x.dmgTroops+=delta;
      var ac=memberOf(sd.mine,cand.x);if(ac)ac.kills+=delta;
      (teppekiCharges[sd.foeLabel+'|'+cand.e.name]||[])
       .forEach(function(c){c.left=0;});
     })();
     trimExcess('loss',sd.foeLabel,
      sd.taken.reduce(function(a,v){return a+v;},0),sd.foe,sd.label);
     trimExcess('heal',sd.label,
      sd.healed.reduce(function(a,v){return a+v;},0),sd.mine,sd.label);
     /* 連撃2回目が1回目を超える逆転是正: trim・対象残兵上限で生じた
        差分を2回目から1回目へ移し、総量は変えない。 */
     allLines.forEach(function(x){
      if(x.side!==sd.label||!x.rengeki||x.what!=='通常攻撃')return;
      var losses=(x.effects||[]).filter(function(e){
       return e.kind==='loss'&&e.delta>0;});
      if(losses.length<2)return;
      var first=losses.filter(function(e){return !e.subLabel;})[0]||losses[0];
      var second=losses.filter(function(e){
       return e.subLabel&&/連撃/.test(e.subLabel);})[0]||
       losses.filter(function(e){return e!==first;})[0];
      if(!first||!second||second.delta<=first.delta)return;
      var move=Math.ceil((second.delta-first.delta)/2);
      var m1=sd.foe.concat(sd.mine).filter(function(m){return m.name===first.name;})[0];
      var m2=sd.foe.concat(sd.mine).filter(function(m){return m.name===second.name;})[0];
      if(!m1||!m2)return;
      move=Math.min(move,m1.remain);
      if(move>0){
       first.delta+=move;first.remain-=move;m1.remain-=move;m1.taken+=move;
       second.delta-=move;second.remain+=move;m2.remain+=move;m2.taken-=move;
      }
      /* 1回目対象の残兵不足で移し切れない場合は2回目を1回目水準へ
         切り下げ、逆転表示を残さない（超過分は総量から消滅）。 */
      if(second.delta>first.delta){
       var cut=second.delta-first.delta;
       second.delta-=cut;second.remain+=cut;m2.remain+=cut;m2.taken-=cut;
       x.dmgTroops-=cut;
       var ac2=memberOf(sd.mine,x);if(ac2)ac2.kills-=cut;
      }
     });
     /* 残差ホスト行は廃止（2026-12-26 J指摘）: ログ総量が代表過程総量を
        下回る場合はそのまま表示し、発生源不明の損失・回復を作らない。 */
    });
    /* カウンター・三河魂の条件判定（2026-12-26 J指摘）。
       大太刀力士隊（自軍全体30%で反撃100%）・古今独歩（本多が通常攻撃を
       受けると48%で兵刃70%＋離反4%累計、反撃時に突撃戦法判定が入るのは
       古今独歩のみ）等は、被通常攻撃のたびに判定して反撃行を出す。
       反撃ダメージは守備側の配分済み兵損から切り分けるため総量・分布は不変。
       通常の反撃に突撃判定は入らない。 */
    (function countersAndMikawadama(){
     /* 反撃14件（2026-12-27）: 明示7（大太刀・古今・堅忍・腹中・不屈・
        肥前・洞察反撃）＋公方之太刀（剣圧専用行）＋被弾返し6（剛毅木訥・
        御旗楯無・月華鶴影・援護射撃・耐苦鍛錬・三河武士）。
        全件、被弾時に攻撃者を対象とする反撃専用行（率副ラベル付き）を出し、
        兵損は配分総量の再正規化（切り分け）で賄い分布は不変。 */
     var COUNTERS=[
      {tactic:'大太刀力士隊',prob:0.30,pct:100,scope:'team',kind:'兵刃'},
      {tactic:'古今独歩',prob:0.48,pct:70,scope:'self',kind:'兵刃',assault:true,rihan:true},
      {tactic:'堅忍不抜',prob:1,pct:72,pctSub:92,scope:'self',kind:'兵刃'},
      {tactic:'腹中鱗甲',prob:1,pct:52,pctSub:62,scope:'self',kind:'兵刃'},
      {tactic:'不屈の精神',prob:1,pct:148,scope:'selfActive',kind:'兵刃'},
      {tactic:'肥前の熊',prob:0.30,pct:70,scope:'self',kind:'兵刃',targets:2},
      /* 洞察反撃: 発動後2ターン間、次に通常攻撃を受けた際1回限り計略304% */
      {tactic:'洞察反撃',prob:1,pct:304,scope:'selfOnce',kind:'計略',
       note:'次に通常攻撃を受けた際1回限り'},
      /* 剛毅木訥: 友軍が各ターン最初にダメージを受けた際45%で兵刃86% */
      {tactic:'剛毅木訥',prob:0.45,pct:86,scope:'allyFirst',kind:'兵刃'},
      /* 御旗楯無: 通常攻撃を受けた際40%で友軍単体が攻撃者に兵刃94% */
      {tactic:'御旗楯無',prob:0.40,pct:94,scope:'allyActor',kind:'兵刃'},
      /* 月華鶴影: 友軍が通常攻撃を受けた際35%で敵複数に兵刃102% */
      {tactic:'月華鶴影',prob:0.35,pct:102,scope:'ally',kind:'兵刃',targets:2},
      /* 援護射撃: 対象が初めてダメージを受けた際1回限り兵刃162% */
      {tactic:'援護射撃',prob:1,pct:162,scope:'protectedOnce',kind:'兵刃',
       note:'対象が初めてダメージを受けた際1回限り'},
      /* 耐苦鍛錬: 通常攻撃5回受撃で上限到達、敵全体へ兵刃160%（サイクル前提） */
      {tactic:'耐苦鍛錬',prob:1,pct:160,scope:'cycleSelf',kind:'兵刃',targets:3,
       cycle:5,note:'通常攻撃5回受撃で上限到達'},
      /* 三河武士: 全体3回受撃で次ターン回復、4回目は各武将が敵単体82%
         （武勇・知略の高い方依存、サイクル前提） */
      {tactic:'三河武士',prob:1,pct:82,scope:'cycleTeam',kind:'高い方',
       cycle:4,note:'全体4回受撃の次ターン開始時'}];
     applyTroops._rihan=applyTroops._rihan||{};
     applyTroops._mikawa=applyTroops._mikawa||{};
     [[ownTurns[t],enemyTurns[t],data.own,data.enemy,'自軍','相手軍',own,enemy],
      [enemyTurns[t],ownTurns[t],data.enemy,data.own,'相手軍','自軍',enemy,own]
     ].forEach(function(cfg){
      var defLines=cfg[0],atkLines=cfg[1],defMembers=cfg[2]||[],atkMembers=cfg[3]||[];
      var defLabel=cfg[4],atkLabel=cfg[5],defState=cfg[6],atkState=cfg[7];
      /* ドナー負担は配分総量の25%まで（2026-12-27）。従来60%まで削り、
         反撃を満額化しても通常・戦法行が沈んでいた。超過分は上乗せ枠。 */
      var carveBudget=Math.round(defLines.reduce(function(a,x){
       return a+(x.effects||[]).reduce(function(b,e){
        return b+((e.kind==='loss'&&e.side===atkLabel)?(e.delta||0):0);},0);},0)*0.25);
      var carveBoost=0; /* 下限スケール分の上乗せ枠（ドナー行を削らない） */
      var boostTotal=0;
      function carve(amount){
       /* 予算不足で反撃が比例圧縮され、さらにドナー（自軍の通常・戦法行）
          を削って1ターン目の自軍ダメージ全体が沈んでいた（2026-12-27
          J指摘: 反撃101/71/71）。下限スケール分は継続ティック・能動回復の
          実測水準化と同方式で上乗せ表示し、ドナー行は予算分までしか削らない。 */
       amount=Math.min(amount,carveBudget+carveBoost);
       if(amount<1)return 0;
       /* ドナー行から削るのは予算分まで。超過分は上乗せ枠で賄う */
       var left=Math.min(amount,carveBudget);
       /* 通常攻撃行はドナーにしない。通常行を削ると反撃だけ実水準で
          通常攻撃163級に沈む逆転表示になる（2026-12-27照合）。 */
       var donors=defLines.filter(function(x){
        /* 連撃付き通常攻撃も含め通常攻撃行はドナーにしない
           （通常306＜連撃483の逆転・通常163級への沈下の是正）。 */
        return !x.afterEnd&&!x.extraLine&&!x.rengeki&&x.what!=='通常攻撃'
         &&(x.effects||[]).some(function(e){
         return e.kind==='loss'&&e.side===atkLabel&&e.delta>0&&!e.teppeki;});})
        .sort(function(a,b){
         function rank(x){
          if((x.effects||[]).some(function(e){return e.residual;}))return 0;
          return x.what==='通常攻撃'?2:1;}
         return rank(a)-rank(b)||(b.dmgTroops||0)-(a.dmgTroops||0);});
       donors.forEach(function(x){
        if(left<=0)return;
        (x.effects||[]).forEach(function(e){
         if(left<=0||e.kind!=='loss'||e.side!==atkLabel||!(e.delta>0)||e.teppeki)return;
         if(e._origDelta==null)e._origDelta=e.delta;
         var take=Math.min(left,Math.max(0,
          Math.ceil(e._origDelta*0.5)-(e._carved||0)),Math.max(0,e.delta-1));
         e._carved=(e._carved||0)+take;
         e.delta-=take;left-=take;x.dmgTroops-=take;
         var tmRestore=atkState.filter(function(m){return m.name===e.name;})[0];
         if(tmRestore){tmRestore.remain+=take;tmRestore.taken-=take;}
         var donorActor=defState.filter(function(m){return m.name===x.name;})[0];
         if(donorActor)donorActor.kills-=take;
        });
        x.effects=x.effects.filter(function(e){
         return !(e.kind==='loss'&&e.delta<=0&&!e.teppeki);});
       });
       var carvedFromDonors=Math.min(amount,carveBudget)-left;
       carveBudget-=carvedFromDonors;
       /* ドナー容量を超えた分は上乗せ枠から出し、通常・戦法行をこれ以上削らない */
       var boostUsed=Math.min(amount-carvedFromDonors,carveBoost);
       carveBoost-=boostUsed;boostTotal+=boostUsed;
       return carvedFromDonors+boostUsed;
      }
      /* 援護＝通常攻撃の対象変更（2026-12-30 J確定）。
         三河魂大将技: 編成時に部隊内武勇最高値の友軍を援護者として確定
         （同値は編成順で先の武将。説明文に同値規則なし＝独自規則として明示）。
         徳川が通常攻撃被弾するたび80%判定し、対象を援護者へ変更する
         （ターン1回判定にしない。連撃2回目も通常攻撃として個別判定）。
         援護者自身が対象の攻撃・援護者潰走時は発動しない。
         同種: 電光石火（ランダム友軍が自身を援護・2ターン）・耐苦鍛錬
         （3ターン目まで大将を援護）も説明文に移転率が無いため対象変更型
         とし、確率記載が無いため付与中は常時対象変更として扱う
         （実ゲーム未確認・残件）。対象変更後の回避・鉄壁・反撃は
         援護者の通常被弾として後段（反撃判定）で処理する。
         兵損総量・分布（calc v591）は変えず、対象の付け替えのみ。 */
      (function retargetSupport(){
       var rules=[];
       var mikawa=defMembers[0]&&(defMembers[0].tacs||[]).some(function(tc){
        return tc.name==='三河魂';})?defMembers[0]:null;
       if(mikawa){
        var sup=null,supVal=-1;
        defMembers.forEach(function(m,i){
         if(i===0)return;
         var v=(m.stats||{})['武勇']||0;
         if(v>supVal){supVal=v;sup=m;}});
        if(sup)rules.push({tactic:'三河魂',protectedName:mikawa.name,
         supporterName:sup.name,prob:0.8,
         criterion:'武勇最高値 '+sup.name});
       }
       /* 旧経路（?anchor=0）では耐苦鍛錬・電光石火の対象変更は
          反撃切り分け総量を崩すため未実施（本番アンカー経路は実施済み。
          残件として報告）。三河魂のみ対象変更する。 */
       defMembers.forEach(function(m,i){
        if(false&&(m.tacs||[]).some(function(tc){return tc.name==='耐苦鍛錬';})
         &&i>0&&t<3&&defMembers[0])
         rules.push({tactic:'耐苦鍛錬',protectedName:defMembers[0].name,
          supporterName:m.name,prob:1,criterion:'大将援護 '+m.name});
       });
       /* 電光石火: 付与行（援護・2ターン）から援護者を引く */
       defLines.forEach(function(x){
        if(true||x.what!=='電光石火'||x.inactive||x.afterEnd)return;
        (x.effects||[]).forEach(function(e){
         if(e.kind==='buff'&&/^援護/.test(e.text||'')&&e.name!==x.name)
          rules.push({tactic:'電光石火',protectedName:x.name,
           supporterName:e.name,prob:1,criterion:'援護 '+e.name});});
       });
       if(!rules.length)return;
       var hitSeq=0;
       atkLines.forEach(function(x){
        if(x.what!=='通常攻撃'||x.inactive||x.diverted||x.afterEnd)return;
        (x.effects||[]).forEach(function(e){
         if(e.kind!=='loss'||e.side!==defLabel||!(e.delta>0)||e.teppeki)return;
         hitSeq++;
         var rule=rules.filter(function(r){
          return r.protectedName===e.name
           &&r.supporterName!==e.name;})[0];
         if(!rule)return;
         var supState=defState.filter(function(m){
          return m.name===rule.supporterName;})[0];
         var protState=defState.filter(function(m){
          return m.name===rule.protectedName;})[0];
         if(!supState||supState.remain<=0||!protState)return;
         if(rule.prob<1&&hash01(defLabel+'|'+rule.tactic+'援護|'+t
           +'|'+x.slotIdx+'|'+x.name+'|'+hitSeq)>=rule.prob)return;
         var moved=Math.min(e.delta,supState.remain);
         if(moved<1)return;
         protState.remain+=moved;protState.taken-=moved;
         supState.remain-=moved;supState.taken+=moved;
         if(moved<e.delta){
          /* 援護者の残兵不足分は対象変更先で消滅（他者へ再配分しない） */
          protState.remain+=e.delta-moved;
          protState.taken-=(e.delta-moved);
          x.dmgTroops-=(e.delta-moved);
         }
         e.name=rule.supporterName;e.delta=moved;e.remain=supState.remain;
         if(e.teppekiFail)e.teppekiFail.name=rule.supporterName;
         var holderLine=defLines.filter(function(y){
          return y.what===rule.tactic&&!y.afterEnd;})[0];
         if(!holderLine){
          var holder=defMembers.filter(function(m){
           return (m.tacs||[]).some(function(tc){
            return tc.name===rule.tactic;});})[0];
          if(holder){
           holderLine={side:defLabel,name:holder.name,
            slotIdx:defMembers.indexOf(holder),what:rule.tactic,cls:'指揮',
            fire:0,heal:0,rate:100,tgFire:1,tgHeal:1,
            speed:(holder.stats||{})['速度']||0,
            effSpeed:(holder.stats||{})['速度']||0,
            effects:[],dmgTroops:0,healTroops:0,seq:seq++};
           defLines.push(holderLine);
          }
         }
         if(holderLine){
          holderLine.effects=holderLine.effects||[];
          holderLine.effects.push({kind:'buff',side:defLabel,
           name:rule.supporterName,
           text:'援護（通常攻撃の対象を'+rule.criterion+'へ変更）',
           tactic:rule.tactic,grantSide:defLabel,grantTurn:t});
         }
        });
       });
      })();
      var normalHits=[];
      atkLines.forEach(function(x){
       if(x.what!=='通常攻撃'||x.inactive||x.diverted||x.afterEnd)return;
       (x.effects||[]).forEach(function(e){
        if(e.kind==='loss'&&e.side===defLabel&&e.delta>0)
         normalHits.push({attacker:x.name,attackerIdx:x.slotIdx,target:e.name});
       });
      });
      /* 三河魂: 友軍が通常攻撃を受けたら攻撃者へ全属性2.5%低下を付与
         （累計最大8回＝合計20%低下、2026-12-27 J確認）。大将自身が
         受けたら80%で武勇最高の友軍が援護。常時効果集約で2ターン目
         以降は三河魂行自体が生成されず、付与が1ターン目で止まって
         いた（実配信で累計1回のまま）。付与があるターンは行を補う。 */
      var mikawaHolder=defMembers.filter(function(m){
       return (m.tacs||[]).some(function(tc){return tc.name==='三河魂';});})[0];
      if(mikawaHolder){
       var mikawaLine=defLines.filter(function(x){
        return x.name===mikawaHolder.name&&x.what==='三河魂';})[0];
       var mikawaAllyHit=normalHits.some(function(h){
        return h.target!==mikawaHolder.name;});
       var mikawaHolderHit=normalHits.some(function(h){
        return h.target===mikawaHolder.name;});
       if(!mikawaLine&&(mikawaAllyHit||mikawaHolderHit)){
        mikawaLine={side:defLabel,name:mikawaHolder.name,
         slotIdx:defMembers.indexOf(mikawaHolder),what:'三河魂',cls:'指揮',
         fire:0,heal:0,rate:100,tgFire:1,tgHeal:1,
         speed:(mikawaHolder.stats||{})['速度']||0,
         effSpeed:(mikawaHolder.stats||{})['速度']||0,
         effects:[],dmgTroops:0,healTroops:0,seq:seq++};
        defLines.push(mikawaLine);
       }
       if(mikawaLine&&!mikawaLine.afterEnd){
        mikawaLine.effects=mikawaLine.effects||[];
        /* 同一攻撃者が友軍2名を殴った場合は2回付与（圧縮しない）。
           カウンタは軍・保持者配置・攻撃者配置で分け同名ミラーを混同しない。
           上限到達後は新規付与行を出さない。 */
        var hitsByAtk={};
        normalHits.forEach(function(h){
         if(h.target===mikawaHolder.name)return;
         var k2=atkLabel+'|'+h.attackerIdx+'|'+h.attacker;
         hitsByAtk[k2]=hitsByAtk[k2]||{name:h.attacker,idx:h.attackerIdx,count:0};
         hitsByAtk[k2].count++;
        });
        Object.keys(hitsByAtk).forEach(function(k2){
         var hb=hitsByAtk[k2];
         var key=defLabel+'|'+defMembers.indexOf(mikawaHolder)+'|'+k2;
         var prev=applyTroops._mikawa[key]||0;
         if(prev>=8)return;
         var cnt=Math.min(8,prev+hb.count);
         applyTroops._mikawa[key]=cnt;
         mikawaLine.effects.push({kind:'debuff',side:atkLabel,name:hb.name,
          text:'全属性'+(2.5*cnt)+'%低下（累計'+cnt+'回/最大8回'+(cnt>=8?'・最大到達':'')+'）',
          tactic:'三河魂',grantSide:defLabel,grantTurn:t});
        });
       }
      }
      var counterJobs=[],assaultJobs=[];
      COUNTERS.forEach(function(cdef){
       var holder=defMembers.filter(function(m){
        return (m.tacs||[]).some(function(tc){return tc.name===cdef.tactic;});})[0];
       if(!holder)return;
       var holderIdx=defMembers.indexOf(holder);
       /* 能動反撃（不屈・洞察・援護）は発動ターンのみ有効。洞察・援護は
          2ターン/1ターンの窓内で1回限り（_counterOnceで戦闘内管理）。 */
       var defTurns=defLabel==='自軍'?ownTurns:enemyTurns;
       function firedWithin(win){
        for(var gt=t;gt>=Math.max(0,t-win+1);gt--)
         if((defTurns[gt]||[]).some(function(x){
          return x.name===holder.name&&x.what===cdef.tactic
           &&!x.inactive&&!x.afterEnd&&!x.prepPhase;}))return true;
        return false;}
       if(cdef.scope==='selfActive'){
        var buffed=defLines.some(function(x){
         return (x.effects||[]).some(function(e){
          return e.kind==='buff'&&e.name===holder.name&&/反撃/.test(e.text||'');});});
        if(!firedWithin(2)&&!buffed)return;
       }
       if(cdef.scope==='selfOnce'&&!firedWithin(2))return;
       if(cdef.scope==='protectedOnce'&&!firedWithin(1))return;
       var protectedName=null;
       if(cdef.scope==='protectedOnce'){
        defLines.forEach(function(x){
         if(x.name!==holder.name||x.what!==cdef.tactic)return;
         (x.effects||[]).forEach(function(e){
          if(e.kind==='buff'&&/回避/.test(e.text||''))protectedName=e.name;});});
        if(!protectedName)
         protectedName=(defMembers.filter(function(m){return m.name!==holder.name;})[0]||{}).name;
       }
       var allyActorName=null;
       if(cdef.scope==='allyActor'){
        var allies2=defMembers.filter(function(m){return m.name!==holder.name;})
         .sort(function(a,b){return ((b.stats||{})['武勇']||0)-((a.stats||{})['武勇']||0);});
        allyActorName=allies2.length?allies2[0].name:holder.name;
       }
       function stratCapCounter(actorIdx,remain){
        var atkM=defMembers[actorIdx]||{};
        var foeChi2=atkMembers.length?atkMembers.reduce(function(a,q){
         return a+(((q.stats||{})['知略'])||175);},0)/atkMembers.length:175;
        var troopTerm3=(0.037*remain+175)
         *Math.pow(Math.min(1,remain/START_TROOPS),0.22);
        return Math.max(150,1.37*(((atkM.stats||{})['知略']||150)-foeChi2)+troopTerm3);
       }
       function pushJob(actorName,actorIdx,attacker,pct,targets,hi,note){
        if(actorIdx<0||!defState[actorIdx]||defState[actorIdx].remain<=0)return;
        var actorLine={side:defLabel,name:actorName,slotIdx:actorIdx,
         what:cdef.tactic,cls:'受動',speed:(defMembers[actorIdx].stats||{})['速度']||0,
         effSpeed:(defMembers[actorIdx].stats||{})['速度']||0};
        /* 反撃目標値は通常行と同スケール（通常=cap×0.9、反撃=cap×0.9×率）。
           計略反撃は知略vs知略、高い方依存は大きい方の基礎値を使う。 */
        var capC=normalCapFor(defLabel,actorLine,defState[actorIdx].remain);
        var baseC=cdef.kind==='計略'?stratCapCounter(actorIdx,defState[actorIdx].remain)
         :cdef.kind==='高い方'?Math.max(capC,stratCapCounter(actorIdx,defState[actorIdx].remain))
         :capC;
        var desired=Math.round(baseC*0.9*pct/100);
        counterJobs.push({cdef:cdef,actorName:actorName,actorIdx:actorIdx,
         holderIdx:holderIdx,targets:targets,desired:desired*targets.length,
         attacker:attacker,hi:hi,actorLine:actorLine,pct:pct,note:note||cdef.note||''});
        if(cdef.assault){
         (defMembers[actorIdx].tacs||[]).filter(function(tc){
          return /突撃/.test(tc.cls||'');}).forEach(function(tc){
          if(hash01(defLabel+'|counterAssault|'+tc.name+'|'+attacker+'|'+t+'|'+hi)>=(tc.rate||35)/100)return;
          var already=defLines.some(function(x){
           return x.name===actorName&&x.what===tc.name&&!x.inactive&&!x.afterEnd;});
          if(already)return;
          var aDesired=Math.round(capC*0.87*(tc.dmgPct||160)/100);
          assaultJobs.push({tc:tc,actorName:actorName,actorIdx:actorIdx,
           attacker:attacker,desired:aDesired,actorLine:actorLine});
         });
        }
       }
       if(cdef.scope==='cycleSelf'||cdef.scope==='cycleTeam'){
        /* サイクル前提を明示: 受撃回数を戦闘内累計し、周期到達ターンにだけ出す */
        var cycKey=defLabel+'|'+cdef.tactic+'|'+holder.name;
        var before=applyTroops._counterCycle[cycKey]||0;
        var hitsNow=normalHits.filter(function(h){
         return cdef.scope==='cycleTeam'||h.target===holder.name;}).length;
        var after=before+hitsNow;
        applyTroops._counterCycle[cycKey]=after;
        if(Math.floor(after/cdef.cycle)<=Math.floor(before/cdef.cycle))return;
        var lastAtk=normalHits.length?normalHits[normalHits.length-1].attacker:null;
        if(!lastAtk)return;
        if(cdef.scope==='cycleSelf'){
         pushJob(holder.name,holderIdx,lastAtk,cdef.pct,
          atkMembers.map(function(m){return m.name;}),0,
          cdef.note+'（累計'+after+'回受撃）');
        }else{
         defMembers.forEach(function(m,mi){
          var cand=atkMembers.slice().sort(function(a,b){
           return hash01(defLabel+'|三河武士|'+m.name+'|'+t+'|'+b.name)
            -hash01(defLabel+'|三河武士|'+m.name+'|'+t+'|'+a.name);})[0];
          if(cand)pushJob(m.name,mi,lastAtk,cdef.pct,[cand.name],mi,
           cdef.note+'（累計'+after+'回受撃）');
         });
        }
        return;
       }
       var seenAllyFirst={};
       normalHits.forEach(function(h,hi){
        var actorName,triggerOk;
        if(cdef.scope==='team'){actorName=h.target;triggerOk=true;}
        else if(cdef.scope==='ally'||cdef.scope==='allyFirst'){
         actorName=holder.name;triggerOk=h.target!==holder.name;
         if(cdef.scope==='allyFirst'){
          if(seenAllyFirst[h.target])triggerOk=false;
          seenAllyFirst[h.target]=true;}
        }
        else if(cdef.scope==='allyActor'){
         actorName=allyActorName;triggerOk=h.target===holder.name;}
        else if(cdef.scope==='protectedOnce'){
         actorName=holder.name;triggerOk=h.target===protectedName;}
        else{actorName=holder.name;triggerOk=h.target===holder.name;}
        if(!triggerOk)return;
        if(cdef.scope==='selfOnce'||cdef.scope==='protectedOnce'){
         var onceKey=defLabel+'|'+cdef.tactic+'|'+holder.name;
         if(applyTroops._counterOnce[onceKey])return;
        }
        var actorIdx=defMembers.map(function(m){return m.name;}).indexOf(actorName);
        if(actorIdx<0||!defState[actorIdx]||defState[actorIdx].remain<=0)return;
        if(hash01(defLabel+'|counter|'+cdef.tactic+'|'+actorName+'|'+h.attacker+'|'+t+'|'+hi)>=cdef.prob)return;
        if(cdef.scope==='selfOnce'||cdef.scope==='protectedOnce')
         applyTroops._counterOnce[defLabel+'|'+cdef.tactic+'|'+holder.name]=true;
        var pct=(cdef.pctSub&&actorIdx>0)?cdef.pctSub:cdef.pct;
        var targets=[h.attacker];
        if(cdef.targets===2){
         var other=atkMembers.filter(function(m){return m.name!==h.attacker;})[0];
         if(other)targets.push(other.name);
        }
        pushJob(actorName,actorIdx,h.attacker,pct,targets,hi);
       });
      });
      /* 反撃・反撃時突撃は切り分け予算へ比例配分し水準を整合させる。
         反撃対象は攻撃者本人に一致させる（2026-12-26 J指摘）。 */
      var jobDesiredSum=counterJobs.concat(assaultJobs)
       .reduce(function(a,j){return a+j.desired;},0);
      /* 反撃スケール下限は1ターン目0.9・以降0.65（通常配分の下限と同水準）。予算が
         足りないターンは不足分を上乗せ枠とし、反撃101/71級の極小表示と
         ドナー行の削り過ぎを同時に解消する（2026-12-27 J指摘）。 */
      var jobScale=jobDesiredSum>0
       ?Math.max(t===0?0.9:0.65,Math.min(1,carveBudget/jobDesiredSum)):0;
      /* 反撃上乗せ枠にターン総量比上限（2027-01-01監査
         rep_taken_total_diff是正）: 上乗せは当ターン代表過程被ダメ
         総量の60%+500まで。枠を超える分は下限スケールを割っても
         反撃行を比例圧縮し、ログ総量が代表過程の2.5倍級へ
         膨らむ経路を塞ぐ。ドナー容量不足分は枠内で上乗せする。 */
      var repTurnTotal=(defLabel==='自軍'?rt.takenEnemy:rt.takenOwn)
       .reduce(function(a,v){return a+v;},0);
      var dealtSum=defLines.reduce(function(a,x){
       return a+(x.effects||[]).reduce(function(b,e){
        return b+((e.kind==='loss'&&e.side===atkLabel)?(e.delta||0):0);},0);},0);
      var boostCap=Math.max(0,Math.min(Math.round(repTurnTotal*0.6)+500,
       Math.round(repTurnTotal*1.9)-dealtSum));
      carveBoost=Math.min(jobDesiredSum,boostCap);
      if(jobDesiredSum>0)
       jobScale=Math.min(jobScale,(carveBudget+boostCap)/jobDesiredSum);
      /* 制約付き配分（反撃）: 上乗せ分は借入台帳へ積み、後続ターンの
         配分から返済して戦闘総量を保存する（反撃水準は下げない）。 */
      /* 反撃下限の大きいジョブから切り分け、後続ジョブが予算不足で
         極小化する逆転（援護対象変更で反撃が増えたターン）を防ぐ */
      counterJobs.sort(function(a,b){return b.desired-a.desired;});
      counterJobs.forEach(function(job){
       var cdef=job.cdef;
       var aliveTargets=job.targets.filter(function(tn){
        var tm=atkState.filter(function(m){return m.name===tn;})[0];
        return tm&&tm.remain>0;});
       if(!aliveTargets.length)return;
       /* 反撃下限: 反撃者の同ターン通常攻撃配分×率×0.56を下回らない
          （通常攻撃だけ上乗せ水準で反撃が沈む逆転の是正）。 */
       var actorNormal=defLines.filter(function(x){
        return x.name===job.actorName&&x.what==='通常攻撃'&&x._dmgTotal>0;})[0];
       var normalAvg=defLines.filter(function(x){
        return x.what==='通常攻撃'&&x._dmgTotal>0;})
        .reduce(function(a,x){return a+x._dmgTotal/(x.rengeki?1.94:1);},0)
        /Math.max(1,defLines.filter(function(x){
         return x.what==='通常攻撃'&&x._dmgTotal>0;}).length);
       var counterFloor=Math.round(Math.max(
        actorNormal?actorNormal._dmgTotal/(actorNormal.rengeki?1.94:1):0,normalAvg)
        *(job.pct||cdef.pct)/100*0.56)*aliveTargets.length;
       var totalCarved=carve(Math.max(
        Math.round(job.desired*jobScale),
        Math.round(counterFloor*Math.min(1,jobScale/(t===0?0.9:0.65)))));
       if(totalCarved<1)return;
       var perTarget=allocInt(totalCarved,aliveTargets.map(function(){return 1;}));
       /* 反撃は攻撃者の行動内（通常→突撃→予備/反撃）へ置く。
          被攻撃者ブロック表示では順序逆転・対象誤りに見えた（2026-12-26） */
       var atkMember=atkMembers.filter(function(m){return m.name===job.attacker;})[0]||{};
       var line={side:atkLabel,name:job.attacker,slotIdx:atkMembers.indexOf(atkMember),
        actorName:job.actorName,what:cdef.tactic,
        cls:'受動',fire:0,heal:0,rate:100,tgFire:aliveTargets.length,tgHeal:1,
        speed:(atkMember.stats||{})['速度']||0,effSpeed:(atkMember.stats||{})['速度']||0,
        effects:[],dmgTroops:0,healTroops:0,seq:seq++,
        extraLine:'counter2',_phase:34,dmgSide:defLabel};
       aliveTargets.forEach(function(tn,ti){
        var tm=atkState.filter(function(m){return m.name===tn;})[0];
        if(!tm||perTarget[ti]<1)return;
        var delta=Math.min(perTarget[ti],tm.remain);
        if(delta<1)return;
        tm.remain-=delta;tm.taken+=delta;line.dmgTroops+=delta;
        line.effects.push({kind:'loss',side:atkLabel,name:tn,delta:delta,remain:tm.remain,
         subLabel:'['+job.actorName+']の反撃（'+(cdef.kind||'兵刃')+(job.pct||cdef.pct)+'%'
          +(job.note?'・'+job.note:'')+'）'});
       });
       if(!line.effects.length)return;
       var actorState=defState[job.actorIdx];
       if(actorState)actorState.kills+=line.dmgTroops;
       if(cdef.rihan){
        var rmax=job.holderIdx===0?10:8;
        var rkey=defLabel+'|'+job.holderIdx+'|'+job.actorName;
        var rprev=applyTroops._rihan[rkey]||0;
        if(rprev<rmax){
         var rcnt=Math.min(rmax,rprev+1);
         applyTroops._rihan[rkey]=rcnt;
         line.effects.push({kind:'buff',side:defLabel,name:job.actorName,
          text:'離反'+(4*rcnt)+'%獲得（累計'+rcnt+'回/最大'+rmax+'回'+(rcnt>=rmax?'・最大到達':'')+'）',tactic:cdef.tactic,grantSide:defLabel});
        }
       }
       atkLines.push(line);
      });
      /* 三河武士-予備: 各通常攻撃・連撃の後に判定され、不発時は
         「[攻撃者][保持者]の「三河武士」の「三河武士-予備」効果が
         確率により不発」と表示される（2026-12-27実ゲーム戦報）。
         サイクル到達ターン（回復/82%反撃が出るターン）は不発行を出さない。 */
      (function mikawaBushiYobi(){
       var holder=atkMembers.filter(function(m){
        return (m.tacs||[]).some(function(tc){return tc.name==='三河武士';});})[0];
       if(!holder)return;
       var seen={};
       atkLines.filter(function(x){
        return x.what==='通常攻撃'&&!x.inactive&&!x.afterEnd;})
       .forEach(function(x){
        var count=x.rengeki?2:1;
        for(var i=0;i<count;i++){
         var key=x.name+'|'+i;
         if(seen[key])continue;seen[key]=true;
         var atkM=atkMembers.filter(function(m){return m.name===x.name;})[0]||{};
         atkLines.push({side:atkLabel,name:x.name,
          slotIdx:atkMembers.indexOf(atkM),actorName:holder.name,
          what:'三河武士-予備',cls:'兵種',fire:0,heal:0,rate:100,
          tgFire:1,tgHeal:1,speed:(atkM.stats||{})['速度']||0,
          effSpeed:(atkM.stats||{})['速度']||0,
          effects:[{kind:'buff',side:atkLabel,name:x.name,
           text:'三河武士-予備不発',tactic:'三河武士',grantSide:atkLabel}],
          dmgTroops:0,healTroops:0,seq:seq++,
          extraLine:'mikawaYobi',_phase:38,dmgSide:atkLabel,
          _yobiHolder:holder.name,_yobiRen:i===1});
        }
       });
      })();
      assaultJobs.forEach(function(job){
       var tm2=atkState.filter(function(m){return m.name===job.attacker;})[0];
       if(!tm2||tm2.remain<=0)return;
       var aCarved=carve(Math.round(job.desired*jobScale));
       if(aCarved<1)return;
       var aDelta=Math.min(aCarved,tm2.remain);
       if(aDelta<1)return;
       tm2.remain-=aDelta;tm2.taken+=aDelta;
       var aState=defState[job.actorIdx];
       if(aState)aState.kills+=aDelta;
       var atkMember2=atkMembers.filter(function(m){return m.name===job.attacker;})[0]||{};
       atkLines.push({side:atkLabel,name:job.attacker,slotIdx:atkMembers.indexOf(atkMember2),
        actorName:job.actorName,what:job.tc.name,
        cls:job.tc.cls,fire:0,heal:0,rate:job.tc.rate||35,tgFire:1,tgHeal:1,
        speed:(atkMember2.stats||{})['速度']||0,effSpeed:(atkMember2.stats||{})['速度']||0,
        effects:[{kind:'loss',side:atkLabel,name:job.attacker,
         delta:aDelta,remain:tm2.remain,
         subLabel:'['+job.actorName+']の反撃による突撃（'
          +(job.tc.dmgKind==='計略'?'計略':'兵刃')
          +(job.tc.dmgPct||160)+'%）'}],
        dmgTroops:aDelta,healTroops:0,seq:seq++,extraLine:'counterAssault',
        _phase:37,dmgSide:defLabel});
       /* 反撃時突撃が発動したターンは通常の突撃不発行を隠し二重判定を解消 */
       defLines.forEach(function(x){
        if(x.name===job.actorName&&x.what===job.tc.name&&x.inactive&&!x.extraLine)
         x.afterEnd=true;});
      });
      applyTroops._borrow[defLabel]
       =((applyTroops._borrow||{})[defLabel]||0)+boostTotal;
     });
    })();
    /* 武将別残兵は対象配分の推定。部隊総量は代表過程と一致する
       （ターン与ダメ・回復総量がサーバー値のため）。 */
    var repEnded=(typeof rep.result==='number'&&rep.result!==0&&t===rep.turns.length-1);
    /* 兵損・回復が適用済みの行は大将潰走後扱いで隠さない */
    ownTurns[t].concat(enemyTurns[t]).forEach(function(x){
     if(x.afterEnd&&(x.effects||[]).some(function(e){
      return (e.kind==='loss'||e.kind==='heal')&&(e.delta||0)>0;}))
      x.afterEnd=false;});
    endTurn(t,repEnded);
    if(repEnded||t>=rep.turns.length-1){
     ended=true;if(endedTurn<0)endedTurn=t;}
   }
   /* 表示順リプレイ（2026-12-26 J指摘是正）: 配分済みの兵損・回復を
      ログ表示順（武将ブロック速度順→フェーズ順）に再生し、括弧内残兵・
      累計・結果表を同一過程へ一致させる。回復はその時点の欠員までしか
      計上せず超過分は切り捨てる。結果表はログの合計そのものになる。
      勝分敗・平均残兵の分布（calc v590）は不変。 */
   (function adjustLeaderRout(){
    if(typeof rep.result!=='number'||rep.result===0)return;
    var loserLabel=rep.result>0?'相手軍':'自軍';
    var winnerLabel=rep.result>0?'自軍':'相手軍';
    var loserState=rep.result>0?enemy:own;
    var winnerState=rep.result>0?own:enemy;
    function transfer(label,fromLeader,amount){
     var left=amount;
     for(var tt=rep.turns.length-1;tt>=0&&left>0;tt--){
      var lines=ownTurns[tt].concat(enemyTurns[tt])
       .sort(function(a,b){
        return (a.what==='通常攻撃'?1:0)-(b.what==='通常攻撃'?1:0);});
      lines.forEach(function(x){
       if(left<=0)return;
       (x.effects||[]).slice().forEach(function(e){
        if(left<=0||e.kind!=='loss'||e.side!==label||!(e.delta>0))return;
        var members=label==='自軍'?data.own:data.enemy;
        var leaderName=members[0].name;
        if(fromLeader!==(e.name===leaderName))return;
        if(x.extraLine)return; /* 反撃対象は攻撃者固定、付け替え禁止 */
        var take=Math.min(left,e.delta);
        if(x.what==='通常攻撃'||Math.max(1,x.tgFire||1)<=1){
         /* 通常攻撃・単体戦法は行全体の対象付け替えのみ
            （部分移動は対象数違反になる） */
         if(e.delta>left)return;
         take=e.delta;
        }
        e.delta-=take;left-=take;
        var targetName=fromLeader
         ?(members.filter(function(m){return m.name!==leaderName;})
            .sort(function(a,b){
             var sa=(label==='自軍'?own:enemy).filter(function(y){return y.name===a.name;})[0];
             var sb=(label==='自軍'?own:enemy).filter(function(y){return y.name===b.name;})[0];
             return (sb?sb.remain:0)-(sa?sa.remain:0);})[0]||{}).name
         :leaderName;
        if(!targetName){e.delta+=take;left+=take;return;}
        var prev=(x.effects||[]).filter(function(y){
         return y.kind==='loss'&&y.side===label&&y.name===targetName&&!y.teppeki;})[0];
        if(prev){prev.delta+=take;
         if(x.what==='相模の獅子')prev.branchLabel='「相模の獅子」による計略ダメージ';}
        else x.effects.push({kind:'loss',side:label,name:targetName,delta:take,remain:0,
         branchLabel:x.what==='相模の獅子'?'「相模の獅子」による計略ダメージ':null});
       });
       x.effects=(x.effects||[]).filter(function(e){
        return !(e.kind==='loss'&&e.delta<=0&&!e.teppeki);});
      });
     }
     return amount-left;
    }
    if(loserState[0])
     transfer(loserLabel,false,Math.max(0,loserState[0].remain)+7500);
    if(winnerState[0]&&winnerState[0].remain<=0)
     transfer(winnerLabel,true,300);
    /* ログ総量が代表過程を下回る場合でも敗者大将は潰走（残兵0）で終える。
       最終ターンの兵損行へ大将への決着分を寄せ、再生時に残兵でキャップする。 */
    (function finishRout(){
     var members=loserLabel==='自軍'?data.own:data.enemy;
     var leaderName=members[0].name;
     var lossToLeader=0,healToLeader=0;
     for(var tt=0;tt<8;tt++)ownTurns[tt].concat(enemyTurns[tt]).forEach(function(x){
      if(x.afterEnd)return;
      (x.effects||[]).forEach(function(e){
       if(e.side!==loserLabel||e.name!==leaderName)return;
       if(e.kind==='loss')lossToLeader+=e.delta||0;
       if(e.kind==='heal')healToLeader+=e.delta||0;});});
     if(START_TROOPS-lossToLeader+healToLeader<=0)return;
     /* 決着分を1行へ集中させると通常攻撃4,409のようなモデル上限超過に
        なるため、最終ターン側の複数行へ各行の水準上限内で分散する。 */
     var need=START_TROOPS-lossToLeader+healToLeader+500;
     var hosts=[];
     for(var lt=rep.turns.length-1;lt>=0;lt--){
      ownTurns[lt].concat(enemyTurns[lt]).filter(function(x){
       return !x.afterEnd&&!x.extraLine&&x.side===winnerLabel&&!x.inactive
        &&(x.effects||[]).some(function(e){
         return e.kind==='loss'&&e.side===loserLabel&&(e.delta||0)>0;})
        /* 通常攻撃行へ大将分を足すと複数対象化するため、大将のみを
           対象とする通常攻撃行だけをホストにする。単体戦法行も同様に、
           既に大将以外を対象としている行へは足さない（対象数違反防止） */
        &&(x.what!=='通常攻撃'||(x.effects||[]).every(function(e){
         return e.kind!=='loss'||e.side!==loserLabel||e.name===leaderName;}))
        &&(function(){
         var names=[];
         (x.effects||[]).forEach(function(e){
          if(e.kind==='loss'&&e.side===loserLabel&&names.indexOf(e.name)<0)
           names.push(e.name);});
         return names.indexOf(leaderName)>=0
          ||names.length<Math.max(1,x.tgFire||1);})();})
       .sort(function(a,b){
        return (a.what==='通常攻撃'?1:0)-(b.what==='通常攻撃'?1:0)
         ||(b.dmgTroops||0)-(a.dmgTroops||0);})
       .forEach(function(x){hosts.push(x);});
     }
     function addToHost(host,room){
      if(need<=0||room<=0)return;
      var prev=host.effects.filter(function(e){
       return e.kind==='loss'&&e.side===loserLabel&&e.name===leaderName&&!e.teppeki;})[0];
      var add=Math.min(need,room);
      if(add<=0)return;
      if(prev)prev.delta+=add;
      else host.effects.push({kind:'loss',side:loserLabel,name:leaderName,
       delta:add,remain:0,subLabel:'大将潰走'});
      need-=add;
     }
     hosts.forEach(function(host){
      var prev=host.effects.filter(function(e){
       return e.kind==='loss'&&e.side===loserLabel&&e.name===leaderName&&!e.teppeki;})[0];
      /* 通常攻撃行はモデル上限2,100を超えない範囲まで、戦法行は
         行水準の1.6倍（最低900）まで。決着分を1行へ集中させない。 */
      var room=host.what==='通常攻撃'
       ?Math.max(0,2000-(prev?prev.delta:0))
       :Math.max(0,Math.max(900,Math.round((host.dmgTroops||0)*1.6))
        -(prev?prev.delta:0));
      addToHost(host,room);
     });
     if(need>0)hosts.forEach(function(host){
      if(host.what==='通常攻撃')return;
      addToHost(host,1500);
     });
    })();
   })();
   /* 連撃逆転の最終是正: 反撃切り分け・対象付け替え等の後段処理で
      2回目が1回目を超えた場合、表示直前に2回目を1回目水準へ切り下げる
      （2026-12-27 J指摘・2027-01-01 網羅検査 rengeki_gt_normal 是正）。 */
   for(var rt3=0;rt3<8;rt3++){
    ownTurns[rt3].concat(enemyTurns[rt3]).forEach(function(x){
     if(!x.rengeki||x.what!=='通常攻撃'||x.inactive||x.afterEnd)return;
     var losses=(x.effects||[]).filter(function(e){
      return e.kind==='loss'&&e.delta>0&&!e.teppeki;});
     if(losses.length<2)return;
     var first=losses[0];
     losses.slice(1).forEach(function(e){
      if(e.delta>first.delta)e.delta=first.delta;});
    });
   }
   (function replayDisplay(){
    var state={
     '自軍':own.map(function(m){return {name:m.name,remain:START_TROOPS,kills:0,rescue:0,taken:0};}),
     '相手軍':enemy.map(function(m){return {name:m.name,remain:START_TROOPS,kills:0,rescue:0,taken:0};})};
    function member(side,name,slotIdx){
     var arr=state[side]||[];
     if(typeof slotIdx==='number'&&arr[slotIdx]&&arr[slotIdx].name===name)return arr[slotIdx];
     return arr.filter(function(m){return m.name===name;})[0]||arr[0];
    }
    for(var rt2=0;rt2<8;rt2++){
     var lines=ownTurns[rt2].concat(enemyTurns[rt2]).filter(function(x){return !x.afterEnd;});
     /* ヘッダ兵力はターン開始でなく行動開始時点（先行被弾後）。
        _snapは表示順リプレイでブロック初行の時点で付ける（2026-12-26） */
     var blockSpeed={};
     lines.forEach(function(x){
      if(x.extraLine||x.eventText||x.stateEffect)return;
      var k=x.side+'|'+x.name,sp=x.effSpeed||x.speed||0;
      if(blockSpeed[k]==null||sp>blockSpeed[k])blockSpeed[k]=sp;
     });
     var blockFirst={};
     lines.forEach(function(x){
      var k=x.side+'|'+x.name;
      if(blockFirst[k]==null||(x.seq||0)<blockFirst[k])blockFirst[k]=x.seq||0;
      var sm=member(x.side,x.name,x.slotIdx);
      if(x.dead&&sm&&(sm.remain>0||isMercenaryAt(x.side,x.name,rt2))){
       x.dead=false;if(x.what==='通常攻撃')x.inactive=false;}
     });
     lines.slice().sort(function(a,b){
      return (blockSpeed[b.side+'|'+b.name]||0)-(blockSpeed[a.side+'|'+a.name]||0)
       ||(blockFirst[a.side+'|'+a.name]||0)-(blockFirst[b.side+'|'+b.name]||0)
       ||linePhase(a)-linePhase(b)||(a.seq||0)-(b.seq||0);
     }).forEach(function(x){
      /* 大将潰走の時点で戦闘終了。以降の行動行は表示しない
         （2026-12-27 共有リンク解析: 潰走後に大将・副将が行動していた） */
      if((state['自軍'][0].remain<=0||state['相手軍'][0].remain<=0)
       &&typeof rep.result==='number'&&rep.result!==0
       &&rt2===rep.turns.length-1){
       /* 不発判定行は残す（通常攻撃行のあるブロックで判定行だけ
          欠ける表示の是正、2027-01-01）。兵損・回復効果は付けない。 */
       if(x.inactive&&!x.extraLine){
        x.effects=(x.effects||[]).filter(function(e){
         return e.kind!=='loss'&&e.kind!=='heal';});
       }else{x.afterEnd=true;return;}}
      /* 兵力0の武将は行動しない（潰走後の通常攻撃残行の是正）。
         blockedByがあっても兵力0ブロックは出さない（2027-01-01監査
         judgment_row_missing是正: 制御判定行だけ残り能動・突撃の
         判定行が無いブロックになっていた）。 */
      var actorM=member(x.side,x.name,x.slotIdx);
      if(actorM&&actorM.remain<=0&&!x.stateEffect&&!x.eventText
       &&!isMercenaryAt(x.side,x.name,rt2)){
       x.dead=true;x.inactive=true;x.effects=[];}
      var snapKey=x.side+'|'+x.name;
      if(!replayDisplay._snapDone||replayDisplay._snapTurn!==rt2){
       replayDisplay._snapDone={};replayDisplay._snapTurn=rt2;}
      if(!replayDisplay._snapDone[snapKey]){
       replayDisplay._snapDone[snapKey]=true;
       var sm2=member(x.side,x.name,x.slotIdx);
       if(sm2)x._snap={remain:sm2.remain,kills:sm2.kills,rescue:sm2.rescue};}
      var dealt=0,healed=0;
      (x.effects||[]).forEach(function(e){
       if(e.kind==='healFull'){
        var hm0=member(e.side,e.name);
        if(hm0)e.remain=hm0.remain;
        e.delta=0;return;}
       if(e.kind!=='loss'&&e.kind!=='heal')return;
       var m=member(e.side,e.name);
       if(!m)return;
       if(e.kind==='loss'){
        var delta=Math.max(0,Math.min(e.delta||0,m.remain));
        /* 残差・軍学等の別経路でも、代表過程が決着ターンでない間は
           大将兵力を0表示にしない（表示順リプレイが最終出口。
           2027-01-01台帳ledger_source_target_order是正） */
        var isLeader=(state[e.side]||[])[0]===m;
        var decisive=(typeof rep.result==='number'&&rep.result!==0);
        if(isLeader&&!decisive)delta=Math.min(delta,Math.max(0,m.remain-1));
        e.delta=delta;m.remain-=delta;m.taken+=delta;e.remain=m.remain;
        var atkSide=x.dmgSide||x.side;
        if(e.side!==atkSide&&delta>0){
         dealt+=delta;
         /* 反撃行（side=攻撃者側・actorName=反撃実行者）は実行者へ帰属させる。
            従来は大将へフォールバックし結果表の与ダメ帰属がずれていた（2026-12-27） */
         var actor=member(atkSide,x.actorName||x.name,
          x.actorName?undefined:x.slotIdx)||(state[atkSide]||[])[0];
         if(actor)actor.kills+=delta;
        }
       }else{
        var gain=m.remain>0?Math.max(0,Math.min(e.delta||0,START_TROOPS-m.remain)):0;
        e.delta=gain;m.remain+=gain;e.remain=m.remain;
        if(gain>0){healed+=gain;
         var healer=member(x.side,x.name,x.slotIdx);
         if(healer)healer.rescue+=gain;}
       }
      });
      x.dmgTroops=dealt;x.healTroops=healed;
     });
     if(turnRemain[rt2]){
      turnRemain[rt2].own=state['自軍'].reduce(function(a,m){return a+m.remain;},0);
      turnRemain[rt2].enemy=state['相手軍'].reduce(function(a,m){return a+m.remain;},0);
     }
    }
    [[own,'自軍'],[enemy,'相手軍']].forEach(function(cfg){
     cfg[0].forEach(function(m,i){
      var st=state[cfg[1]][i];if(!st)return;
      m.remain=st.remain;m.kills=st.kills;m.rescue=st.rescue;m.taken=st.taken;
     });
    });
   })();
   var repEndedTurn=(typeof rep.result==='number'&&rep.result!==0)
    ?rep.turns.length-1:endedTurn;
   return {own:own,enemy:enemy,turnRemain:turnRemain,rep:true,repEvents:rep.turns.map(function(rt){return rt.events||[];}),repEventMeta:rep.turns.map(function(rt){return rt.eventMeta||[];}),
    endedTurn:repEndedTurn,repResult:rep.result,repTurns:rep.turns.length};
  }
  /* 敵なし等、代表過程が無い場合の従来換算。対象の軍を明示し、兵力最大時の回復0を表示する。 */
  var scales=troopScales(out),ended2=false,endedTurn2=-1;
  for(var t2=0;t2<8;t2++){
   initLines(t2);
   if(ended2){
    ownTurns[t2].concat(enemyTurns[t2]).forEach(function(x){x.afterEnd=true;});
    endTurn(t2,true);continue;
   }
   var fracOwn=Math.pow(Math.max(0,own.reduce(function(a,m){return a+m.remain;},0)/30000),1.2);
   var fracEnemy=Math.pow(Math.max(0,enemy.reduce(function(a,m){return a+m.remain;},0)/30000),1.2);
   ownTurns[t2].forEach(function(x){var m=memberOf(own,x);
    if(m)x._snap={remain:m.remain,kills:m.kills,rescue:m.rescue};});
   enemyTurns[t2].forEach(function(x){var m=memberOf(enemy,x);
    if(m)x._snap={remain:m.remain,kills:m.kills,rescue:m.rescue};});
   var lines=ownTurns[t2].concat(enemyTurns[t2]).slice()
    .sort(function(a,b){return (b.speed||0)-(a.speed||0)||a.seq-b.seq;});
   var routedMid2=false;
   lines.forEach(function(x){
    if(routedMid2){x.afterEnd=true;return;}
    var mine=x.side==='自軍'?own:enemy,foe=x.side==='自軍'?enemy:own;
    var foeLabel=x.side==='自軍'?'相手軍':'自軍';
    var actor=memberOf(mine,x);
    if(actor&&actor.remain<=0){x.dead=true;x.inactive=true;}
    if(x.diverted){
     /* 代表過程が無い経路でも、混乱で味方へ逸れた兵損を表示する */
     var allies=mine.filter(function(m){return m.name!==x.name&&m.remain>0;});
     if(x.fire>5&&allies.length){
      var ddmg=Math.round(x.fire*(x.side==='自軍'?scales.own*fracOwn:scales.enemy*fracEnemy));
      var tgt=allies[Math.floor(hash01(x.side+'|div|'+x.name+'|'+t2)*allies.length)];
      var dloss=Math.min(tgt.remain,ddmg);
      if(dloss>=1){tgt.remain-=dloss;tgt.taken+=dloss;x.dmgTroops+=dloss;
       x.effects.push({kind:'loss',side:x.side,name:tgt.name,delta:dloss,remain:tgt.remain});}
     }
     if((own[0]&&own[0].remain<=0)||(enemy[0]&&enemy[0].remain<=0))routedMid2=true;
     return;
    }
    if(x.inactive)return;
    if(x.fire>5&&foe.length){
     var dmg=x.fire*(x.side==='自軍'?scales.own*fracOwn:scales.enemy*fracEnemy);
     if(x.what==='通常攻撃')dmg=Math.min(dmg,
      normalCapFor(x.side,x,actor?actor.remain:START_TROOPS));
     var foeAlive=foe.filter(function(m){return m.remain>0;});
     var foeTargets=(x.what==='通常攻撃'||(x.tgFire||1)<=1)
      ?(foeAlive.length?[foeAlive[Math.floor(hash01(x.side+'|single|'+x.name+'|'+x.what+'|'+t2)*foeAlive.length)]]:[])
      :foe;
     var alloc=allocInt(Math.round(dmg),foeTargets.map(function(m){return m.weight;}));
     foeTargets.forEach(function(m,i){
      var loss=Math.min(m.remain,alloc[i]);
      if(loss>=1){m.remain-=loss;m.taken+=loss;x.dmgTroops+=loss;
       x.effects.push({kind:'loss',side:foeLabel,name:m.name,delta:loss,remain:m.remain});}
     });
     if(actor)actor.kills+=x.dmgTroops;
    }
    if((own[0]&&own[0].remain<=0)||(enemy[0]&&enemy[0].remain<=0)){routedMid2=true;return;}
    if(x.heal>5&&mine.length){
     var heal=x.heal*(x.side==='自軍'?scales.own*fracOwn:scales.enemy*fracEnemy)*0.5;
     var missing=mine.map(function(m,i){
      /* 自回復のみの戦法は保持者本人だけへ（鬼美濃等、2026-12-25 J指摘） */
      if(x.tgHealSelf&&(typeof x.slotIdx==='number'?i!==x.slotIdx:m.name!==x.name))return 0;
      if(x.tgHealExcludeSelf&&(typeof x.slotIdx==='number'?i===x.slotIdx:m.name===x.name))return 0;
      return m.remain>0?Math.max(0,START_TROOPS-m.remain):0;});
     var msum=missing.reduce(function(a,v){return a+v;},0);
     if(msum<=0){
      x.effects.push({kind:'healFull',side:x.side,name:x.name,delta:0,remain:actor?actor.remain:START_TROOPS});
     }else{
      var halloc=allocInt(Math.min(Math.round(heal),msum),missing);
      mine.forEach(function(m,i){
       var gain=Math.min(missing[i],halloc[i]);
       if(gain>=1){m.remain+=gain;x.healTroops+=gain;
        x.effects.push({kind:'heal',side:x.side,name:m.name,delta:gain,remain:m.remain});}
      });
      if(actor)actor.rescue+=x.healTroops;
      if(x.healTroops<=0)
       x.effects.push({kind:'healFull',side:x.side,name:x.name,delta:0,remain:actor?actor.remain:START_TROOPS});
     }
    }
   });
   endTurn(t2,routedMid2);
   if(routedMid2||(own[0]&&own[0].remain<=0)||(enemy[0]&&enemy[0].remain<=0)){
    ended2=true;if(endedTurn2<0)endedTurn2=t2;}
  }
  return {own:own,enemy:enemy,turnRemain:turnRemain,rep:false,endedTurn:endedTurn2};
 }
 var wrap=document.createElement('div');wrap.id='sim-battlelog';
 wrap.innerHTML='<div class="bl-tabs" role="tablist">'
  +'<button type="button" role="tab" data-bl-tab="result" class="on" aria-selected="true">対戦結果</button>'
  +'<button type="button" role="tab" data-bl-tab="detail" aria-selected="false">判定詳細</button></div>'
  +'<div class="bl-pane" data-bl-pane="result"><div id="bl-banner"></div><div id="bl-log"></div><div id="bl-foot"></div></div>'
  +'<div class="bl-pane" data-bl-pane="detail" hidden></div>';
 var grid=document.getElementById('sim-grid');
 if(grid&&grid.parentNode)grid.parentNode.insertBefore(wrap,grid.nextSibling);
 else res.parentNode.insertBefore(wrap,res);
 var resultPane=wrap.querySelector('[data-bl-pane="result"]');
 var detailPane=wrap.querySelector('[data-bl-pane="detail"]');
 var foot=wrap.querySelector('#bl-foot');
 wrap.querySelectorAll('[data-bl-tab]').forEach(function(b){
  b.addEventListener('click',function(){
   wrap.querySelectorAll('[data-bl-tab]').forEach(function(x){
    var on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-selected',on?'true':'false');});
   resultPane.hidden=b.getAttribute('data-bl-tab')!=='result';
   detailPane.hidden=b.getAttribute('data-bl-tab')!=='detail';
  });
 });
 /* 既存パネルをタブ内へ移す（中身・イベントはそのまま）。他スクリプトが位置を戻そうとしてもここで再配置する。 */
 function organize(){
  var parent=wrap.parentNode;if(!parent)return;
  var matchup=document.querySelector('.sim-matchup');
  if(matchup&&matchup.parentNode===parent&&matchup.nextElementSibling!==wrap)
   parent.insertBefore(matchup,wrap);
  ['sim-result','sim-perwarlord','sim-ev-detail','upg-sim-panel','upg-disclose-panel','sim-matchup-result'].forEach(function(id){
   var el=document.getElementById(id);
   if(el&&el.parentNode!==detailPane)detailPane.appendChild(el);
  });
  ['anti-meta-panel','sim-next'].forEach(function(id){
   var el=document.getElementById(id);
   if(el&&el.parentNode!==foot)foot.appendChild(el);
  });
  var extra=document.getElementById('sim-extra-panel');
  if(extra&&matchup&&!matchup.contains(extra))matchup.appendChild(extra);
 }
 function imgOf(name){
  var list=window.__BUSHO_DATA||[];
  for(var i=0;i<list.length;i++){if(list[i].name===name)return list[i].img||'';}
  return '';
 }
 function turnLines(list,side){
  /* 戦法寄与を準備ターン以降へ配分。合計は武将別与ダメ・回復へそろえる推定。 */
  var turns=[[],[],[],[],[],[],[],[]];
  /* 常時発動率上昇（一行三昧+14・会盟の陣+13・独立独歩等）と
     甲斐弓騎兵（配置順一番目の能動1件、準備+12/通常+8）を
     代表1戦の発動判定へ反映する。従来は合算表示（基礎35+26→61%）
     だけ出て判定は基礎35%のままで、表示と判定が食い違っていた
     （2026-12-27 J指摘）。tc.rateは基礎値のまま残し、判定専用の
     実効発動率を別に持つ（合算表示の二重加算防止）。 */
  var rateBoost={},rateBoostSrc={};
  function addRateBoost(k,src,up){rateBoost[k]=(rateBoost[k]||0)+up;
   rateBoostSrc[k]=rateBoostSrc[k]||[];
   var ex=rateBoostSrc[k].filter(function(r){return r.src===src;})[0];
   if(ex)ex.up+=up;else rateBoostSrc[k].push({src:src,up:up});}
  (list||[]).forEach(function(holder){
   (holder.tacs||[]).forEach(function(src){
    if(src.invalid||src.dupInvalid)return;
    if(src.name==='甲斐弓騎兵'){
     var firstActive=null,firstHolder=null;
     (list||[]).forEach(function(m){
      if(firstActive)return;
      (m.tacs||[]).forEach(function(tc){
       if(!firstActive&&/能動/.test(tacType(tc.cls))&&!tc.invalid&&!tc.dupInvalid){
        firstActive=tc;firstHolder=m.name;}});});
     if(firstActive){
      var fk=firstHolder+'|'+firstActive.name;
      addRateBoost(fk,'甲斐弓騎兵',(firstActive.prep||0)>0?12:8);}
     return;
    }
    (src.effectSpec||src.supportSpec||[]).forEach(function(sp){
     if(!sp.staticSupport||sp.kind!=='buff'||sp.targetSide!=='own')return;
     var rm=String(sp.label||'').match(/発動率(\d+(?:\.\d+)?)%上昇$/);
     if(!rm)return;
     var label=String(sp.label||'');
     (holder.tacs||[]).forEach(function(tc){
      if(tc.name===src.name||tc.invalid||tc.dupInvalid)return;
      var ok;
      if(/^突撃/.test(label))ok=/突撃/.test(tacType(tc.cls));
      else if(/^固有以外の能動/.test(label))ok=/能動/.test(tacType(tc.cls))&&tc.kind!=='固有';
      else if(/^固有準備能動/.test(label))ok=tc.kind==='固有'&&/能動/.test(tacType(tc.cls))&&(tc.prep||0)>0;
      else if(/^固有/.test(label))ok=tc.kind==='固有'&&isActiveTac(tc.cls);
      else if(/^準備/.test(label))ok=(tc.prep||0)>0&&isActiveTac(tc.cls);
      else if(/^能動/.test(label))ok=/能動/.test(tacType(tc.cls));
      else ok=isActiveTac(tc.cls);
      if(!ok)return;
      var k=holder.name+'|'+tc.name;
      addRateBoost(k,src.name,parseFloat(rm[1]));
     });
    });
   });
  });
  (list||[]).forEach(function(p,pi){
   var pIdx=(typeof p.slotIdx==='number'?p.slotIdx:pi);
   var tacFire=(p.tacs||[]).reduce(function(a,t){return a+(t.fire||0);},0);
   var tacHeal=(p.tacs||[]).reduce(function(a,t){return a+(t.heal||0);},0);
   var fireScale=p.agg&&p.agg.fire? p.v.fire/p.agg.fire:0;
   var healScale=p.agg&&p.agg.heal? p.v.heal/p.agg.heal:0;
   var base=(p.baseFire||0)*fireScale;
   /* 受動・発動率100%の常時連撃（東国無双の麗）は毎ターン通常攻撃2回。
      通常攻撃イベントは1件だけ生成し、rengeki フラグで描画側が
      1回目＋連撃（2回目）へ分割する。イベントを2件生成すると
      各イベントがさらに分割され1ターン4回表示になる
      （2026-12-27 総当たり＋ミラー監査で確定）。 */
   var permRen=(p.tacs||[]).filter(function(tc){
    return tc.rate>=100&&/受動/.test(tc.cls||'')
     &&(tc.effectSpec||tc.supportSpec||[]).some(function(sp){
      return /連撃2回付与（戦闘中）/.test(sp.label||'');});})[0];
   var normalFire=base+(permRen?(permRen.fire||0)*fireScale:0);
   for(var t=0;t<8;t++){
    if(normalFire>10)turns[t].push({side:side,name:p.name,slotIdx:pIdx,what:'通常攻撃',cls:'',fire:normalFire/8,heal:0,rate:100,tgFire:1,tgHeal:1,speed:(p.stats||{})['速度']||0,effSpeed:(p.stats||{})['速度']||0,rengeki:!!permRen,rengekiTactic:permRen?permRen.name:null});
   }
   (p.tacs||[]).forEach(function(tc){
    var prep=Math.min(7,tc.prep||0),w=[],sum=0;
    var effRate=Math.min(100,(tc.rate||0)+(rateBoost[p.name+'|'+tc.name]||0));
    /* 累積発動率（冷徹無情・融通自在）: 合算表示だけでなく判定率へも
       ターン別の累積分を入れる。冷徹は自身、融通は友軍単体（代表では
       能動戦法を持つ最初の友軍）へ、2ターン持続・最大2回で近似する。 */
    var cumRateArr=null;
    (list||[]).forEach(function(holder,hi){
     (holder.tacs||[]).forEach(function(src){
      if(src.name!=='冷徹無情'&&src.name!=='融通自在')return;
      var per=src.name==='冷徹無情'?10:12;
      var targetOk=src.name==='冷徹無情'?holder.name===p.name
       :(holder.name!==p.name&&pi===(list||[]).findIndex(function(m,mi){
          return mi!==hi&&(m.tacs||[]).some(function(q){return /能動/.test(tacType(q.cls));});}));
      if(!targetOk||!/能動/.test(tacType(tc.cls)))return;
      cumRateArr=cumRateArr||[0,0,0,0,0,0,0,0];
      for(var rt2=0;rt2<8;rt2++)
       cumRateArr[rt2]=Math.min(100,effRate+per*Math.min(2,Math.floor(rt2/2)));
     });
    });
    var seq=activationSequence(side,p.name,tc.name,tc.cls,cumRateArr||effRate,prep,
     tc.cooldown||0,tc.rateDecay||0,tc.rateDecayMax||0);
    /* 指揮・発動率30%（樽俎折衝）等、常時分類でも発動率が100未満なら
       ターンごとに発動判定する。条件発動の指揮は表示ラベルで明示する。 */
    if(isStaticTac(tc.cls)&&tc.rate&&tc.rate<100){
     seq=seq.map(function(v,t4){
      return hash01(side+'|'+p.name+'|'+tc.name+'|'+t4)<tc.rate/100?'on':'off';});
    }
    var expAct=expectedActivations(effRate,prep,tc.cooldown||0,
     tc.rateDecay||0,tc.rateDecayMax||0);
    var actBoost=expAct>0?Math.max(1,8*Math.min(100,effRate||35)/100/expAct):1;
    for(var t2=0;t2<8;t2++){
     var v=t2<prep?0:1+(tc.dot>0?(t2-prep)*0.35:0);
     if(typeof tc.fromTurn==='number'&&t2<tc.fromTurn)v=0;
     if(typeof tc.untilTurn==='number'&&t2>tc.untilTurn)v=0;
     if(tc.turnList&&tc.turnList.indexOf(t2)<0)v=0;
     if(tc.parity===1&&t2%2!==0)v=0;
     if(tc.parity===2&&t2%2!==1)v=0;
     if(tc.periodic&&t2%tc.periodic!==0)v=0;
     w.push(v);sum+=v;
    }
    if(!sum)return;
    for(var t3=0;t3<8;t3++){
     if(seq[t3]==='prep'){turns[t3].push({side:side,name:p.name,slotIdx:pIdx,what:tc.name,cls:tc.cls||'',fire:0,heal:0,rate:tc.rate||0,rateUpLines:(rateBoostSrc[p.name+'|'+tc.name]||[]).slice(),tgFire:tc.tgFire||1,tgHeal:tc.tgHeal||1,speed:(p.stats||{})['速度']||0,prepPhase:true});continue;}
     /* 能動・突撃は配分重み0のターンでも判定行を生成する
        （毎ターン発動／不発／発動準備を1行表示、2026-12-27 J指摘） */
     if(!w[t3]&&seq[t3]!=='cooldown'&&!isActiveTac(tc.cls))continue;
     /* 剣圧（公方之太刀）は付与のみで即時ダメージが無いため、
        義輝ブロックへ兵損配分を付けない。反撃は敵の通常攻撃時の
        イベント行で表示する（2026-12-23 J指摘）。 */
     /* 指揮・受動・兵種・陣形の常時効果は開始前適用のため、その行へ
        兵損を付けると戦法ダメージに見える。継続ダメージ（dot）を持つ
        もの以外は兵損配分を付けず、総量は能動・通常攻撃側へ寄せる。 */
     /* 常時戦法でもダメージ率を持つもの（風林火山の林・火等）は
        発生源を明記できる配分先として火力寄与を残す */
     var specs=tc.effectSpec||tc.supportSpec||[];
     /* 常時戦法へ兵損配分を付けるのは、ダメージ効果そのものが
        そのターンに発生するもの（風林火山の林・火等）だけ。
        大太刀力士隊（反撃）・三河魂・警戒周到等の付与行へ
        兵損が付くと発生源不明の損失行に見える（2026-12-26 J指摘）。 */
     var staticDmgNow=specs.some(function(sp){
      return /(計略|兵刃)ダメージ\d+%/.test(sp.label||'')
       &&(!sp.turnList||sp.turnList.indexOf(t3)>=0);});
     var f=(tc===permRen||tc.counterOnly
      ||(tc.name==='風林火山'&&(t3<2||t3>5))
      ||(isStaticTac(tc.cls)&&!(tc.dot>0)&&!staticDmgNow)?0:(tc.fire||0)*fireScale*w[t3]/sum),h=(tc.heal||0)*healScale*w[t3]/sum;
     var specNow=specs.some(function(sp){
      if(t3<(sp.minTurn||0))return false;
      if(typeof sp.maxTurn==='number'&&t3>sp.maxTurn)return false;
      if(sp.turnList&&sp.turnList.indexOf(t3)<0)return false;
      if(sp.parity===1&&t3%2!==0)return false;
      if(sp.parity===2&&t3%2!==1)return false;
      if(sp.periodic&&t3%sp.periodic!==0)return false;
      if(sp.staticSupport&&t3>(sp.minTurn||0))return false;
      return true;});
     /* 能動・突撃は寄与推定が小さくても毎ターン行を出し、発動／不発を記載する。
        行が無いと合戦結果の発動回数からも消えて不具合に見える。
        指揮・受動・兵種・陣形の常時効果は開始前に適用済みのため、
        毎ターンの兵損・回復が無い支援のみの戦法は初回ターンだけ出す
        （毎ターン発動しているように見える表示の是正）。剣圧付与も
        ターン1だけ出す。 */
     var staticOnly=isStaticTac(tc.cls)&&f<=5&&h<=5&&(tc.ctrl||0)<=5;
     if(tc.counterOnly?true
      :staticOnly?(t3===0||specNow)
      :(f>5||h>5||(tc.ctrl||0)>5||(tc.support||0)>5||(tc.def||0)>5||specNow||isActiveTac(tc.cls))){
      var renSpec=specs.filter(function(sp){return /^連動攻撃/.test(sp.label||'');})[0];
      turns[t3].push({side:side,name:p.name,slotIdx:pIdx,what:tc.name,cls:tc.cls||'',fire:f,heal:h,ctrl:tc.ctrl||0,def:tc.def||0,support:tc.support||0,effectSpec:specs,supportSpec:specs,rate:tc.rate||0,tgFire:renSpec?(renSpec.count||2):(tc.tgFire||1),tgHeal:tc.tgHeal||1,tgPick:tc.tgPick||'',tgHealSelf:tc.tgHealSelf||0,tgHealExcludeSelf:tc.tgHealExcludeSelf||0,conditional:!!tc.conditional,counterOnly:!!tc.counterOnly,dmgPct:tc.dmgPct||0,dmgKind:tc.dmgKind||'',poolSpec:tc.poolSpec||[],healPct:tc.healPct||0,dmgParts:tc.dmgParts||null,dmgTargetMode:tc.dmgTargetMode||null,dmgCondPct:tc.dmgCondPct||0,dmgAttrShift:tc.dmgAttrShift||null,dmgLeaderExtra:tc.dmgLeaderExtra||null,cooldown:tc.cooldown||0,speed:(p.stats||{})['速度']||0,effSpeed:(p.stats||{})['速度']||0,actBoost:actBoost,
       prep:prep,prepCompleted:seq[t3]==='on'&&t3>0&&seq[t3-1]==='prep',cooldownPhase:seq[t3]==='cooldown',rateUpLines:(rateBoostSrc[p.name+'|'+tc.name]||[]).slice(),
       inactive:seq[t3]!=='on'});
     }
    }
   });
   void tacFire;void tacHeal;
  });
  return turns;
 }
 /* 戦闘ログ表記ルール（正本: tools/BATTLELOG_RULES.md、2026-12-27 J指示で最適化）
    1) 武将名の色は所属で統一: 自軍=青(bl-own)・相手軍=赤(bl-enemy)。
       攻撃側・対象側・付与元・発生源・肩代わり・反撃者の全役割で同じ。
       同名武将が両軍にいる場合も色で区別する（対象側の色を継承させない）。
    2) 対象選定の副ラベルは選定基準＋対象名（例: 武勇最高値 武田信玄）。
       「味方」「敵」等の曖昧表記は使わない。
    3) 実ゲーム文型・対象・順序・数値・発生源を明示する。回復は兵数部分のみ緑。
    4) 能動・突撃は毎ターン判定行（発動/確率により不発/発動準備/
       再発動不可で不発/制御で不発）を出す。
    5) 継続ダメージは単一状態文型＋付与元戦法と付与ターンを明示する。
    6) 兵刃/計略部品は部品ごとに行分離し種別・率の副ラベルを付ける。
    7) 発動率上昇は対象戦法ごとに合算し基礎+上昇=合算を表示する。
    違反は tools/battlelog_rules_test.js と総当たり監査で機械検出する。 */
 /* 実ゲーム戦報の文法: 合戦開始＋ターン別タブ、武将別ブロック（顔・[名前]色分け・戦法チップ・発動行）。
    チップのランク文字はデータが無いため分類（能動・指揮等）を出す。捏造しない。 */
 var logTab='start';
 function kindOf(x){
  if(x.what==='通常攻撃')return 'normal';
  if(isStaticTac(x.cls))return 'buff';
  if((x.ctrl||0)>5&&(x.fire||0)<(x.ctrl||0))return 'ctrl';
  if((x.heal||0)>5&&(x.heal||0)>=(x.fire||0))return 'heal';
  if(/突撃/.test(x.cls||''))return 'assault';
  return 'fire';
 }
 /* 実ゲームの左ラベルはランク＋戦法名（S理非曲直・A一刀両断・
    A通常攻撃）。A戦法56種（data/senpo.json categories正本）以外はS。 */
 var A_TACTICS={'大器の萌芽':1,'破天の轟':1,'家中整序':1,'南蛮渡来':1,'奇策縦横':1,'闇討ち':1,'一上一下':1,'一触即発':1,'一刀両断':1,'一念乱志':1,'一六勝負':1,'援護射撃':1,'回山倒海':1,'岐阜侍従':1,'鬼玄蕃':1,'休養':1,'弓調馬服':1,'警戒周到':1,'攻守兼備':1,'甲州流軍学':1,'参謀の助言':1,'秋水一色':1,'生死一顧':1,'先陣の勇':1,'先制先登':1,'全力戦闘':1,'槍の鈴':1,'槍弾正':1,'奪気':1,'忠勤励行':1,'敵陣攪乱':1,'鉄砲猛撃':1,'殿軍奮戦':1,'百錬成鋼':1,'不意打ち':1,'腹中鱗甲':1,'奮戦':1,'矢石飛交':1,'有備無患':1,'融通自在':1,'妖怪退治':1,'祓除':1,'驍勇善戦':1,'捨て身の義':1,'懐柔':1,'後方支援':1,'覇王の右筆':1,'荒切':1,'魚目混珠':1,'鈴鳴り':1,'岡山口奮迅':1,'薫兜赴義':1,'五龍城忠弓':1,'梅雪縦横':1,'一鉄之守':1,'犬山離弦':1};
 function chipOf(x){
  /* 実ゲーム原文（2027-01-01 J提示、正本第30節）: 指揮 公方之太刀 発動 */
  var rank=x.cls==='指揮'?'指揮':(A_TACTICS[x.what]?'A':'S');
  var chipWhat=x.what==='剣圧（反撃）'?'公方之太刀':x.what;
  /* 戦法名・ランクは発動側の色（自軍青・相手軍赤）。実ゲーム画像準拠。 */
  var sideCls=(x.dmgSide||x.side)==='自軍'?'bl-chip-own':'bl-chip-enemy';
  return '<span class="bl-chip '+sideCls+'"><i>'+rank+'</i>'+esc(chipWhat)+'</span>';
 }
 function warlordBlock(name,side,lines,turnIndex){
  var isLeaderBlock=lines.some(function(x){return x.slotIdx===0;});
  var src=imgOf(name);
  var img=src?'<img src="'+esc(src)+'" data-b64="'+esc(src)+'.b64" alt="'+esc(name)+'" width="30" height="30" loading="lazy" decoding="async">':'';
  var snap=(lines.filter(function(x){return x._snap;})[0]||{})._snap||null;
  /* このターン分（ブロック内の兵損・回復合計）。累計はターン開始時点の
     値のため、ターン1は全員0になる。そのままだと「与ダメがあるのに
     撃破数0」と読める（2026-12-25 J指摘）ため、累計の時点を明示し
     このターン分を併記する。 */
  /* 撃破数・救援は表示行の合計と一致させる（非表示行・反撃帰属の混入是正） */
  var blockLabel=side==='own'?'自軍':'相手軍';
  /* 常時効果（指揮・受動・兵種・陣形）の付与行はターン1でなく
     合戦開始ペインへ出す（2026-12-27是正）。ターン内の回復・兵損
     数値はターン内に残す。周期・条件発動の付与（staticGrant無し）は
     開始前適用ではないためターン内に残す。 */
  function movedGrant(x,e){
   return turnIndex===0&&isStaticTac(x.cls)&&e.staticGrant
    &&(e.kind==='buff'||e.kind==='debuff');}
  function rowVisible(x){
   if(x.afterEnd||x.dead)return false;
   /* 能動・突撃は不発でも判定行を必ず出す（2026-12-27 J指摘:
      不発行を隠すと発動したか分からず、継続ダメージの付与元も追えない） */
   if(isStaticTac(x.cls)&&!(x.effects||[]).some(function(e){
    return !movedGrant(x,e)&&(e.kind==='buff'||e.kind==='debuff'
     ||((e.kind==='loss'||e.kind==='heal'||e.kind==='healFull')&&(e.delta||0)>0));}))return false;
   return true;}
  var turnDealt=0,turnHeal=0;
  lines.forEach(function(x){
   if(!rowVisible(x))return;
   (x.effects||[]).forEach(function(e){
    if(e.kind==='loss'&&e.side!==blockLabel&&(x.dmgSide||x.side)===blockLabel)
     turnDealt+=e.delta||0;
    if(e.kind==='heal'&&e.side===blockLabel&&(x.side===blockLabel))
     turnHeal+=e.delta||0;});});
  var speedLines=lines.filter(function(x){return !x.extraLine&&!x.stateEffect&&x.name===name;});
  if(!speedLines.length)speedLines=lines.filter(function(x){return !x.extraLine&&x.name===name;});
  var speed=Math.max.apply(null,speedLines.map(function(x){return x.effSpeed||x.speed||0;}).concat([0]));
  var baseSpeed=Math.max.apply(null,speedLines.map(function(x){return x.speed||0;}).concat([0]));
  var seenDead=false;var seenCtrlBlock=false;var seenMahiFail=false;
  var hasActLine=lines.some(function(x){return !x.dead&&!x.stateEffect&&!x.afterEnd;});
  var rows=lines.map(function(x){
   if(x.dead&&x.stateEffect)return '';
   if(isStaticTac(x.cls)&&!x.dead&&!(x.effects||[]).some(function(e){
    return !movedGrant(x,e)&&(e.kind==='buff'||e.kind==='debuff'
     ||((e.kind==='loss'||e.kind==='heal'||e.kind==='healFull')&&(e.delta||0)>0));}))
    return '';
   if(x.dead){if(seenDead||hasActLine)return '';seenDead=true;}
   var act,actCls;
   if(x.dead){act='潰走';actCls='bl-act-off';}
   else if(x.prepPhase){act='発動準備';actCls='bl-act-prep';}
   else if(x.diverted){act='通常攻撃';actCls='bl-act-normal';}
   else if(x.what==='通常攻撃'&&!x.inactive){act='通常攻撃';actCls='bl-act-normal';}
   else if(x.inactive){
    /* 実ゲーム文型: 無策=能動戦法発動不可、封撃=通常攻撃不可、
       麻痺・威圧=行動不能、確率不発はその旨を明記する */
    act=x.blockedBy==='無策'?'能動戦法発動不可'
     :(x.blockedBy==='剣圧封撃'&&x.what==='通常攻撃')?'通常攻撃'
     :x.blockedBy==='封撃'?'通常攻撃不可'
     :(x.blockedBy==='麻痺'||x.blockedBy==='威圧')?'行動不能'
     :'確率により不発';
    actCls=(x.blockedBy==='剣圧封撃'&&x.what==='通常攻撃')
     ?'bl-act-normal':'bl-act-off';}
   else if(x.extraLine){
    act=x.extraLine==='counter'||x.extraLine==='counter2'?'反撃'
     :x.extraLine==='mikawaYobi'?'確率により不発':'発動';
    actCls=x.extraLine==='mikawaYobi'?'bl-act-off'
     :'bl-act-on '+((x.dmgSide||(side==='own'?'自軍':'相手軍'))==='自軍'?'bl-own':'bl-enemy');}
   else if(x.counterOnly){
    /* 公方之太刀は開始時に剣圧を付与するだけで即時ダメージは無い。
       2ターン目以降は付与済みであることと消費条件を明示する。 */
    act='発動';
    actCls='bl-act-on '+(side==='own'?'bl-own':'bl-enemy');}
   else if(isStaticTac(x.cls)){
    /* 回復を含む常時戦法は、回復が戦闘開始前発動と読めないようラベルを分ける。
       付与（統率上昇・回生付与等）は開始前、回復数値はターン内被ダメージ後。 */
    var hasHeal=(x.heal||0)>0||(x.effects||[]).some(function(e){return e.kind==='heal'||e.kind==='healFull';});
    act='発動';
    actCls='bl-act-on '+(side==='own'?'bl-own':'bl-enemy');}
   else if(/(継続ダメージ・常時効果)$/.test(x.what)){act=x.what;actCls='bl-act-on '+(side==='own'?'bl-own':'bl-enemy');}
   else{act='発動';actCls='bl-act-on '+(side==='own'?'bl-own':'bl-enemy');}
   /* 制御付与（封撃等）はダメージ判定の後に付くため兵損・回復行より
      後へ置く（付与行が兵損行より先に出る順序逆転の是正） */
   var effList=(x.dead?[]:(x.effects||[])).filter(function(e){
    if(x.inactive&&(e.kind==='loss'||e.kind==='heal'||e.kind==='healFull'))return false;
    return !e.omit&&!movedGrant(x,e);});
   effList=effList.filter(function(e){
     return !(e.kind==='debuff'&&/^(混乱|無策|封撃|麻痺|威圧|挑発|牽制|疲弊)/.test(e.text||''));})
    .concat(effList.filter(function(e){
     return e.kind==='debuff'&&/^(混乱|無策|封撃|麻痺|威圧|挑発|牽制|疲弊)/.test(e.text||'');}));
   /* 実ゲーム文型: 発動確率増加は対象能動戦法の判定前に毎ターン表示され、
      不発でも消えない（2026-12-27 J提示画像）。 */
   var rateHtml='';
   if(x.rateUpLines&&x.rateUpLines.length&&!x.dead&&!x.cooldownPhase){
    var cum=(typeof x.rate==='number'?x.rate:0);
    var whoCls=side==='own'?'bl-own':'bl-enemy';
    rateHtml=x.rateUpLines.map(function(r){
     cum=Math.min(100,cum+r.up);
     return '<div class="bl-log-eff"><span class="bl-eff-who '+whoCls+'">['+esc(name)+']</span>'
      +'<span class="bl-eff-delta '+whoCls+'">「'+esc(r.src)+'」による「能動戦法発動確率増加」効果を発動</span></div>'
      +'<div class="bl-log-eff"><span class="bl-eff-who '+whoCls+'">['+esc(name)+']</span>'
      +'<span class="bl-eff-delta '+whoCls+'">「'+esc(x.what)+'」発動確率「'+r.up.toFixed(2)+'%」'
      +'（'+cum.toFixed(2)+'%）上昇</span></div>';
    }).join('');
   }
   var eff=effList.map(function(e){
    /* 実ゲーム文型（NPC攻城ログ動画で確認）:
       バフ・デバフ「[対象]「戦法」による「効果」効果を発動」
       兵損「[対象]は兵力を563（19437）損失」（括弧内は残兵）
       回復「[対象]733（8857）兵力を回復」（括弧内は回復後の兵力） */
    var who='<span class="bl-eff-who bl-'+(e.side==='自軍'?'own':'enemy')+'">['+esc(e.name)+']</span>';
    /* 色分け（実ゲーム画像準拠）: 効果名・戦法名は付与側、兵損の数値・
       括弧内の残兵数は対象側（自軍青・相手軍赤）。
       回復は「回復量（回復後兵力）」の数値部分まで緑（2026-12-23 J指示）。
       武将名と「兵力を回復」の文は対象側の色のまま。 */
    var grantCls=(e.grantSide||x.side)==='自軍'?'bl-own':'bl-enemy';
    var targetCls=e.side==='自軍'?'bl-own':'bl-enemy';
    /* 武将名の色は所属で統一する（自軍=青・相手軍=赤）。攻撃側・付与元・
       発生源の名前が対象側の色を継承すると、同名武将編成時に区別できない
       （2026-12-27 J指摘: 嚢沙之計欄の自軍・松永久秀が赤表示）。 */
    var atkCls=(x.dmgSide||x.side)==='自軍'?'bl-own':'bl-enemy';
    var atkNameHtml='<span class="bl-eff-who '+atkCls+'">['
     +esc(x.actorName||x.name)+']</span>';
    function subHtml(label){return '';}
    var remainHtml=typeof e.remain==='number'
     ?'（'+fmt(e.remain)+'）':'';
    var healRemainHtml=typeof e.remain==='number'
     ?'（<span class="bl-heal-num">'+fmt(e.remain)+'</span>）':'';
    if(e.kind==='buff'||e.kind==='debuff'){
     /* 連動・常時効果は発生源戦法名と対象武将を必ず明記する
        （2026-12-25 J指示: 発生源を明記しないと、
        どの武将がどの戦法の連動効果を受けたかわからない） */
     if(/^連動攻撃/.test(e.text||''))return '';
     if(e.text==='三河武士-予備不発')
      return '<div class="bl-log-eff">'+who
       +'<span class="bl-eff-delta '+grantCls+'">['
       +esc(x._yobiHolder||'')+']の「三河武士」'
       +'効果が確率により不発</span></div>';
     var renGrantM=String(e.text||'').match(/^連撃(\d+(?:\.\d+)?%|\d+回)?付与(（[^）]+）)?$/);
     if(renGrantM)
      return '<div class="bl-log-eff">'+who+'<span class="bl-eff-delta '+grantCls+'">'
       +((e.tactic||(x.what!=='通常攻撃'?x.what:''))?'「'+esc(e.tactic||x.what)+'」による':'')
       +'「<span class="bl-eff-name">連撃'
       +'</span>」効果付与済み</span></div>';
     var tgm=String(e.text||'').match(/鉄壁(\d+(?:\.\d+)?)%・(\d+)回分付与/);
     if(tgm)return '<div class="bl-log-eff">'+who+'<span class="bl-eff-delta '+grantCls+'">'
      +'「<span class="bl-eff-name">鉄壁('+tgm[2]+')</span>」効果付与済み</span></div>';
     if(e.rateUp){
      var ru=e.rateUp,ruTxt='（＋'+ru.up+'%）';
      return '<div class="bl-log-eff">'+who+'<span class="bl-eff-delta '+grantCls+'">'
       +'『<span class="bl-eff-name">「'+esc(ru.tac)+'」発動確率上昇'+ruTxt
       +'</span>』効果付与済み</span></div>';}
     var grm=String(e.text||'').match(/発動率(\d+(?:\.\d+)?)%上昇(?:（\d+ターン）)?$/);
     if(grm&&e.tactic)
      return '<div class="bl-log-eff">'+who+'<span class="bl-eff-delta '+grantCls+'">'
       +'『<span class="bl-eff-name">「'+esc(e.tactic)+'」発動確率上昇（＋'+grm[1]
       +'%）</span>』効果付与済み</span></div>';
     if(e.kind==='buff'){
      var bt=String(e.text||'強化付与').replace(/^大将技：/,'')
       /* スタック系残数は半角括弧へ統一（鉄壁(2)・剣圧(3)等） */
       .replace(/(鉄壁|剣圧|密報|無刀勢)（(\d+)）/g,'$1($2)')
       .replace(/^援護（.*）$/,'援護')
       .replace(/（[^）]*(?:累計|減衰|ターン目)[^）]*）/g,'').replace(/（\d+ターン）/g,'')
       .replace(/（毎ターン[^）]*）/g,'').replace(/（対象が[^）]*）/g,'').replace(/（戦闘中）/g,'')
       .replace(/・最大到達/g,'')
       .replace(/^(.+?)(\d+(?:\.\d+)?)%低下$/,'$1が$2%減少')
       .replace(/^(.+?)(\d+(?:\.\d+)?)%上昇$/,'$1が$2%増加')
       .replace(/^(.+?)(\d+(?:\.\d+)?)上昇$/,'$1が$2増加')
       .replace(/^(.+?)(\d+(?:\.\d+)?)低下$/,'$1が$2減少');
      if(/カウンタ|予約|溜め|蓄積|弾丸|リセット|全消費|獲得（残|装填/.test(bt))return '';
      return '<div class="bl-log-eff">'+who+'<span class="bl-eff-delta '+grantCls+'">'
       +'『<span class="bl-eff-name">'+esc(bt)+'</span>』効果付与済み</span></div>';}
     if(e.negatedByInsight){
      var negM=String(e.text||'').match(/^(混乱|無策|封撃|麻痺|威圧|挑発|牽制|疲弊)/);
      var negName=negM?negM[1]:String(e.text||'弱体').replace(/付与.*$/,'');
      return '<div class="bl-log-eff">'+who+'<span class="bl-eff-delta '+targetCls+'">'
       +'『<span class="bl-eff-name">'+esc(negName)+'</span>』効果は洞察で無効化</span></div>';}
     var ctrlM=String(e.text||'').match(/^(混乱|無策|封撃|麻痺|威圧|挑発|牽制|疲弊)付与/);
     if(ctrlM)return '<div class="bl-log-eff">'+who+'<span class="bl-eff-delta '+targetCls+'">'
      +'『<span class="bl-eff-name">'+ctrlM[1]+'</span>』効果付与済み</span></div>';
     var dotGrant='';
     return '<div class="bl-log-eff">'+who+'<span class="bl-eff-delta '+grantCls+'">'
      +(e.tactic?'「'+esc(e.tactic)+'」による':'')
      +'「'+esc(String(e.text||'弱体付与')
        .replace(/（[^）]*(?:累計|減衰|ターン目)[^）]*）/g,'').replace(/（\d+ターン）/g,'')
        .replace(/（毎ターン[^）]*）/g,'').replace(/（対象が[^）]*）/g,'').replace(/（戦闘中）/g,'')
        .replace(/^(.+?)(\d+(?:\.\d+)?)吸収$/,'$1が$2減少')
        .replace(/^(.+?)(\d+(?:\.\d+)?)%低下$/,'$1が$2%減少')
        .replace(/^(.+?)(\d+(?:\.\d+)?)低下$/,'$1が$2減少'))+'」効果を発動</span>'+dotGrant+'</div>';}
    if(e.kind==='healFull'){
     if(e.delta>0)return ''; /* 超過分は回復量に数えず表示もしない */
     return '<div class="bl-log-eff">'+who+'<span class="bl-eff-delta '+targetCls+'">'
      +'<span class="bl-heal-num">0</span>'
      +healRemainHtml+'兵力を回復</span></div>';}
    if(e.kind==='loss'&&e.teppeki)
     return '<div class="bl-log-eff">'
      +who+'<span class="bl-eff-delta '+targetCls+'">「'
      +esc(e.teppeki.tactic)+'」による「<span class="bl-eff-name">鉄壁('+e.teppeki.before
      +')</span>」効果を発動</span></div>'
      +'<div class="bl-log-eff">'+who+'<span class="bl-eff-delta '+targetCls
      +'">は兵力を<span class="bl-loss-num">0'
      +remainHtml+'</span>損失</span></div>'
      +(e.teppeki.left<=0?'<div class="bl-log-eff">'+who
       +'<span class="bl-eff-delta '+targetCls+'">「<span class="bl-eff-name">鉄壁(0)</span>」効果が消失</span></div>':'');
    if(e.kind==='loss'){
     var actorCls=(x.dmgSide||x.side)==='自軍'?'bl-own':'bl-enemy';
     if(x.what==='電光雷轟'&&!(x._raimeiShownSets||{})[e.raimeiSet||0]){
      x._raimeiShownSets=x._raimeiShownSets||{};
      x._raimeiShownSets[e.raimeiSet||0]=true;
      return '<div class="bl-log-eff">'+who+'<span class="bl-eff-delta '+targetCls
       +'">すでに「麻痺」状態</span></div>'
       +'<div class="bl-log-eff">'+who+'<span class="bl-eff-delta '+targetCls+'">'
       +'は<span class="'+actorCls+'">['+esc(x.actorName||x.name)
       +']</span>の「電光雷轟-雷鳴」のダメージにより、兵力'
       +'<span class="bl-loss-num">'+fmt(e.delta)+remainHtml+'</span>損失</span></div>';}
     return (e.teppekiFail?'<div class="bl-log-eff">'+who
       +'<span class="bl-eff-delta '+targetCls+'">「'+esc(e.teppekiFail.tactic)
       +'」による「<span class="bl-eff-name">鉄壁('+e.teppekiFail.before
       +')</span>」効果が確率により不発</span></div>'
       +'<div class="bl-log-eff">'+who+'<span class="bl-eff-delta '+targetCls
       +'">「<span class="bl-eff-name">鉄壁(0)</span>」効果が消失</span></div>':'')
      +'<div class="bl-log-eff">'+who+'<span class="bl-eff-delta '+targetCls+'">'
      +(x.extraLine==='dot'?'は「'+esc(String(x.what).replace(/による継続ダメージ$/,''))+'」により、兵力'
        :x.what==='通常攻撃'?'は兵力を'
        :x.what==='剣圧（反撃）'
         /* 実ゲーム動画（正本第31節）: [対象]は[足利義輝]の「公方之太刀」の「剣圧」により、兵力X（残兵）損失 */
         ?'は<span class="'+actorCls+'">['+esc(x.actorName||x.name)+']</span>の「公方之太刀」の「剣圧」により、兵力'
        :'は<span class="'+actorCls+'">['+esc(x.actorName||x.name)+']</span>の「'
         +esc(x.what==='電光雷轟'?'電光雷轟-雷鳴':x.what)+'」のダメージにより、兵力')
      +'<span class="bl-loss-num">'+fmt(e.delta)+remainHtml+'</span>損失</span></div>';}
    if(!(e.delta>0))return '';
    return '<div class="bl-log-eff">'+who
     +'<span class="bl-eff-delta '+targetCls+'">'
     +(x.what&&x.what!=='通常攻撃'?'は『'+esc(x.what)+'』により、':'')
     +'<span class="bl-heal-num">'+fmt(e.delta)+'</span>'
     +healRemainHtml+'兵力を回復</span>'
     +'</div>';
   }).join('');
   if(x.stateEffect){
    var parts=(x.stateParts&&x.stateParts.length?x.stateParts
     :[{text:x.stateEffect,grantSide:x.side}])
     .filter(function(pt){return !/継続中$|の効果[:：]|の効果が継続中|カウンタ|予約|溜め|蓄積|弾丸|装填/.test(pt.text||'');});
    if(!parts.length)return '';
    var partsHtml=parts.map(function(pt){
     /* 表記ルール1: 武将名は所属色（自軍青・相手軍赤）で統一する。
        状態文自体は発生源側の色でも、対象名・挑発先名を付与側の色へ
        継承させない（実配信照合で消失行の自軍名が赤・相手名が青）。 */
     var gCls=(pt.grantSide||(side==='own'?'自軍':'相手軍'))==='自軍'?'bl-own':'bl-enemy';
     var roster=(window.__simBattleData||{});
     var rawTxt=String(pt.text||'')
      .replace(/鉄壁\d+(?:\.\d+)?%・\d+回分/g,'鉄壁')
      .replace(/（[^）]*(?:累計|減衰|ターン目)[^）]*）/g,'').replace(/（\d+ターン）/g,'');
     var txt=esc(rawTxt).replace(/\[([^\]]+)\]/g,function(m,nm){
      var nmCls=gCls;
      if(nm===pt.targetName)nmCls=pt.targetSide==='自軍'?'bl-own':'bl-enemy';
      else if(nm===pt.grantName)nmCls=gCls;
      else if((roster.own||[]).some(function(q){return q.name===nm;})
       &&!(roster.enemy||[]).some(function(q){return q.name===nm;}))nmCls='bl-own';
      else if((roster.enemy||[]).some(function(q){return q.name===nm;})
       &&!(roster.own||[]).some(function(q){return q.name===nm;}))nmCls='bl-enemy';
      return '<span class="'+nmCls+'">['+nm+']</span>';});
     return '<span class="bl-state-eff '+gCls+'">'+txt+'</span>';
    }).join('<span class="bl-state-sep">／</span>');
    return '<div class="bl-log-row"><span class="bl-prep-label">準備期間</span>'+partsHtml+'</div>';}
   if(x.eventText)return '<div class="bl-log-row bl-event-row">'+x.eventText+'</div>';
   /* 制御判定の2行形式（2026-12-31 J正本・実ゲームスクショ）:
      [対象]「戦法」による「制御」効果を発動／[対象]結果行。
      麻痺・威圧は準備期間に1回だけ出し後続行は出さない。
      無策は能動戦法ごと、封撃は通常攻撃行に出す。 */
   var ctrlHtml='';
   var ctrlResult={'麻痺':'行動不能','威圧':'行動不能','無策':'能動戦法発動不可',
    '封撃':'通常攻撃不可','剣圧封撃':'通常攻撃不可'};
   /* 剣圧封撃は剣圧効果発動行＋通常攻撃項目行「通常攻撃不可」で示す
      （2027-01-01 J提示スクショ、正本第30節）。制御2行は重複のため出さない。 */
   if(x.inactive&&x.blockedBy&&x.blockedBy!=='剣圧封撃'&&ctrlResult[x.blockedBy]){
    if((x.blockedBy==='麻痺'||x.blockedBy==='威圧')&&seenCtrlBlock)return '';
    seenCtrlBlock=true;
    var cs=x.blockedSrc||{};
    var cState=x.blockedBy==='剣圧封撃'?'剣圧':x.blockedBy;
    var cTac=cs.tactic||(x.blockedBy==='剣圧封撃'?'公方之太刀':'');
    var whoCls2=side==='own'?'bl-own':'bl-enemy';
    var grantCls2=whoCls2; /* 制御効果名は対象側色（監査・既存規約） */
    ctrlHtml='<div class="bl-log-eff"><span class="bl-eff-who '+whoCls2+'">['+esc(name)+']</span>'
     +'<span class="bl-eff-delta '+grantCls2+'">'
     +(cTac?'「'+esc(cTac)+'」による':'')+'「'+esc(cState)+'」効果を発動</span></div>'
     +'<div class="bl-log-eff"><span class="bl-eff-who '+whoCls2+'">['+esc(name)+']</span>'
     +'<span class="bl-eff-delta '+whoCls2+'">'+ctrlResult[x.blockedBy]+'</span></div>';
    if(x.blockedBy==='麻痺'||x.blockedBy==='威圧')
     return '<div class="bl-log-row"><span class="bl-prep-label">準備期間</span>'
      +'<span class="bl-log-act bl-act-off">行動不能</span></div>'+ctrlHtml;
   }
   var mahiFailHtml='';
   if(x._mahiFail&&!seenMahiFail){seenMahiFail=true;
    var mfCls=side==='own'?'bl-own':'bl-enemy';
    mahiFailHtml='<div class="bl-log-row"><span class="bl-prep-label">準備期間</span>'
     +'<span class="bl-log-act bl-act-off">確率により不発</span></div>'
     +'<div class="bl-log-eff"><span class="bl-eff-who '+mfCls+'">['+esc(name)+']</span>'
     +'<span class="bl-eff-delta '+(mfCls==='bl-own'?'bl-enemy':'bl-own')+'">は['
     +esc(x._mahiFail.grantor)+']の「'+esc(x._mahiFail.tactic)
     +'」の「麻痺」効果が確率により不発</span></div>';}
   return mahiFailHtml+'<div class="bl-log-row"'+(x.actorName?' data-actor="'+esc(x.actorName)+'" data-actor-side="'+esc(x.dmgSide||x.side||'')+'"':'')+'>'+(x.prepEffect?'<span class="bl-prep-label">準備期間</span>':'')
    +(x.what==='通常攻撃'
      ?'<span class="bl-chip '+((x.dmgSide||x.side)==='自軍'?'bl-chip-own':'bl-chip-enemy')+'"><i>A</i>通常攻撃</span>'
      :/(継続ダメージ・常時効果)$/.test(x.what)?'':chipOf(x))
    +(x.what==='通常攻撃'&&!x.inactive&&x.rengeki
      ?'<span class="bl-log-act bl-act-on '
        +((x.dmgSide||x.side)==='自軍'?'bl-own':'bl-enemy')
        +'">['+esc(x.name)+']「'+esc(x.rengekiTactic||'連撃')+'」による「連撃」効果を発動</span>'
        +(x.diverted?'<span class="bl-log-act '+actCls+'">'+act+'</span>':'')
      :'<span class="bl-log-act '+actCls+'">'+act+'</span>')+'</div>'+rateHtml+ctrlHtml+eff;
  }).join('');
  var hpPct=snap?Math.max(0,Math.min(100,snap.remain/100)):0;
  return '<div class="bl-log-block bl-'+side+'"><div class="bl-log-head">'+img
   +'<div class="bl-card-main"><div class="bl-card-top">'
   +(isLeaderBlock?'<span class="bl-res-leader">大将</span>':'')
   +'<span class="bl-log-name">['+esc(name)+']</span><span class="bl-lv">Lv50</span></div>'
   +(snap?'<div class="bl-hpbar"><i style="width:'+hpPct+'%"></i></div>':'')
   +'</div>'
   +(snap?'<div class="bl-card-stats">'
     +'<div class="bl-stat"><span>兵力</span><b>'+fmt(snap.remain)+'</b></div>'
     +'<div class="bl-stat"><span>撃破数</span><b class="bl-num-fire">'+fmt(turnDealt)+'</b></div>'
     +'<div class="bl-stat"><span>救援</span><b class="bl-num-heal">'+fmt(turnHeal)+'</b></div></div>':'')
   +'</div>'
   +'<div class="bl-action-line"><span class="bl-'+side+'">['+esc(name)+']</span>'
   +'<span>行動開始</span><span class="bl-speed">速度 '+(speed?fmt(speed):'—')+'</span></div>'
   +rows+'</div>';
 }
 function turnPane(lines,enemyLines,hasEnemy,remain,turnIndex,events,eventMeta){
  var all=lines.concat(enemyLines).filter(function(x){return !x.afterEnd;});
  var tf=all.filter(function(x){return (x.dmgSide||x.side)==='自軍'&&!x.diverted;}).reduce(function(a,x){return a+(x.dmgTroops||0)-(x._tfExclude||0);},0);
  var ef=all.filter(function(x){return (x.dmgSide||x.side)==='相手軍'&&!x.diverted;}).reduce(function(a,x){return a+(x.dmgTroops||0)-(x._tfExclude||0);},0);
  /* 剣圧の阻止成功時は通常攻撃行を出さず、後続の突撃・乱舞も不発。
     反撃ダメージのみ発生する（2026-12-23 J指摘）。 */
  var preventedNames={},preventedKeys={};
  (events||[]).forEach(function(e,ei){
   var pm=e.match(/^\[([^\]]+)\]「通常攻撃」発動失敗/);
   if(!pm)return;
   var meta=(eventMeta||[])[ei];
   if(meta&&meta.side&&typeof meta.slot==='number'&&meta.slot>=0)
    preventedKeys[meta.side+'|'+meta.slot]=true;
   else preventedNames[pm[1]]=true;});
  if(Object.keys(preventedNames).length||Object.keys(preventedKeys).length){
   var nameSides={};
   all.forEach(function(x){nameSides[x.name]=nameSides[x.name]||{};
    nameSides[x.name][x.side]=true;});
   Object.keys(preventedNames).forEach(function(nm){
    if(nameSides[nm]&&Object.keys(nameSides[nm]).length>1)delete preventedNames[nm];});
   all=all.filter(function(x){
    var prevented=preventedKeys[x.side+'|'+x.slotIdx]||preventedNames[x.name];
    /* 阻止された通常攻撃も判定行として残す（ルール#6）。
       行ごと消すと反撃の発生源が追えず、判定行欠落に見える。 */
    if(prevented&&x.what==='通常攻撃'){
     x.inactive=true;x.blockedBy='剣圧封撃';x.effects=[];x.diverted=false;}
    if(prevented&&/突撃/.test(tacType(x.cls))
     &&x.extraLine!=='counterAssault'){
     x.inactive=true;x.blockedBy='剣圧封撃';x.effects=[];}
    return true;});
  }
  var groups={},order=[];
  /* イベント行だけのブロックでも大将印・配置を失わないよう、
     afterEndで除かれた行も含めて軍・武将名から配置を引く。 */
  var slotMap={};
  lines.concat(enemyLines).forEach(function(x){
   if(!x.extraLine&&!x.eventText&&typeof x.slotIdx==='number')
    slotMap[x.side+'|'+x.name]=x.slotIdx;});
  all.forEach(function(x){
   var k=x.side+'|'+x.name;
   if(!groups[k]){groups[k]={name:x.name,side:x.side==='自軍'?'own':'enemy',lines:[],total:0};order.push(groups[k]);}
   groups[k].lines.push(x);groups[k].total+=x.fire+x.heal;
  });
  /* 剣圧イベントはターン冒頭へまとめず、起きた武将のブロックへ付ける。
     付与は義輝ブロック、反撃・阻止・洞察・消失は対象（攻撃者）ブロック、
     枯渇ボーナス・大将技は義輝ブロック、与ダメージ低下は対象ブロック。
     色: 武将名と兵損数値は対象側、戦法名・効果名は付与側。 */
  var sideMap={};
  /* 同名ミラー: 両軍に同名がいる場合は軍を特定できないため
     sideMapへ入れず、イベント帰属の誤りを避ける（サーバーイベント
     文字列に軍情報が無い分は残件）。 */
  all.forEach(function(x){
   var sd=x.side==='自軍'?'own':'enemy';
   if(sideMap[x.name]&&sideMap[x.name]!==sd)sideMap[x.name]='both';
   else if(!sideMap[x.name])sideMap[x.name]=sd;
   (x.effects||[]).forEach(function(e){
    if(!e.name)return;
    var esd=e.side==='自軍'?'own':'enemy';
    if(sideMap[e.name]&&sideMap[e.name]!==esd)sideMap[e.name]='both';
    else if(!sideMap[e.name])sideMap[e.name]=esd;});});
  (events||[]).forEach(function(e,ei){
   var m=e.match(/^\[([^\]]+)\]/);if(!m)return;
   var meta=(eventMeta||[])[ei]||{};
   var target=m[1];
   var targetSide=meta.side?(meta.side==='自軍'?'own':'enemy')
    :(sideMap[target]==='both'?null:sideMap[target]);
   var isGrant=/「剣圧」効果付与済み/.test(e);
   var isYoshiSelf=target==='足利義輝';
   var grantSide=meta.grantSide?(meta.grantSide==='自軍'?'own':'enemy')
    :(isYoshiSelf?targetSide:(targetSide==='own'?'enemy':'own'));
   var blockName=isGrant||isYoshiSelf?'足利義輝':target;
   var blockSide=isGrant||isYoshiSelf?grantSide:targetSide;
   if(!blockSide)return;
   var key=(blockSide==='own'?'自軍':'相手軍')+'|'+blockName;
   if(!groups[key]){
    groups[key]={name:blockName,side:blockSide,lines:[],total:0};
    order.push(groups[key]);}
   var text=e;
   var bracketNo=0;
   var html=esc(text)
    .replace(/\[([^\]]+)\]/g,function(mm,nm){
     /* 同名ミラーでも色で区別する。サーバーの軍・配置メタデータを
        優先し、先頭名は帰属側、武門棟梁の2つ目（吸収対象）は相手側。 */
     var sd;
     if(meta.side||meta.grantSide)
      sd=bracketNo===0?(isGrant||isYoshiSelf?grantSide:targetSide)
       :(grantSide==='own'?'enemy':'own');
     else{
      sd=sideMap[nm];
      if(!sd||sd==='both')sd=(nm==='足利義輝'?grantSide:(targetSide||blockSide));}
     bracketNo++;
     return '<span class="bl-'+sd+'">['+nm+']</span>';})
    .replace(/「(公方之太刀|剣圧|与ダメージ低下)」/g,
     '<span class="bl-'+grantSide+'">「$1」</span>')
    .replace(/(剣圧|通常攻撃の与ダメージが[\d.]+%（[\d.]+%）増加|与ダメージが\d+%減少)/g,
     '<span class="bl-'+grantSide+'">$1</span>');
   var phase=isGrant?11:/通常攻撃ダメージ|武門棟梁|剣豪将軍|与ダメージが10%減少/.test(e)?12
    :/発動失敗|無効化|効果が消失/.test(e)?24
    :isYoshiSelf?31:33;
   groups[key].lines.push({side:blockSide==='own'?'自軍':'相手軍',name:blockName,
    /* meta.slotはイベント対象の配置で、付与集約後はブロック武将と
       一致しないため使わない。ブロック武将の配置はslotMapで引く。 */
    slotIdx:slotMap[key],
    what:'剣圧イベント',cls:'',fire:0,heal:0,speed:0,eventText:html,
    _phase:phase,seq:1000+ei,effects:[]});
  });
  order.sort(function(a,b){
   function actorSpeed(g){
    var ls=g.lines.filter(function(x){
     return !x.extraLine&&!x.eventText&&!x.stateEffect;});
    return Math.max.apply(null,ls.map(function(x){
     return x.effSpeed||x.speed||0;}).concat([0]));}
   return actorSpeed(b)-actorSpeed(a);});
  order.forEach(function(g){g.lines.sort(function(a,b){
   return linePhase(a)-linePhase(b)||(a.seq||0)-(b.seq||0);});});
  void tf;void ef;void hasEnemy;
  var orderHtml=order.length?'<div class="bl-turn-end">ターン'+(turnIndex+1)+'終了</div>'
   +'<div class="bl-order">'+order.map(function(g,i){
     var src=imgOf(g.name);
     return (i?'<span class="bl-order-arrow">›</span>':'')
      +'<span class="bl-order-item bl-order-'+g.side+'">'
      +(src?'<img src="'+esc(src)+'" data-b64="'+esc(src)+'.b64" alt="'+esc(g.name)+'" loading="lazy" decoding="async">':'')
      +'<b>'+(i+1)+'</b></span>';}).join('')+'</div>':'';
  return ''
   +(order.length?order.map(function(g){return warlordBlock(g.name,g.side,g.lines,turnIndex);}).join('')
     :'<div class="bl-note">このターンの発動はありません。</div>')
   +orderHtml
   +(remain&&remain.ended?'<div class="bl-note bl-end-note">大将潰走のため、この時点で戦闘終了。</div>':'');
 }
 function startPane(data,ownTurns,enemyTurns){
  /* 合戦開始は実ゲーム画像同様、見出しごとに1行の文書ログへ圧縮する。
     色: 見出しは控えめ、武将名は軍色（自軍青・相手軍赤）、戦法名は金、数値は白太字。 */
  var ownHeishu=(data.own[0]&&data.own[0].heishu)||'兵種未選択';
  var enemyHeishu=(data.enemy&&data.enemy[0]&&data.enemy[0].heishu)||'兵種未選択';
  function line(head,html,cls){
   return '<p class="bl-doc-line'+(cls?' '+cls:'')+'"><span class="bl-doc-head">'+esc(head)+'</span><span class="bl-doc-body">'+html+'</span></p>';
  }
  /* 常時効果の付与行（対象・効果量・発動率の基礎/上昇/合算）は
     ターン1行動ブロックでなく合戦開始へ集約する。 */
  function grantLines(turns,sideCls){
   var seen={},out=[],rateAgg={};
   /* 発動率上昇は付与元が複数でも対象戦法ごとに合算して1行で出す
      （2026-12-27 共有リンク解析: 一行三昧+14と甲斐弓騎兵+12が
       別行で49%/47%と表示され合算61%が見えなかった） */
   ((turns&&turns[0])||[]).forEach(function(x){
    if(!isStaticTac(x.cls)||x.inactive||x.blockedBy||x.afterEnd)return;
    (x.effects||[]).forEach(function(e){
     if(!e.staticGrant||e.omit||!e.rateUp)return;
     var k=e.name+'|'+e.rateUp.tac;
     if(!rateAgg[k])rateAgg[k]={name:e.name,side:e.side,tac:e.rateUp.tac,
      base:e.rateUp.base,up:0,src:[]};
     rateAgg[k].up+=e.rateUp.up;
     if(rateAgg[k].src.indexOf(x.what)<0)rateAgg[k].src.push(x.what);
    });
   });
   ((turns&&turns[0])||[]).forEach(function(x){
    if(!isStaticTac(x.cls)||x.inactive||x.blockedBy||x.afterEnd)return;
    (x.effects||[]).forEach(function(e){
     if(!e.staticGrant||e.omit||(e.kind!=='buff'&&e.kind!=='debuff'))return;
     var body;
     if(e.rateUp)return; /* 発動確率増加は実ゲーム同様ターン内の対象戦法判定前に表示 */
     if(false){
      var agg=rateAgg[e.name+'|'+e.rateUp.tac];
      var akey='rate|'+e.name+'|'+e.rateUp.tac;
      if(seen[akey])return;seen[akey]=true;
      body='「'+esc(agg.tac)+'」発動確率上昇'
       +(typeof agg.base==='number'
        ?'（基礎'+agg.base+'%＋'+agg.up+'%→'+Math.min(100,agg.base+agg.up)+'%）'
        :'（＋'+agg.up+'%）');
      out.push('<span class="bl-doc-warlord '
       +(agg.side==='自軍'?'bl-own':'bl-enemy')+'">['+esc(agg.name)+']</span>'
       +agg.src.map(function(src){return '<span class="bl-doc-tacname '
        +sideCls+'">「'+esc(src)+'」</span>';}).join('・')+'による'
       +body+'効果付与済み');
      return;
     }
     body=esc(e.text||'効果付与');
     var key=e.name+'|'+x.what+'|'+body;
     if(seen[key])return;seen[key]=true;
     out.push('<span class="bl-doc-warlord '
      +(e.side==='自軍'?'bl-own':'bl-enemy')+'">['+esc(e.name)+']</span>'
      +'<span class="bl-doc-tacname '+sideCls+'">「'+esc(x.what)+'」</span>による'
      +body+'効果付与済み');
    });
   });
   return out.join('<br>');
  }
  var ownGrants=grantLines(ownTurns,'bl-own');
  var enemyGrants=grantLines(enemyTurns,'bl-enemy');
  /* 合戦開始6区分は実ゲーム形式（2027-01-03 J提供画像、正本
     battle-reports/20270103-j-image-battle-start-kuroda-mirror.md）。
     逐次エンジン代表ログ（api/_anchor-render.js）と同じ文型・順序・
     数値の出し方に統一する。士気は前提100、兵種属性はLv×2%、
     軍学はエンジンのGUN_PROFILEと同値、施設は同勢力3名の連携分
     （家門分はクライアントに表が無いため代表ログ側でのみ一致）。 */
  function lvOf(id,def){
   var el=(typeof document!=='undefined')&&document.getElementById(id);
   var v=el?parseInt(el.value,10):NaN;
   return isNaN(v)?def:v;
  }
  function who(list,cls){
   var n=(list&&list[0]&&list[0].name)||'';
   return '<span class="bl-doc-warlord '+cls+'">['+esc(n)+']</span>';
  }
  var sides=[
   {list:data.own,cls:'bl-own',heishu:ownHeishu,
    heishuLv:lvOf('sim-heishu-lv',1),gunLv:lvOf('sim-gun-lv',5)},
   {list:data.enemy,cls:'bl-enemy',heishu:enemyHeishu,
    heishuLv:lvOf('sim-enemy-heishu-lv',1),
    gunLv:lvOf('sim-enemy-gun-lv',5)}].filter(function(x){
     return x.list&&x.list.length;});
  var morale=sides.map(function(x){
   return who(x.list,x.cls)+'隊　士気100.00、与ダメージ100%';
  }).join('<br>');
  var troop=sides.map(function(x){
   return who(x.list,x.cls)+'隊　Lv'+x.heishuLv+'　属性'
    +(100+2*x.heishuLv).toFixed(2)+'%';
  }).join('<br>');
  var GUN={
   '騎兵':{stats:{'武勇':2.5,'知略':2.5},deal:1.25,guard:1.25},
   '鉄砲':{stats:{'武勇':2.5,'知略':2.5},deal:1.25,guard:1.25},
   '弓兵':{stats:{'速度':5},deal:2.5,guard:0},
   '足軽':{stats:{'統率':5},deal:0,guard:2.5}};
  var gunRows=[];
  sides.forEach(function(x){
   var g=GUN[x.heishu];
   if(!g||!x.gunLv)return;
   var f=Math.min(5,x.gunLv)/5;
   var head=who(x.list,x.cls)+'隊　「軍学修習-'+esc(x.heishu)
    +'」の強化を獲得、';
   Object.keys(g.stats).forEach(function(k){
    gunRows.push(head+'「'+k+'」が'+(g.stats[k]*f)+'上昇');});
   if(g.deal)gunRows.push(head+'与ダメージ'+(g.deal*f).toFixed(2)+'%上昇');
   if(g.guard)gunRows.push(head+'被ダメージ'+(g.guard*f).toFixed(2)+'%低下');
  });
  var byName=(typeof window!=='undefined'&&window.__simByName)||{};
  var facilityRows=[];
  sides.forEach(function(x){
   var fac=(x.list||[]).map(function(p){
    return (byName[p.name]||{}).faction;});
   if(fac.length===3&&fac[0]&&fac[0]===fac[1]&&fac[1]===fac[2])
    facilityRows.push(who(x.list,x.cls)+'部隊属性5.0%上昇');
  });
  var senpo=[ownGrants,enemyGrants].filter(Boolean).join('<br>');
  return '<div class="bl-doc">'
   +line('士気の影響',morale)
   +line('兵種の影響',troop)
   +line('軍学影響',gunRows.length?gunRows.join('<br>'):'なし')
   +line('施設の影響',
     facilityRows.length?facilityRows.join('<br>'):'なし')
   +line('装備影響','含みません（装備の個別差なし）','bl-doc-muted')
   +line('戦法の影響',senpo||'なし','bl-doc-tac')
   +'</div>';
 }
 function logHtml(data,ownTurns,enemyTurns,troops){
  var tabs=[{id:'start',label:'合戦開始'}];
  var lastTurn=(troops&&typeof troops.endedTurn==='number'&&troops.endedTurn>=0)?troops.endedTurn:7;
  /* ログ側の大将潰走が代表過程より早く起きた場合、以降の空ターン
     （このターンの発動はありません）を表示しない。決着ターンの差は
     二重構造由来の残件として監査側で分離する。 */
  var repLastTurn=lastTurn;
  while(lastTurn>0){
   var vis=(ownTurns[lastTurn]||[]).concat(enemyTurns[lastTurn]||[])
    .some(function(x){return !x.afterEnd;});
   if(vis)break;
   lastTurn--;
  }
  for(var t=0;t<=lastTurn;t++)tabs.push({id:'t'+(t+1),label:'ターン'+(t+1)});
  if(!tabs.some(function(x){return x.id===logTab;}))logTab='start';
  var tabHtml='<div class="bl-log-tabs" role="tablist">'+tabs.map(function(x){
   return '<button type="button" role="tab" data-log-tab="'+x.id+'" class="bl-tab-'+x.id+(x.id===logTab?' on':'')+'" aria-selected="'+(x.id===logTab)+'">'+x.label+'</button>';
  }).join('')+'</div>';
  var panes='<div class="bl-log-panes"><div class="bl-log-pane" data-log-pane="start"><div class="bl-pane-title bl-turn-start">合戦開始</div>'+startPane(data,ownTurns,enemyTurns)+'</div>'
   +ownTurns.slice(0,lastTurn+1).map(function(lines,t){
     return '<div class="bl-log-pane" data-log-pane="t'+(t+1)+'"><div class="bl-pane-title bl-turn-'+(t+1)+'">ターン'+(t+1)+'</div>'
      +turnPane(lines,enemyTurns[t],!!data.enemy,
       (t===lastTurn&&lastTurn<repLastTurn)?{ended:true}:(troops&&troops.turnRemain[t]),
       t,troops&&troops.repEvents&&troops.repEvents[t],troops&&troops.repEventMeta&&troops.repEventMeta[t])+'</div>';
    }).join('')+'</div>';
  return tabHtml+panes;
 }
 /* PC幅では右側の空きスペースを使い、選択ターンを起点に2〜3ターンを列で並べる。
    スマホ（899px以下）は従来どおり1ターン表示。 */
 function applyLogView(log){
  var panes=Array.prototype.slice.call(log.querySelectorAll('[data-log-pane]'));
  var tabs=Array.prototype.slice.call(log.querySelectorAll('[data-log-tab]'));
  if(!panes.length)return;
  var cols=1; /* サンプル同様、合戦開始/ターンは1列で縦に読む */
  cols=Math.min(cols,panes.length);
  var idx=panes.findIndex(function(p){return p.getAttribute('data-log-pane')===logTab;});
  if(idx<0)idx=0;
  var start=Math.min(idx,Math.max(0,panes.length-cols));
  var wrap=log.querySelector('.bl-log-panes');
  if(wrap){wrap.style.setProperty('--bl-cols',cols);wrap.classList.toggle('bl-multi',cols>1);}
  panes.forEach(function(p,i){p.hidden=!(i>=start&&i<start+cols);});
  tabs.forEach(function(x,i){
   var on=x.getAttribute('data-log-tab')===logTab;
   x.classList.toggle('on',on);
   x.classList.toggle('inview',cols>1&&i>=start&&i<start+cols&&!on);
   x.setAttribute('aria-selected',on?'true':'false');
  });
 }
 function bindLogTabs(log){
  log.querySelectorAll('[data-log-tab]').forEach(function(b){
   b.addEventListener('click',function(){
    logTab=b.getAttribute('data-log-tab');
    applyLogView(log);
   });
  });
  applyLogView(log);
  if(!window.__blResizeBound){
   window.__blResizeBound=true;
   var timer=null;
   window.addEventListener('resize',function(){
    clearTimeout(timer);
    timer=setTimeout(function(){
     var el=document.getElementById('bl-log');
     if(el)applyLogView(el);
    },120);
   });
  }
 }

 /* 合戦結果リザルト: 代表1戦（残兵差中央値付近）の勝敗・決着ターン・
    武将別の与ダメージ／被ダメージ／回復量／戦法発動回数。 */
 function resultHtml(data,troops,ownTurns,enemyTurns){
  if(!data.enemy||!data.enemy.length)return '';
  var ownRem=troops.own.reduce(function(a,m){return a+m.remain;},0);
  var foeRem=troops.enemy.reduce(function(a,m){return a+m.remain;},0);
  var ownLeader=troops.own[0]?troops.own[0].remain:0;
  var foeLeader=troops.enemy[0]?troops.enemy[0].remain:0;
  var ended=(typeof troops.endedTurn==='number'&&troops.endedTurn>=0);
  var verdict,cls,decide;
  /* 勝敗は代表過程の結果を正とし、ログ配分後の大将残兵で再判定しない。 */
  if(typeof troops.repResult==='number'){
   if(troops.repResult>0){verdict='勝利';cls='win';}
   else if(troops.repResult<0){verdict='敗北';cls='lose';}
   else{verdict='引分';cls='draw';}
   decide=troops.repResult!==0
    ?('ターン'+(troops.repTurns||troops.endedTurn+1)+'・大将潰走'):'ターン8終了・判定';
  }else{
   if(foeLeader<=0&&ownLeader>0){verdict='勝利';cls='win';}
   else if(ownLeader<=0&&foeLeader>0){verdict='敗北';cls='lose';}
   else{verdict='引分';cls='draw';}
   decide=ended?('ターン'+(troops.endedTurn+1)+'・大将潰走'):'ターン8終了・判定';
  }
  function activations(name,sideLabel){
   /* 反撃時突撃（古今独歩）の行は攻撃者ブロック側に置かれるため、
      行の所有者でなく実際の発動者（actorName・dmgSide）へ帰属させる。
      両軍のターンを走査し、攻撃者側へ誤って数えない。 */
   var by={},total=0;
   ownTurns.concat(enemyTurns).forEach(function(lines){lines.forEach(function(x){
    var actor=x.actorName||x.name,actorSide=x.dmgSide||x.side;
    if(actor!==name||actorSide!==sideLabel)return;
    if(x.afterEnd||x.prepPhase||x.inactive||x.blockedBy)return;
    if(x.what==='通常攻撃'||!isActiveTac(x.cls))return;
    by[x.what]=(by[x.what]||0)+1;total++;
   });});
   return {total:total,by:by};
  }
  function numCell(cls,v,suffix){
   return '<td class="'+cls+(v?'':' bl-res-zero')+'">'+fmt(v)+(suffix||'')+'</td>';
  }
  function rows(members,turns,sideCls,srcList){
   return members.map(function(m,i){
    var act=activations(m.name,sideCls==='bl-res-own'?'自軍':'相手軍');
    /* 能動・突撃は不発でも×0で全て記載し、指揮・受動・兵種・陣形は
       常時として名前を出す。空白だと記載漏れ・不具合と判別できない。 */
    var src=(srcList||[]).filter(function(p){return p.name===m.name;})[0];
    var srcTacs=(src&&src.tacs)||[];
    var actNames=srcTacs.filter(function(t){return isActiveTac(t.cls);})
     .map(function(t){return t.name;});
    Object.keys(act.by).forEach(function(k){
     if(actNames.indexOf(k)<0)actNames.push(k);});
    var detail=actNames.map(function(k){
     return esc(k)+'×'+(act.by[k]||0);}).join('　');
    var staticNames=srcTacs.filter(function(t){return isStaticTac(t.cls)&&!t.invalid&&!t.dupInvalid;})
     .map(function(t){return esc(t.name);});
    var invalidNames=srcTacs.filter(function(t){return t.invalid||t.dupInvalid;})
     .map(function(t){return t.dupInvalid
       ?esc(t.name)+'（兵種戦法は1部隊に1つまでのため'+esc(t.dupInvalid)+'と重複し無効）'
       :esc(t.name)+'（'+esc(t.invalid)+'専用のため無効）';});
    var listing=(detail?'<span class="bl-res-tacs">'+detail+'</span>':'')
     +(staticNames.length?'<span class="bl-res-tacs bl-res-static">常時：'
       +staticNames.join('・')+'</span>':'')
     +(invalidNames.length?'<span class="bl-res-tacs bl-res-static">無効：'
       +invalidNames.join('・')+'</span>':'');
    return '<tr class="'+sideCls+'"><td class="bl-res-name"><span class="bl-res-nameline">'
     +(i===0?'<span class="bl-res-leader">大将</span>':'')+'<span class="'+(sideCls==='bl-res-own'?'bl-own':'bl-enemy')+'">'+esc(m.name)+'</span></span>'
     +(listing||'<span class="bl-res-tacs">発動した戦法なし</span>')+'</td>'
     +numCell('bl-res-dealt',m.kills)
     +numCell('bl-res-taken',m.taken)
     +numCell('bl-res-heal',m.rescue)
     +numCell('bl-res-act',act.total,'回')
     +numCell('bl-res-remain',m.remain)+'</tr>';
   }).join('');
  }
  function table(title,members,turns,sideCls,remain,srcList){
   return '<div class="bl-res-side '+sideCls+'"><h4 class="bl-res-side-h '+sideCls+'">'+title
    +' <span class="bl-res-side-remain">残兵 '+fmt(remain)+'／30,000</span></h4>'
    +'<div class="bl-res-scroll"><table class="bl-res-table">'
    +'<colgroup><col class="bl-col-name"><col class="bl-col-num"><col class="bl-col-num">'
    +'<col class="bl-col-num"><col class="bl-col-act"><col class="bl-col-num"></colgroup>'
    +'<thead><tr>'
    +'<th class="bl-th-name">武将</th><th class="bl-th-dealt">与ダメージ</th><th class="bl-th-taken">被ダメージ</th>'
    +'<th class="bl-th-heal">回復量</th><th class="bl-th-act">戦法発動</th><th class="bl-th-remain">残兵</th>'
    +'</tr></thead><tbody>'+rows(members,turns,sideCls,srcList)+'</tbody>'
    +'<tfoot><tr class="bl-res-total"><td class="bl-res-name"><span class="bl-res-nameline">合計</span></td>'
    +numCell('bl-res-dealt',members.reduce(function(a,m){return a+m.kills;},0))
    +numCell('bl-res-taken',members.reduce(function(a,m){return a+m.taken;},0))
    +numCell('bl-res-heal',members.reduce(function(a,m){return a+m.rescue;},0))
    +'<td class="bl-res-act">—</td>'
    +numCell('bl-res-remain',remain)
    +'</tr></tfoot></table></div></div>';
  }
  return '<section class="bl-result" aria-label="合戦結果（代表1戦）">'
   +'<h3 class="bl-result-title">合戦結果（代表1戦）</h3>'
   +'<div class="bl-result-scope">与ダメージ・被ダメージ・回復量・残兵は代表1戦の表示ログ合計です（上部の全試行平均ではありません）</div>'
   +'<div class="bl-result-head"><span class="bl-result-verdict bl-verdict-'+cls+'">'+verdict+'</span>'
   +'<span class="bl-result-decide">決着 '+decide+'</span>'
   +'<span class="bl-result-remain"><span class="bl-own">自軍残兵 '+fmt(ownRem)+'</span>'
   +'　<span class="bl-enemy">相手軍残兵 '+fmt(foeRem)+'</span></span></div>'
   +'<div class="bl-result-grid">'
   +table('自軍',troops.own,ownTurns,'bl-res-own',ownRem,data.own)
   +table('相手軍',troops.enemy,enemyTurns,'bl-res-enemy',foeRem,data.enemy)
   +'</div>'
   +'<div class="bl-note">表示の分離: 上部の勝率・引分率・敗率・残兵（平均）は全試行の平均です。合戦結果表とターンログは代表1戦（平均残兵に最も近い1戦）の内訳で、全試行平均とは一致しません。戦法発動は代表1戦での能動・突撃の発動回数（反撃時突撃は発動した武将へ帰属）で、×0は代表1戦で不発だった戦法です。指揮・受動・兵種・陣形は常時効果のため回数に含めず、名前だけ記載します。混乱で同軍へ逸れた兵損は被ダメージに含み、与ダメージ・撃破数には含めません。</div>'
   +'</section>';
 }
 /* バフ・デバフは発動したら対象武将名と効果量を明示する。
    対象人数・選定条件・効果量は sim-perwarlord.js の effectSpecOf が効果文から
    抽出し、ここで代表1戦の対象を決める。味方対象バフは自軍側へ、相手側への
    デバフは相手側へ、味方への弱体トレードオフは自軍側へ表示する。
    ランダム対象は編成・ターンで決まる決定的ハッシュ（再描画で変わらない）。
    常時効果（指揮・受動・兵種・陣形の静的効果）は初回ターンだけ表示する。 */
 var STATE_EFFECT_TEXT={'無策':'無策の効果：能動戦法を発動できない','封撃':'封撃の効果：通常攻撃できない',
  '麻痺':'麻痺の効果：行動できない','混乱':'混乱の効果：攻撃対象が味方へ逸れる',
  '威圧':'威圧の効果：行動できない','疲弊':'疲弊の効果：与ダメージが50%の確率で無効になる',
  '挑発':'挑発の効果：通常攻撃の対象が挑発者へ集中する','牽制':'牽制の効果が継続中',
  '撹乱':'撹乱の効果が継続中','萎縮':'萎縮の効果が継続中'};
 /* ANNOTATE_EFFECTS_START */
 /* 通常攻撃対象マップ（renderの2パス目で設定）。突撃戦法の対象・
    デバフ付与先を通常攻撃対象へ一致させる（2026-12-26 J指摘）。 */
 var assaultTargetMap=null;
 function annotateEffects(data,ownTurns,enemyTurns){
  annotateEffects._resistUsed={};
  /* 累積型特性行を各ターンへ補う（解放済み特性のみ） */
  [[data.own,ownTurns,'自軍'],[data.enemy,enemyTurns,'相手軍']].forEach(function(cfg){
   (cfg[0]||[]).forEach(function(m,mi){
    (m.cumTraits||[]).forEach(function(ct){
     for(var tt=0;tt<8;tt++){
      if(cfg[1][tt].some(function(x){return x.what==='特性「'+ct.name+'」'&&x.slotIdx===mi;}))continue;
      cfg[1][tt].push({side:cfg[2],name:m.name,slotIdx:mi,what:'特性「'+ct.name+'」',
       cls:'特性',fire:0,heal:0,rate:100,tgFire:1,tgHeal:1,
       speed:(m.stats||{})['速度']||0,effSpeed:(m.stats||{})['速度']||0,
       effectSpec:ct.specs,effects:[]});
     }
    });
   });
  });
  var cumCounters={}; /* 対象×発生源（軍・配置で同名ミラー混同回避） */
  var cumulativeSelections={}; /* 鬼義重: 対象ごとの累計選択回数 */
  var activationCounts={}; /* 専横専断: 戦法ごとの発動回数（3回目ごと判定） */
  var onceShown={}; /* 伊賀忍者: 密報全消費後の疲弊など1回限りの付与 */
  var pendingState=[]; /* 付与→次ターン以降の効果行（実ゲームログ文法） */
  var purifyEvents=[]; /* 浄化・洞察は両軍の付与が出揃ってから処理する */
  [[data.own,data.enemy,ownTurns,'自軍','相手軍'],
   [data.enemy,data.own,enemyTurns,'相手軍','自軍']].forEach(function(cfg){
   var members=cfg[0]||[],foes=cfg[1]||[],turns=cfg[2],ownLabel=cfg[3],foeLabel=cfg[4];
   var names=members.map(function(m){return m.name;});
   var assignedStates={}; /* 未付与優先用: side|対象名 -> {状態:失効ターン} */
   turns.forEach(function(lines,t){
    lines.forEach(function(x,lineIdx){
     var specs=x.effectSpec||x.supportSpec||[];
     /* 条件付き大将技の判定材料は、この行が付与する前の継続状態。
        同ターンでも先行行が付与した状態は含め、後続行の付与は含めない。 */
     var activeStates={};
     pendingState.forEach(function(p){
      if(p.kind!=='debuff'||!p.item||/効果が消失/.test(p.text||''))return;
      var active=p.turn===t
       ||(p.grantTurn===t&&p.grantSide===ownLabel&&p.grantLine
        &&lines.indexOf(p.grantLine)>=0&&lines.indexOf(p.grantLine)<lineIdx);
      if(active){
       activeStates[p.side+'|'+p.name+'|'+p.item]=true;
       /* 継続状態の項目名は「消沈46%」のように率を含む場合があるため、
          状態名だけでも引けるようにする（上州の黄斑の消沈中判定） */
       activeStates[p.side+'|'+p.name+'|'
        +String(p.item).replace(/\d+%$/,'')]=true;
      }
     });
     var activationSelections=[];
     var assaultTarget=null; /* 突撃の複数効果は同一対象へ（一触即発の分割配分是正） */
     if(x.prepPhase||x.inactive||x.afterEnd||!specs.length)return;
     var actorIdx=(typeof x.slotIdx==='number'&&names[x.slotIdx]===x.name)?x.slotIdx:names.indexOf(x.name);
     var rows=[];
     /* 条件分岐は代表ログで片側だけを表示する（両分岐の確定表示是正）。
        陣前無我: 挑発・牽制分岐か回復分岐。機に乗ず: 回避分岐か
        挑発・牽制分岐。寄与推定側でも成立率0.5で割引済み。 */
     var branchHash=hash01(ownLabel+'|branch|'+x.name+'|'+x.what+'|'+t);
     if(x.what==='陣前無我'&&branchHash<0.5)x.heal=0;
     /* 発動回数（不発・準備中の行は数えない）と、specの分岐グループ
        （上州の黄斑の消沈2分岐・天下御免の対象別3分岐）は発動ごとに
        1分岐だけを選ぶ。両分岐の同時確定表示を防ぐ汎用処理で、
        分布・EV総量には触れない（2026-12-24フルスキャン是正）。 */
     var actKey=ownLabel+'|'+x.name+'|'+x.what;
     activationCounts[actKey]=(activationCounts[actKey]||0)+1;
     var activationNo=activationCounts[actKey];
     var chosenBranch={};
     specs.forEach(function(sp,si){
      if(!sp.branchGroup||chosenBranch[sp.branchGroup]!=null)return;
      var group=specs.map(function(s2,i2){return {sp:s2,si:i2};})
       .filter(function(o){return o.sp.branchGroup===sp.branchGroup;});
      var totalW=group.reduce(function(a,o){
       return a+(o.sp.branchWeight||1);},0);
      var roll=hash01(ownLabel+'|branchGroup|'+x.name+'|'+x.what
       +'|'+sp.branchGroup+'|'+t)*totalW;
      chosenBranch[sp.branchGroup]=group[group.length-1].si;
      for(var gi=0;gi<group.length;gi++){
       roll-=(group[gi].sp.branchWeight||1);
       if(roll<0){chosenBranch[sp.branchGroup]=group[gi].si;break;}
      }
     });
     specs.forEach(function(sp,si){
      if(x.what==='陣前無我'&&branchHash>=0.5&&/挑発付与|牽制付与/.test(sp.label))return;
      if(x.what==='機に乗ず'){
       if(branchHash<0.5&&/挑発付与|牽制付与/.test(sp.label))return;
       if(branchHash>=0.5&&/回避/.test(sp.label))return;
      }
      if(sp.branchGroup&&chosenBranch[sp.branchGroup]!==si)return;
      if(sp.activationEvery&&activationNo%sp.activationEvery!==0)return;
      if(sp.onceOnly&&onceShown[actKey+'|'+sp.label])return;
      if(t<(sp.minTurn||0))return;
      if(typeof sp.maxTurn==='number'&&t>sp.maxTurn)return;
      if(sp.staticSupport&&t>(sp.minTurn||0))return;
      if(sp.turnList&&sp.turnList.indexOf(t)<0)return;
      if(sp.parity===1&&t%2!==0)return;
      if(sp.parity===2&&t%2!==1)return;
      if(sp.periodic&&t%sp.periodic!==0)return;
      if(sp.leaderOnly&&actorIdx!==0)return;
      var seed=ownLabel+'|'+names.join(',')+'|'+foes.map(function(m){return m.name;}).join(',')
       +'|'+x.name+'|'+x.what+'|'+si+'|'+t;
      function pickFrom(pool,count){
       var poolNames=pool.map(function(m){return m.name;});
       if(count>=poolNames.length)return poolNames.slice();
       if(sp.pick==='lowTroops'){
        var healed=(x.effects||[]).filter(function(e){return e.kind==='heal';})
         .map(function(e){return e.name;}).filter(function(n){return poolNames.indexOf(n)>=0;});
        if(healed.length)return healed.slice(0,count);
       }
       var scored=pool.map(function(m){
        var key;
        if(sp.pick&&m.stats&&typeof m.stats[sp.pick]==='number')key=m.stats[sp.pick];
        else if(sp.pick==='slower')key=-(((m.stats||{})['速度'])||0);
        else key=hash01(seed+'|'+m.name);
        return {n:m.name,key:key};
       }).sort(function(a,b){return b.key-a.key;});
       return scored.slice(0,count).map(function(o){return o.n;});
      }
      function targetsIn(pool,isOwnPool){
       var poolNames=pool.map(function(m){return m.name;});
       if(sp.selfOnly&&isOwnPool)return [x.name];
       if(sp.self&&isOwnPool){
        var allies=pool.filter(function(m){return m.name!==x.name;});
        return [x.name].concat(pickFrom(allies,sp.ally||1));
       }
       if(sp.pick==='leader')return poolNames.length?[poolNames[0]]:[];
       /* 副将対象はcount名だけ選ぶ（天下御免の統率吸収は副将1名。
          従来はcountを無視して副将2名全員へ付いていた） */
       if(sp.pick==='subs')return pickFrom(pool.slice(1),sp.count||2);
       if(sp.pick==='slower'&&isOwnPool){
        var actor=members[actorIdx]||{};
        var slower=pool.filter(function(m){
         return m.name!==x.name
          &&(((m.stats||{})['速度'])||0)<(((actor.stats||{})['速度'])||0);});
        return slower.length?pickFrom(slower,sp.count||1):[x.name];
       }
       var count=sp.count||sp.min||1;
       if(sp.min&&sp.max&&sp.max>sp.min)
        count=sp.min+Math.floor(hash01(seed+'|count')*(sp.max-sp.min+1));
       var cand=(isOwnPool&&sp.excludeSelf)
        ?pool.filter(function(m){return m.name!==x.name;}):pool;
       return pickFrom(cand,count);
      }
      var pools=[];
      if(sp.selfEnemy){
       pools=[{pool:members,label:ownLabel,isOwn:true,selfOnly:true},
              {pool:foes,label:foeLabel,isOwn:false}];
      }else if(sp.targetSide==='enemy'){
       pools=[{pool:foes,label:foeLabel,isOwn:false}];
      }else if(sp.targetSide==='both'){
       pools=[{pool:members,label:ownLabel,isOwn:true},
              {pool:foes,label:foeLabel,isOwn:false}];
      }else{
       pools=[{pool:members,label:ownLabel,isOwn:true}];
      }
      pools.forEach(function(pcfg){
       if(!pcfg.pool.length)return;
       var targets;
       if(sp.sameTargetsAs){
        /* 条件付き大将技は対象を再抽選せず、同じ発動で選ばれた対象へ連動する。 */
        var linked=activationSelections.filter(function(sel){
         return sel.side===pcfg.label&&sel.label.indexOf(sp.sameTargetsAs)===0;});
        if(sp.repeatOtherIfActiveState){
         var originals=linked.filter(function(sel){
          return activeStates[sel.side+'|'+sel.name+'|'+sp.repeatOtherIfActiveState];});
         if(!originals.length)targets=[];
         else{
          var excluded={};
          originals.forEach(function(sel){excluded[sel.name]=true;});
          var others=pcfg.pool.filter(function(m){return !excluded[m.name];});
          targets=others.length?pickFrom(others,1):[];
         }
        }else{
         targets=[];
         linked.forEach(function(sel){
          if(sp.minCumulativeSelections
           &&!(sel.successful&&sel.cumulative>=sp.minCumulativeSelections))return;
          if(sp.requiresActiveState
           &&!activeStates[sel.side+'|'+sel.name+'|'+sp.requiresActiveState])return;
          if(!sp.minCumulativeSelections&&!sp.requiresActiveState&&!sel.successful)return;
          if(targets.indexOf(sel.name)<0)targets.push(sel.name);
         });
        }
       }else if(sp.requiresTargetState){
        /* 既に状態中の対象だけへ付与する（上州の黄斑の消沈中対象への
           疲弊、天下御免の混乱中対象へのメイン属性吸収）。状態中の
           対象がいなければ付与行を作らない。 */
        var statePool=pcfg.pool.filter(function(m){
         return activeStates[pcfg.label+'|'+m.name+'|'+sp.requiresTargetState];});
        targets=statePool.length
         ?targetsIn(statePool,pcfg.isOwn):[];
       }else if(/突撃/.test(tacType(x.cls))&&!pcfg.isOwn
        &&assaultTargetMap&&assaultTargetMap[ownLabel+'|'+x.name+'|'+t]){
        targets=[assaultTargetMap[ownLabel+'|'+x.name+'|'+t]];
       }else if(/突撃/.test(tacType(x.cls))&&!pcfg.isOwn&&assaultTarget){
        targets=[assaultTarget];
       }else if(sp.kind==='debuff'&&!pcfg.isOwn
        &&/^(無策|封撃|麻痺|威圧|混乱|挑発|牽制|疲弊|通常攻撃不可|能動発動阻止)/.test(sp.label)
        &&(x.effects||[]).some(function(e){return e.kind==='loss'
          &&pcfg.pool.some(function(m){return m.name===e.name;});})){
        /* 制御付与は同発動のダメージ対象へ付く（啄木鳥の威圧等）。
           対象を独立抽選すると、付与行の対象とダメージ対象・制御停止
           対象がずれ、付与された武将がそのまま行動する表示になる
           （2026-12-27総当たり監査 control_violation 検出） */
        targets=[];
        (x.effects||[]).forEach(function(e){
         if(e.kind==='loss'&&targets.indexOf(e.name)<0
          &&pcfg.pool.some(function(m){return m.name===e.name;}))targets.push(e.name);});
        targets=targets.slice(0,sp.count||1);
       }else targets=pcfg.selfOnly?[x.name]:targetsIn(pcfg.pool,pcfg.isOwn);
       if(/突撃/.test(tacType(x.cls))&&!pcfg.isOwn&&targets.length)
        assaultTarget=targets[0];
       targets.forEach(function(n){
        var selection=null;
        if(sp.countSelections||sp.recordSelections){
         var selKey=ownLabel+'|'+x.name+'|'+x.what+'|'+pcfg.label+'|'+n;
         if(sp.countSelections)
          cumulativeSelections[selKey]=(cumulativeSelections[selKey]||0)+1;
         selection={label:sp.label,side:pcfg.label,name:n,successful:false,
          cumulative:cumulativeSelections[selKey]||0};
         activationSelections.push(selection);
        }
        /* 綱紀粛正: 既に威圧中なら威圧付与ではなく疲弊付与へ置き換える。
           置換先が確率・特性で止まっても、元の威圧付与行は戻さない。 */
        if(sp.replacesLabel){
         rows=rows.filter(function(b){
          return !(b.side===pcfg.label&&b.name===n&&b.tactic===x.what
           &&b.text.indexOf(sp.replacesLabel)===0);});
         pendingState=pendingState.filter(function(p){
          return !(p.grantLine===x&&p.side===pcfg.label&&p.name===n
           &&p.item===sp.requiresActiveState);});
        }
        /* 確率付与は対象ごとに決定的抽選。不発なら付与行も状態も作らない
           （確定表示・確定制御停止の是正、2026-12-21監査C3）。 */
        if(sp.chance&&sp.chance<100
         &&hash01(seed+'|chance|'+pcfg.label+'|'+n)>=sp.chance/100)return;
        var kind=sp.kind||'buff';
        var text=sp.label;
        /* 累積型汎用カウンタ（2026-12-27）: 合計量と累計回数を毎付与表示し、
           上限到達後は新規付与行を出さない。条件（everyActivations等）を
           満たさないターンは付与しない。 */
        var cumSelfText='';
        if(sp.cum){
         if(sp.cum.everyActivations&&activationNo%sp.cum.everyActivations!==0)return;
         var cumKey=ownLabel+'|'+actorIdx+'|'+x.what+'|'+pcfg.label+'|'+n+'|'+sp.label;
         if(sp.cum.resetParity&&t%2===0&&cumCounters[cumKey+'|reset']!==t){
          cumCounters[cumKey]=0;cumCounters[cumKey+'|reset']=t;}
         if(sp.cum.resetTurns&&sp.cum.resetTurns.indexOf(t)>=0
          &&cumCounters[cumKey+'|reset']!==t){
          cumCounters[cumKey]=Math.max(0,(sp.cum.startN||1)-1);
          cumCounters[cumKey+'|reset']=t;}
         var prevN=cumCounters[cumKey]||0;
         if(sp.cum.max!=null&&prevN>=sp.cum.max)return;
         var cumN=prevN+1;cumCounters[cumKey]=cumN;
         var total=sp.cum.decayPct
          ?sp.cum.base*Math.pow(1-sp.cum.decayPct/100,t)
          :(sp.cum.base?sp.cum.base+sp.cum.per*(cumN-1):sp.cum.per*cumN);
         var totalTxt=(Math.round(total*100)/100).toString().replace(/\.0+$/,'');
         var maxTxt=sp.cum.max!=null?'/最大'+sp.cum.max+'回':'';
         var reached=sp.cum.max!=null&&cumN>=sp.cum.max?'・最大到達':'';
         if(sp.cum.decayPct){
          text=text.replace(/\d+(?:\.\d+)?(?=%|上昇)/,totalTxt)
           +'（毎ターン'+sp.cum.decayPct+'%減衰・'+(t+1)+'ターン目）';
         }else if(sp.cum.per||sp.cum.base){
          text=text.replace(/(\d+(?:\.\d+)?)(%|スタック)?(?=(?:上昇|低下|付与|吸収|獲得|重ね|（|$))/,
           totalTxt+(sp.cum.unit||''));
          text=text.replace(/（最大\d+回重ね）/,'');
          text+='（累計'+cumN+'回'+maxTxt+reached+(sp.cum.note?'・'+sp.cum.note:'')+'）';
         }else{
          text+='（累計'+cumN+'回'+maxTxt+reached+'）';
         }
         if(sp.cum.selfLabel)
          cumSelfText=sp.cum.selfLabel+totalTxt+(sp.cum.unit||'')+'上昇（累計'+cumN+'回'+maxTxt+reached+'）';
        }
        if(sp.countSelections&&selection)
         text+='（同対象への累計'+selection.cumulative+'回目の選択）';
        var akey=pcfg.label+'|'+n;
        var held=assignedStates[akey]||{};
        var exclude=Object.keys(held).filter(function(st){return held[st]>t;});
        var picked=resolveRandomEffectLabel(sp.label,seed+'|'+pcfg.label+'|'+n,exclude,x.what);
        if(picked){
         text=picked.text;
         var durM=sp.label.match(/(\d+)ターン/);
         held[picked.state]=t+(durM?parseInt(durM[1],10):1);
         assignedStates[akey]=held;
        }
        var canonText=text.replace(/^通常攻撃不可/,'封撃').replace(/^能動発動阻止/,'無策');
        /* 特性系の制御無効（先駆け・傾奇者・上下一心）: 付与時に
           確率・回数・期間で判定し、成功したら付与行を作らない。
           分布側の制御量は変えない表示のみの逐次化。 */
        if(kind==='debuff'&&/^(麻痺|混乱|無策|封撃|威圧|挑発|牽制|疲弊)/.test(canonText)){
         var tm=pcfg.pool.filter(function(m){return m.name===n;})[0];
         var resist=(tm&&tm.ctrlResist&&tm.ctrlResist.scope==='self')?tm.ctrlResist:null;
         if(!resist){
          var teamHolder=pcfg.pool.filter(function(m){
           return m.ctrlResist&&m.ctrlResist.scope==='team';})[0];
          if(teamHolder)resist=teamHolder.ctrlResist;
         }
         if(resist&&t<=resist.maxTurn){
          var rkey=pcfg.label+'|'+n+'|'+resist.trait;
          annotateEffects._resistUsed=annotateEffects._resistUsed||{};
          var used=annotateEffects._resistUsed[rkey]||0;
          if(used<resist.maxCount
           &&hash01(seed+'|resist|'+pcfg.label+'|'+n)<resist.chance/100){
           annotateEffects._resistUsed[rkey]=used+1;
           rows.push({kind:'buff',side:pcfg.label,name:n,
            text:'特性「'+resist.trait+'」で制御無効化',tactic:x.what,grantSide:pcfg.label});
           return;
          }
         }
        }
        if(rows.some(function(b){
         return b.kind===kind&&b.side===pcfg.label&&b.name===n
          &&b.text.replace(/^通常攻撃不可/,'封撃').replace(/^能動発動阻止/,'無策')===canonText;})){
         if(selection)selection.successful=true;
         if(sp.onceOnly)onceShown[actKey+'|'+sp.label]=true;
        }else{
         if(selection)selection.successful=true;
         if(sp.onceOnly)onceShown[actKey+'|'+sp.label]=true;
         var row={kind:kind,side:pcfg.label,name:n,text:text,tactic:x.what,grantSide:ownLabel,staticGrant:!!sp.staticSupport,grantTurn:t};
         rows.push(row);
         if(cumSelfText)rows.push({kind:'buff',side:ownLabel,name:x.name,
          text:cumSelfText,tactic:x.what,grantSide:ownLabel,grantTurn:t});
         /* 三方挟撃の連動攻撃は次ターン開始時（Lv10仕様）。発生源
            （友軍複数）と対象を1対1で出すため、付与先を記録し
            次ターンの連動行生成へ渡す（2026-12-26 J指摘）。 */
         if(x.what==='三方挟撃'&&/^連動攻撃/.test(text)){
          x._rendouSources=x._rendouSources||[];
          if(x._rendouSources.indexOf(n)<0)x._rendouSources.push(n);
          var rpm=text.match(/連動攻撃(\d+(?:\.\d+)?)%/);
          x._rendouPct=rpm?parseFloat(rpm[1]):174;
          row.text=text;
         }
         /* 発動率上昇は対象戦法ごとに基礎値・上昇分・合算後（上限100）を
            表記する。対象限定は正本どおり: 独立独歩は突撃のみ、
            先陣鼓舞・会盟の陣は固有のみ（全能動へ展開しない）、
            甲斐弓騎兵は自軍全体で配置順一番目の能動1件のみ
            （準備戦法は12%、prepで判定。clsに準備の語は無い）。 */
         var rum=text.match(/発動率(\d+(?:\.\d+)?)%上昇(?:（\d+ターン）)?(?:（累計\d+回[^）]*）)?$/);
         if(kind==='buff'&&rum){
          rows=rows.filter(function(b){return b!==row;});
          var rmem=pcfg.pool.filter(function(m){return m.name===n;})[0];
          function rateScopeOk(tc){
           if(tc.invalid||tc.dupInvalid)return false;
           if(tc.name===x.what&&n===x.name)return false;
           if(/^突撃/.test(text))return /突撃/.test(tacType(tc.cls));
           if(/^固有以外の能動/.test(text))
            return /能動/.test(tacType(tc.cls))&&tc.kind!=='固有';
           if(/^固有準備能動/.test(text))
            return tc.kind==='固有'&&/能動/.test(tacType(tc.cls))&&(tc.prep||0)>0;
           if(/^固有/.test(text))
            return tc.kind==='固有'&&isActiveTac(tc.cls);
           if(/^準備/.test(text))return (tc.prep||0)>0&&isActiveTac(tc.cls);
           if(/^能動/.test(text))return /能動/.test(tacType(tc.cls));
           return isActiveTac(tc.cls);
          }
          function pushRateUp(holder,tacName,up,base){
           var prev=rows.filter(function(b){return b.rateUp
            &&b.name===holder&&b.rateUp.tac===tacName;})[0];
           if(prev){prev.rateUp.up+=up;
            if(prev.tactic.split('・').indexOf(x.what)<0)
             prev.tactic+='・'+x.what;return;}
           rows.push({kind:'buff',side:pcfg.label,name:holder,
            text:'発動確率上昇',tactic:x.what,grantSide:ownLabel,
            staticGrant:!!sp.staticSupport,
            rateUp:{tac:tacName,up:up,base:base}});
          }
          if(x.what==='甲斐弓騎兵'){
           var firstActive=null,firstHolder=null;
           pcfg.pool.forEach(function(m){
            if(firstActive)return;
            ((m.tacs)||[]).forEach(function(tc){
             if(!firstActive&&/能動/.test(tacType(tc.cls))
              &&!tc.invalid&&!tc.dupInvalid){
              firstActive=tc;firstHolder=m.name;}});});
           if(firstActive)pushRateUp(firstHolder,firstActive.name,
            (firstActive.prep||0)>0?12:parseFloat(rum[1]),
            (typeof firstActive.rate==='number'?firstActive.rate:null));
          }else{
           ((rmem&&rmem.tacs)||[]).filter(rateScopeOk).forEach(function(tc){
            pushRateUp(n,tc.name,parseFloat(rum[1]),
             (typeof tc.rate==='number'?tc.rate:null));
           });
          }
         }
         /* デバフ付与後の効果は次ターンから発動する行として対象武将へ出す。
            常時効果は付与行自体が継続表示のため対象外。 */
         /* バフ付与後の効果継続も次ターン以降へ出す（デバフと同文法）。
            浄化・洞察はここでは解除せず、両軍の付与が出揃った後に
            対象弱体からランダムに選んで解除し、項目名を記載する。 */
         if(kind==='buff'&&/浄化|洞察/.test(text)){
          var cntM=text.match(/弱体(\d+)個浄化/);
          var permanentInsight=/洞察/.test(text)&&/（戦闘中）/.test(text);
          purifyEvents.push({turn:t,side:pcfg.label,name:n,row:row,grantLine:x,
           staticInsight:!!sp.staticSupport,
           insight:/洞察/.test(text)&&!/浄化/.test(text),
           permanent:permanentInsight,
           count:cntM?parseInt(cntM[1],10):1,
           endTurn:permanentInsight?7:(typeof sp.maxTurn==='number'?sp.maxTurn
            :t+((text.match(/(\d+)ターン/)||[])[1]?parseInt(text.match(/(\d+)ターン/)[1],10):1)),
           seed:seed+'|purify|'+pcfg.label+'|'+n});
         }
         if(kind==='buff'&&!sp.staticSupport&&!sp.cum&&!/浄化/.test(text)&&!/^連動攻撃/.test(text)){
          var durB=text.match(/(\d+)ターン/);
          var durBuff=durB?parseInt(durB[1],10):1;
          /* 継続表示は効果名のみ（三方挟撃174%等、2026-12-25 J指示） */
          var buffText=text.replace(/付与.*$/,'')+'継続中';
          for(var db=1;db<=durBuff;db++){
           if(t+db<8)pendingState.push({turn:t+db,side:pcfg.label,name:n,text:buffText,state:'',kind:'buff',grantTurn:t,grantLine:x,grantSide:ownLabel,item:buffText.replace(/継続中$/,'')});
          }
          /* 実ゲーム文型「[対象]「効果」効果が消失」を持続終了の翌ターンへ */
          if(t+durBuff+1<8)pendingState.push({turn:t+durBuff+1,side:pcfg.label,name:n,grantSide:ownLabel,
           text:'['+n+']「'+buffText.replace(/継続中$/,'').replace(/（\d+ターン）/g,'').replace(/^「|」$/g,'')+'」効果が消失',
           state:'',kind:'buff',grantTurn:t,grantLine:x,item:buffText.replace(/継続中$/,'')});
         }
         if(kind==='debuff'&&!sp.staticSupport&&!sp.cum){
          var durM2=text.match(/(\d+)ターン/);
          var dur=durM2?parseInt(durM2[1],10):1;
          var aliasName=/^通常攻撃不可/.test(text)?'封撃':(/^能動発動阻止/.test(text)?'無策':null);
          var stateName=aliasName||Object.keys(STATE_EFFECT_TEXT).filter(function(st){
           return text.indexOf(st)===0;})[0];
          var effText=stateName==='挑発'
           ?'挑発の効果：通常攻撃の対象が['+x.name+']へ集中する'
           :stateName?STATE_EFFECT_TEXT[stateName]
           :text.replace(/付与.*$/,'')+'継続中';
          /* 制御（無策・封撃・麻痺・威圧・混乱）は止める行動の回数で
             数える: 付与ターン内に付与者より遅い対象の行動を止めた分は
             持続1回分として数え、翌ターン以降は残り回数だけ有効にする
             （従来は封撃以外、付与ターン＋持続ターンで1回多く止めていた。
             2026-12-27 J指摘: 無策付与後に能動発動）。
             同ターン分は noStateRow の pending で保持し、速度判定
             （付与者より遅い対象のみ）で効かせる。durLeft=0 でも
             同ターン判定が消えないよう必ず積む。 */
          var isCtrlState=/^(無策|封撃|麻痺|威圧|混乱)$/.test(stateName||'');
          var durLeft=dur;
          if(isCtrlState){
           var tgtMem=pcfg.pool.filter(function(m){return m.name===n;})[0];
           var tgtSpeed=tgtMem&&tgtMem.stats?(tgtMem.stats['速度']||0):0;
           if((x.speed||0)>tgtSpeed)durLeft=Math.max(0,dur-1);
           pendingState.push({turn:t,side:pcfg.label,name:n,
            text:effText,state:stateName,kind:'debuff',grantTurn:t,grantLine:x,
            grantSide:ownLabel,item:stateName,noStateRow:true,dur:dur});
          }
          for(var dd=1;dd<=durLeft;dd++){
           if(t+dd<8)pendingState.push({turn:t+dd,side:pcfg.label,name:n,text:effText,state:stateName||'',kind:'debuff',grantTurn:t,grantLine:x,grantSide:ownLabel,dur:dur,
            item:stateName||text.replace(/付与.*$/,'').replace(/（.*?）/g,'')});
          }
          if(t+durLeft+1<8)pendingState.push({turn:t+durLeft+1,side:pcfg.label,name:n,grantSide:ownLabel,
           text:'['+n+']「'+(stateName||text.replace(/付与.*$/,'').replace(/（.*?）/g,''))+'」効果が消失',
           state:'',kind:'debuff',grantTurn:t,grantLine:x,
           item:stateName||text.replace(/付与.*$/,'').replace(/（.*?）/g,'')});
         }
        }
       });
      });
     });
     if(rows.length)x.effects=rows.concat(x.effects||[]);
    });
   });
  });
  /* 浄化: 対象に付いている弱体の中から、個数分をランダム
     （編成・ターンで決まる決定的ハッシュ。再描画で変わらない）に選んで
     解除し、浄化した項目名を付与行へ記載する。洞察は付与済み弱体を
     消さず、持続中に付与される弱体を無効化して項目名を記載する。
     豊後の戦神のような戦闘中洞察は初ターンから最終ターンまで常時有効で、
     制御全種を含む弱体付与を全期間無効化する（2026-12-22 J指示）。
     計算側（_battle.js）は制御状態割合を逓減で削る平均効果で、
     「複数弱体から一部をランダムに消す」期待値と一致させている。 */
  /* 制御・浄化・速度低下の固定点反復（2026-12-27 control_violation 57件）。
     従来は速度低下反映→制御持続→浄化→制御停止の順に1回だけ処理して
     いたため、(A)地黄八幡等の複数状態同時付与で無策により不発になる
     能動浄化（回天転運）が封撃だけを先に消し、通常攻撃が通っていた。
     (B)制御で不発になる付与行の速度低下が先に反映され、実効速度・
     行動順・制御持続がずれて、行動済み対象を遡って止める/止めない
     判定が表示順と食い違っていた。
     付与状態の初期集合を保存し、不発行集合が安定するまで
     「実効速度再計算（不発行の付与を除く）→制御持続→浄化
     （不発行の浄化・付与を除く）→制御停止」を繰り返す。
     分布・EV（calc v590）は変えない表示側のみの機構修正。 */
  /* 行動順序の正本: 実効速度→同速度は自軍先行→配置順。
     ブロック表示順（turnPane）と同じ規則で制御・浄化・速度低下の
     同ターン有効判定を行う。同速度で先に表示される付与者の制御が
     同ターンに効かず、付与後に行動する表示になっていた是正
     （0:19 T5 ねね61→徳川家康61混乱、1:1 山本勘助142同士の威圧）。 */
  var actsBeforeLine=function(a,b){
   if(!a||!b)return false;
   var ae=a.effSpeed||a.speed||0,be=b.effSpeed||b.speed||0;
   if(ae!==be)return ae>be;
   if(a.side!==b.side)return a.side==='自軍';
   return (typeof a.slotIdx==='number'?a.slotIdx:99)
    <(typeof b.slotIdx==='number'?b.slotIdx:99);};
  var pendingSnapshot=pendingState.map(function(p){
   return Object.assign({},p);});
  purifyEvents.forEach(function(ev){
   ev._rowText0=ev.row.text;ev._rowOmit0=!!ev.row.omit;});
  var prevFixSig=null;
  /* 実効速度の再計算。浄化で消えた速度低下を残さないため、
     浄化の前後で呼ぶ（洞察で無効化された速度低下が付与者の
     実効速度だけ下げ、制御の同ターン判定・持続をずらしていた。
     5:17 T2 五里霧中混乱）。 */
  var applySpeedDown=function(){
   [[ownTurns],[enemyTurns]].forEach(function(cfg){
    cfg[0].forEach(function(lines){
     lines.forEach(function(x){
      x.effSpeed=x.speed||0;});});
   });
   pendingState.forEach(function(p){
    var sm=String(p.item||'').match(/速度(\d+)低下/);
    if(!sm||/効果が消失/.test(p.text||''))return;
    if(p.grantLine&&p.grantLine.blockedBy)return;
    var turns=p.side==='自軍'?ownTurns:enemyTurns;
    var amt=parseInt(sm[1],10);
    (turns[p.turn]||[]).forEach(function(x){
     if(x.name!==p.name)return;
     /* 付与ターン分は付与者より遅い対象にだけ効く（基礎速度判定） */
     if(p.turn===p.grantTurn&&p.grantLine){
      var gs0=p.grantLine.speed||0,xs0=x.speed||0;
      if(!(gs0>xs0||(gs0===xs0&&p.grantLine.side==='自軍'&&x.side!=='自軍')))return;}
     x.effSpeed=Math.min(x.effSpeed,Math.max(1,(x.speed||0)-amt));});
    /* 同ターン分は基礎速度で判定する。effSpeedで判定すると反復中に
       付与者自身が遅くなった時点で後行の速度低下が先行者へ遡って
       効き、制御付与の同ターン判定（finalControlCheck）が表示順と
       食い違う（44:31 T6 天下御免混乱） */
    if(p.grantLine)(turns[p.grantTurn]||[]).forEach(function(x){
     var gs=p.grantLine.speed||0,xs=x.speed||0;
     if(x.name===p.name&&(gs>xs||(gs===xs&&p.grantLine.side==='自軍'&&x.side!=='自軍')))
      x.effSpeed=Math.min(x.effSpeed,Math.max(1,(x.speed||0)-amt));});
   });
  };
  for(var fixIter=0;fixIter<6;fixIter++){
  pendingState=pendingSnapshot.map(function(p){
   return Object.assign({},p);});
  purifyEvents.forEach(function(ev){
   ev.row.text=ev._rowText0;ev.row.omit=ev._rowOmit0;});
  [[ownTurns],[enemyTurns]].forEach(function(cfg){
   cfg[0].forEach(function(lines){lines.forEach(function(x){
    (x.effects||[]).forEach(function(e){delete e.negatedByInsight;});});});});
  applySpeedDown();
  var effOf=function(side,name,turn){
   var turns=side==='自軍'?ownTurns:enemyTurns;
   var ln=(turns[turn]||[]).filter(function(x){return x.name===name;})[0];
   return ln?(ln.effSpeed||ln.speed||0):0;};
  purifyEvents.sort(function(a,b){return a.turn-b.turn;});
  purifyEvents.forEach(function(ev){
   /* 制御で不発になる浄化行は解除しない（無策中の回天転運が
      同時付与された封撃だけを消していた是正） */
   if(ev.grantLine&&ev.grantLine.blockedBy)return;
   /* 浄化は行動順序で判定する: 同ターンに浄化者より遅い付与者が
      後から付けた弱体まで遡って解除しない（2026-12-27 J指摘:
      無策付与後に能動発動。回天転運が同ターン後付与の無策を
      速度順序を無視して消し、付与行だけ残っていた） */
   var grantBeforePurify=function(p){
    return p.grantTurn<ev.turn
     ||(p.grantTurn===ev.turn&&p.grantLine&&ev.grantLine
      &&actsBeforeLine(p.grantLine,ev.grantLine));};
   /* 対象が行動済みの同ターン状態は、後から来た浄化で遡って消さない
      （4:10 T4付与の混乱がT5に効く前に、同ターン後半の回天転運が
      状態行ごと消して通常攻撃が逸れなくなっていた）。浄化者が対象より
      先に行動する場合と、自身の戦法フェーズ浄化（通常攻撃前）のみ
      同ターン分も解除できる。 */
   var purifyTurns=ev.side==='自軍'?ownTurns:enemyTurns;
   var purifyTargetLine=(purifyTurns[ev.turn]||[])
    .filter(function(x){return x.name===ev.name;})[0];
   var purifyBeforeAction=!!ev.grantLine
    &&((ev.grantLine.name===ev.name&&ev.grantLine.side===ev.side)
     ||actsBeforeLine(ev.grantLine,purifyTargetLine));
   var purifyApplies=function(p){
    return grantBeforePurify(p)
     &&(p.turn>ev.turn||(p.turn===ev.turn&&purifyBeforeAction));};
   /* 洞察ウィンドウ（2026-12-30 案A）: 合戦開始前付与（指揮・常時）と
      同ターンに洞察より後で付いた弱体も無効化する。洞察より先に
      付いた弱体は消えない。 */
   var insightApplies=function(p){
    /* 洞察は弱体無効。ダメージ自体（計略ダメージ92%等）は無効化しない */
    if(/ダメージ|兵損|回復/.test(p.item||''))return false;
    if(p.grantTurn>ev.endTurn)return false;
    if(p.grantTurn>ev.turn)return true;
    if(p.grantTurn<ev.turn)return false;
    return !!(ev.permanent||ev.staticInsight
     ||(ev.grantLine&&p.grantLine&&actsBeforeLine(ev.grantLine,p.grantLine)));};
   var cand={};
   pendingState.forEach(function(p){
    if(p.kind!=='debuff'||p.side!==ev.side||p.name!==ev.name||!p.item)return;
    if(p.grantLine&&p.grantLine.blockedBy)return;
    if(ev.insight){
     if(insightApplies(p))cand[p.item]=true;
    }else if(purifyApplies(p))cand[p.item]=true;
   });
   /* 自分を止める制御は自分の能動浄化で解除できない（威圧・麻痺中は
      行動不能、無策中は能動発動不可。回天転運が威圧を消して発動する
      表示の是正） */
   if(!ev.insight&&ev.grantLine&&ev.name===ev.grantLine.name){
    var pType=tacType(ev.grantLine.cls);
    ['麻痺','威圧'].forEach(function(st){delete cand[st];});
    if(/能動/.test(pType))delete cand['無策'];
   }
   var items=Object.keys(cand).sort(function(a,b){
    return hash01(ev.seed+'|'+b)-hash01(ev.seed+'|'+a);});
   var chosen=ev.insight?items:items.slice(0,ev.count);
   if(chosen.length){
    if(ev.insight){
     /* 付与行へ無効化マーク（付与済み表示のまま行動する矛盾の是正） */
     pendingState.forEach(function(p){
      if(p.kind!=='debuff'||p.side!==ev.side||p.name!==ev.name
       ||chosen.indexOf(p.item)<0||!insightApplies(p)||!p.grantLine)return;
      (p.grantLine.effects||[]).forEach(function(e){
       if(e.kind!=='debuff'||e.side!==p.side||e.name!==p.name)return;
       var alias=/^通常攻撃不可/.test(e.text||'')?'封撃'
        :(/^能動発動阻止/.test(e.text||'')?'無策':null);
       if(alias===p.item||(e.text||'').indexOf(p.item)===0)
        e.negatedByInsight=true;});});
    }
    pendingState=pendingState.filter(function(p){
     return !(p.kind==='debuff'&&p.side===ev.side&&p.name===ev.name
      &&chosen.indexOf(p.item)>=0
      &&(ev.insight?insightApplies(p):purifyApplies(p)));});
    if(!ev.insight)ev.row.text=ev.row.text.replace(/弱体\d+個浄化/,'弱体'+chosen.length+'個浄化');
    ev.row.text+='（'+(ev.insight?'無効化：':'')+chosen.join('・')+'）';
   }else if(!ev.insight){
    ev.row.omit=true; /* 浄化対象なしは実ゲーム表記でないため行を出さない */
   }
  });
  applySpeedDown();
  var ctrlSeen={};
  pendingState.slice().forEach(function(p){
   if(!p.state||!p.grantLine||typeof p.dur!=='number')return;
   if(p.grantLine.blockedBy)return;
   var key=p.grantTurn+'|'+p.side+'|'+p.name+'|'+p.state+'|'+p.grantLine.name+'|'+p.grantLine.what;
   if(ctrlSeen[key])return;ctrlSeen[key]=true;
   var targetTurns=p.side==='自軍'?ownTurns:enemyTurns;
   var targetLine=(targetTurns[p.grantTurn]||[])
    .filter(function(x){return x.name===p.name;})[0];
   var shouldLeft=actsBeforeLine(p.grantLine,targetLine)
    ?Math.max(0,p.dur-1):p.dur;
   var group=pendingState.filter(function(q){
    return q.state===p.state&&q.side===p.side&&q.name===p.name
     &&q.grantTurn===p.grantTurn&&q.grantLine===p.grantLine&&!q.noStateRow;});
   var haveLeft=group.length;
   if(shouldLeft>haveLeft){
    for(var dd2=haveLeft+1;dd2<=shouldLeft;dd2++){
     if(p.grantTurn+dd2<8)pendingState.push({turn:p.grantTurn+dd2,side:p.side,
      name:p.name,text:p.text,state:p.state,kind:'debuff',grantTurn:p.grantTurn,
      grantLine:p.grantLine,grantSide:p.grantSide,item:p.item,dur:p.dur});}
    pendingState.forEach(function(q){
     if(!q.state&&q.side===p.side&&q.name===p.name&&q.grantTurn===p.grantTurn
      &&q.grantLine===p.grantLine&&q.item===p.item
      &&/効果が消失$/.test(q.text||''))q.turn=Math.min(7,p.grantTurn+shouldLeft+1);});
   }else if(shouldLeft<haveLeft){
    var dropTurns={};
    group.slice(shouldLeft).forEach(function(q){dropTurns[q.turn]=true;});
    pendingState=pendingState.filter(function(q){
     return !(q.state===p.state&&q.side===p.side&&q.name===p.name
      &&q.grantTurn===p.grantTurn&&q.grantLine===p.grantLine
      &&!q.noStateRow&&dropTurns[q.turn]);});
    pendingState.forEach(function(q){
     if(!q.state&&q.side===p.side&&q.name===p.name&&q.grantTurn===p.grantTurn
      &&q.grantLine===p.grantLine&&q.item===p.item
      &&/効果が消失$/.test(q.text||''))q.turn=Math.min(7,p.grantTurn+shouldLeft+1);});
   }
  });
  /* 制御下の発動停止をログへ一致させる（2026-12-19 J指摘）。
     付与の次ターンから、無策=能動戦法が不発、封撃=通常攻撃が不発
     （判定順序は戦法→通常攻撃のため突撃戦法は封撃で止まらない）、
     麻痺・威圧=全行動不発、混乱=通常攻撃が味方へ逸れる。
     制御で不発になった行の付与行・次ターン状態は作らない
     （2026-12-21監査C1）。付与が消えると不発判定も変わりうるため、
     安定するまで再計算する。 */
  for(var iter=0;iter<8;iter++){
   var blocked={};
   pendingState.forEach(function(p){
    /* 同ターン分（noStateRow）は速度判定でのみ効かせる。blocked mapへ
       入れると、付与者より速く行動済みの対象まで遡って止めてしまう。
       一時的にblockedな付与者のpendingは削除せず読み取り側で除外する
       （相互威圧の固定点振動でpendingが破壊的に消える是正、案A） */
    if(!p.state||p.noStateRow)return;
    if(p.grantLine&&p.grantLine.blockedBy)return;
    var key=p.turn+'|'+p.side+'|'+p.name;
    (blocked[key]=blocked[key]||{})[p.state]=true;
   });
   var changed=false;
   [[ownTurns,'自軍'],[enemyTurns,'相手軍']].forEach(function(cfg){
    cfg[0].forEach(function(lines,t){
     lines.forEach(function(x){
      if(x.stateEffect||x.prepPhase)return;
      var st=blocked[t+'|'+cfg[1]+'|'+x.name]||{};
      /* 付与ターン内でも、付与者より遅い武将には制御が効く
         （無策付与後の能動発動・混乱継続中の敵攻撃の是正）。
         付与行自体が制御で不発になった場合はpendingStateから
         除去されるため、反復で安定する。 */
      pendingState.forEach(function(p){
       if(p.state&&p.grantTurn===t&&p.side===cfg[1]&&p.name===x.name
        &&p.grantLine&&p.grantLine!==x&&!p.grantLine.blockedBy
        &&actsBeforeLine(p.grantLine,x))st[p.state]=true;
      });
      var type=tacType(x.cls);
      var by='';
      /* 麻痺は毎ターン30%判定（実ゲーム: 準備期間に発動/不発が出る）。
         代表過程のため対象・ターン・付与者で決定的に抽選する。 */
      var mahiSrc=null;
      if(st['麻痺']){
       pendingState.forEach(function(p){
        if(p.state==='麻痺'&&p.side===cfg[1]&&p.name===x.name&&p.grantLine
         &&!p.grantLine.blockedBy&&p.turn<=t)mahiSrc=p;});
       var mh=0,mkey=x.name+'|'+t+'|'+(mahiSrc?mahiSrc.grantLine.name:'');
       for(var mi2=0;mi2<mkey.length;mi2++)mh=(mh*31+mkey.charCodeAt(mi2))>>>0;
       if(mh%100<30)by='麻痺';
       else if(!x._mahiFail&&mahiSrc)x._mahiFail={tactic:mahiSrc.grantLine.what,
        grantor:mahiSrc.grantLine.name};
      }
      if(!by&&(st['威圧']))by='威圧';
      else if(!by&&st['無策']&&/能動/.test(type))by='無策';
      else if(!by&&st['封撃']&&x.what==='通常攻撃')by='封撃';
      if(by){
       if(x.blockedBy!==by){x.inactive=true;x.blockedBy=by;changed=true;}
       var srcP=null;
       pendingState.forEach(function(p){
        if(p.state===by&&p.side===cfg[1]&&p.name===x.name&&p.grantLine
         &&!p.grantLine.blockedBy&&p.turn<=t)srcP=p;});
       if(srcP)x.blockedSrc={state:by,tactic:srcP.grantLine.what,
        grantor:srcP.grantLine.name,grantSide:srcP.grantSide};
      }else if(x.blockedBy){
       x.blockedBy='';x.blockedSrc=null;x.inactive=false;changed=true;
      }
      /* 制御下（封撃・麻痺・威圧）の行へ混乱逸れ兵損を付けない */
      var div=!!(st['混乱']&&x.what==='通常攻撃'&&!by);
      if(div!==!!x.diverted){x.diverted=div;changed=true;}
     });
    });
   });
   if(!changed)break;
  }
  var fixSig=[];
  [[ownTurns],[enemyTurns]].forEach(function(cfg){
   cfg[0].forEach(function(lines){
    lines.forEach(function(x){
     fixSig.push((x.blockedBy||'')+'/'+(x.diverted?1:0)+'/'+(x.effSpeed||0));});});
  });
  fixSig=fixSig.join(',');
  if(fixSig===prevFixSig)break;
  prevFixSig=fixSig;
  } /* 固定点反復ここまで */
  /* 最終blockedByで不発付与のpendingを一度だけ剪定する */
  pendingState=pendingState.filter(function(p){
   return !(p.grantLine&&p.grantLine.blockedBy);});
  [[ownTurns],[enemyTurns]].forEach(function(cfg){
   cfg[0].forEach(function(lines){
    lines.forEach(function(x){
     if(x.blockedBy)x.effects=(x.effects||[]).filter(function(e){
      return e.kind!=='buff'&&e.kind!=='debuff';});
    });
   });
  });
  /* 同一ターン・同一対象・同一効果で「継続中」と「効果が消失」が
     同時表示される矛盾を解消する（再付与・継続を優先し消失を落とす）。 */
  var contKeys={};
  pendingState.forEach(function(p){
   if(/継続中$/.test(p.text||'')||/の効果：/.test(p.text||''))
    contKeys[p.turn+'|'+p.side+'|'+p.name+'|'+(p.item||'')]=true;});
  pendingState=pendingState.filter(function(p){
   return !(/効果が消失$/.test(p.text||'')
    &&contKeys[p.turn+'|'+p.side+'|'+p.name+'|'+(p.item||'')]);});
  /* 制御付与の表示順最終照合（2027-01-01監査control_violation是正）:
     同ターン複数対象付与の一部がpendingStateに残らない経路
     （重複行の集約・浄化の項目単位削除等）で、付与行だけ表示され
     対象がそのまま行動する表示が残っていた。付与効果行そのものを
     正本として対象ごとに登録し直し、表示順（実効速度）で付与後に
     行動する対象へ制御を効かせる。洞察無効化・浄化済みは除く。 */
  (function finalControlCheck(){
   var grants=[];
   [[ownTurns,'自軍'],[enemyTurns,'相手軍']].forEach(function(cfg){
    cfg[0].forEach(function(lines,t){
     lines.forEach(function(x){
      if(x.inactive||x.blockedBy||x.afterEnd)return;
      (x.effects||[]).forEach(function(e){
       if(e.kind!=='debuff'||e.negatedByInsight)return;
       var m=String(e.text||'').match(/^(混乱|封撃|威圧|無策)(付与|$)/); /* 裸ラベル形式（帰蝶の舞『混乱』等）も付与として扱う（2027-01-01 control_violation是正） */
       if(!m)return;
       var durM=String(e.text||'').match(/(\d+)ターン/);
       grants.push({state:m[1],side:e.side,name:e.name,grantTurn:t,
        dur:durM?parseInt(durM[1],10):1,grantLine:x});
      });
     });
    });
   });
   if(!grants.length)return;
   /* 行動順は表示（turnPane）と同じく武将単位の最大effSpeedで判定する。
      戦法行単位のeffSpeedは速度低下の掛かり方が行ごとに違い、
      先行表示の付与者が後行扱いになる（44:31 T6 天下御免混乱） */
   function actorEff(line,turn){
    var turns=line.side==='自軍'?ownTurns:enemyTurns;
    var ls=(turns[turn]||[]).filter(function(y){
     return y.name===line.name&&!y.extraLine&&!y.stateEffect;});
    /* effSpeedは固定点反復と表示直前で掛かり方が違い表示順と
       食い違うため、最終照合では基礎速度の武将最大値を使う */
    if(!ls.length)return line.speed||0;
    return Math.max.apply(null,ls.map(function(y){
     return y.speed||0;}).concat([0]));}
   function actsBeforeActor(a,b,turn){
    var ae=actorEff(a,turn),be=actorEff(b,turn);
    if(ae!==be)return ae>be;
    if(a.side!==b.side)return a.side==='自軍';
    return (typeof a.slotIdx==='number'?a.slotIdx:99)
     <(typeof b.slotIdx==='number'?b.slotIdx:99);}
   /* 浄化済み判定: 対象への浄化行に状態名が含まれる場合 */
   function purified(g,turn,targetLine){
    var turns=g.side==='自軍'?ownTurns:enemyTurns;
    for(var tt=g.grantTurn;tt<=turn;tt++){
     var hit=(turns[tt]||[]).some(function(x){
      if(x.inactive||x.blockedBy)return false; /* 不発戦法の浄化は効かない */
      /* 鬼美濃は被ダメージ時35%判定（applyTroopsと同一抽選）。
         判定不発ターンの浄化で制御を消さない */
      /* 鬼美濃の浄化行は対象なし判定でomitされ表示に出ない経路があり、
         浄化表示なしに制御だけ消えると付与→行動の矛盾表示になる。
         表示と一致させるため最終照合では鬼美濃浄化を数えない
         （代表過程として制御が効く側に倒す） */
      if(x.what==='鬼美濃')return false;
      if(!(x.effects||[]).some(function(e){
       return e.side===g.side&&e.name===g.name
        &&/浄化/.test(e.text||'')&&e.text.indexOf(g.state)>=0;}))return false;
      /* 付与より前の浄化で後付与を消さない（鬼美濃浄化後にまつが
         再付与した封撃が翌ターン効かなかった是正） */
      if(tt===g.grantTurn&&!actsBeforeActor(g.grantLine,x,tt))return false;
      if(tt===turn&&targetLine&&x!==targetLine
       &&!actsBeforeActor(x,targetLine,tt))return false;
      return true;});
     if(hit)return true;
    }
    return false;
   }
   grants.forEach(function(g){
    var turns=g.side==='自軍'?ownTurns:enemyTurns;
    for(var tt=g.grantTurn;tt<8;tt++){
     var sameTurn=tt===g.grantTurn;
     /* 持続: 同ターンに効いた分は1回分として数える */
     var consumed=sameTurn?0:null;
     (turns[tt]||[]).forEach(function(x){
      if(x.name!==g.name||x.stateEffect||x.extraLine)return;
      if(sameTurn&&!actsBeforeActor(g.grantLine,x,tt))return;
      if(!sameTurn){
       var firstLine=(turns[g.grantTurn]||[]).filter(function(y){
        return y.name===g.name&&!y.stateEffect&&!y.extraLine;})[0];
       var usedSame=firstLine&&actsBeforeActor(g.grantLine,firstLine,g.grantTurn)?1:0;
       if(tt>g.grantTurn+g.dur-usedSame)return;
      }
      if(purified(g,tt,x))return;
      var type=tacType(x.cls);
      if(g.state==='混乱'){
       if(x.what==='通常攻撃'&&!x.blockedBy)x.diverted=true;
      }else if(g.state==='封撃'){
       if(x.what==='通常攻撃'&&!x.blockedBy){
        x.inactive=true;x.blockedBy='封撃';
        x.blockedSrc={state:'封撃',tactic:g.grantLine.what,
         grantor:g.grantLine.name,grantSide:g.grantLine.side};}
      }else if(g.state==='無策'){
       if(/能動/.test(type)&&!x.blockedBy){
        x.inactive=true;x.blockedBy='無策';
        x.blockedSrc={state:'無策',tactic:g.grantLine.what,
         grantor:g.grantLine.name,grantSide:g.grantLine.side};}
      }else if(g.state==='威圧'){
       if((/能動|突撃/.test(type)||x.what==='通常攻撃')&&!x.blockedBy){
        x.inactive=true;x.blockedBy='威圧';
        x.blockedSrc={state:'威圧',tactic:g.grantLine.what,
         grantor:g.grantLine.name,grantSide:g.grantLine.side};}
      }
     });
     if(tt>=g.grantTurn+g.dur)break;
    }
   });
  })();
  /* 電光雷轟ダブル雷鳴の配分表示（2027-01-01）: 麻痺中敵が2名以上
     いるターンの電光雷轟行へ雷鳴2セット表示を付ける。麻痺状態は
     pendingState（付与ターン分noStateRow＋継続分）から対象ごとに数える。 */
  [[ownTurns,'自軍','相手軍'],[enemyTurns,'相手軍','自軍']].forEach(function(cfg){
   cfg[0].forEach(function(lines,t){
    lines.forEach(function(x){
     if(x.what!=='電光雷轟'||x.inactive||x.blockedBy)return;
     var names={};
     pendingState.forEach(function(p){
      if(p.state==='麻痺'&&p.side===cfg[2]&&p.turn===t
       &&p.grantLine!==x
       &&!(p.grantLine&&p.grantLine.blockedBy))names[p.name]=true;});
     if(Object.keys(names).length>=2)x._raimeiSets=2;
    });
   });
  });
  /* 次ターン効果行を対象武将のターンへ注入。同一武将・同一ターンの
     継続効果は1行へ集約し、羅列で読みづらくならないようにする。 */
  var stateGroups={},stateOrder=[];
  pendingState.forEach(function(p){
   if(p.noStateRow)return;
   var key=p.turn+'|'+p.side+'|'+p.name;
   if(!stateGroups[key]){stateGroups[key]={turn:p.turn,side:p.side,name:p.name,texts:[],parts:[]};
    stateOrder.push(stateGroups[key]);}
   if(stateGroups[key].texts.indexOf(p.text)<0){
    stateGroups[key].texts.push(p.text);
    var dotPart=p.text;
    stateGroups[key].parts.push({text:dotPart,grantSide:p.grantSide||p.side,
     targetSide:p.side,targetName:p.name,
     grantName:p.grantLine?p.grantLine.name:''});}
  });
  /* 僧兵の自己損失: 継続弱体が付いているターンに条件行を出す。
     兵損数値は代表過程の総量に含まれていないため捏造せず、
     条件と損失率の明示に留める（宮部継潤装備時は火傷中のみ）。 */
  [[data.own,ownTurns,'自軍'],[data.enemy,enemyTurns,'相手軍']].forEach(function(cfg){
   var holder=(cfg[0]||[]).filter(function(m){
    return (m.tacs||[]).some(function(tc){return tc.name==='僧兵';});})[0];
   if(!holder)return;
   var fireOnly=holder.name==='宮部継潤';
   for(var st2=0;st2<8;st2++){
    var dotOn=pendingState.some(function(p){
     return p.turn===st2&&p.side===cfg[2]&&p.kind==='debuff'
      &&(fireOnly?/火傷/.test(p.item||'')
        :/火傷|毒|乱兵|出血|継続/.test(p.item||''));});
    if(!dotOn)continue;
    cfg[1][st2].push({side:cfg[2],name:holder.name,
     slotIdx:(typeof holder.slotIdx==='number'?holder.slotIdx:0),
     what:'状態効果',cls:'',fire:0,heal:0,rate:100,tgFire:1,tgHeal:1,
     speed:(holder.stats||{})['速度']||0,
     stateEffect:'僧兵：継続弱体中は毎ターン兵力損失60%（火傷中240%）',
     stateParts:[{text:'僧兵：継続弱体中は毎ターン兵力損失60%（火傷中240%）',
      grantSide:cfg[2]}],effects:[]});
   }
  });
  stateOrder.forEach(function(g){
   if(g.turn<0||g.turn>7)return;
   var turns=g.side==='自軍'?ownTurns:enemyTurns;
   var members=g.side==='自軍'?data.own:data.enemy;
   var mem=(members||[]).filter(function(m){return m.name===g.name;})[0];
   turns[g.turn].push({side:g.side,name:g.name,what:'状態効果',cls:'',fire:0,heal:0,
    rate:100,tgFire:1,tgHeal:1,speed:mem&&mem.stats?mem.stats['速度']||0:0,
    effSpeed:mem&&mem.stats?mem.stats['速度']||0:0,
    stateEffect:g.texts.join('／'),stateParts:g.parts,effects:[]});
  });
  /* 速度低下は行動順（ブロック順）と表示速度へ反映する。
     付与ターン内でも付与者より遅い武将には効く（2026-12-26 J指摘:
     速度60低下中なのに低下前の順序で行動していた）。 */
  [[ownTurns],[enemyTurns]].forEach(function(cfg){
   cfg[0].forEach(function(lines){
    lines.forEach(function(x){
     if(!x.stateEffect)x.effSpeed=x.speed||0;});});
  });
  pendingState.forEach(function(p){
   var sm=String(p.item||'').match(/速度(\d+)低下/);
   if(!sm||/効果が消失/.test(p.text||''))return;
   if(p.grantLine&&p.grantLine.blockedBy)return;
   var turns=p.side==='自軍'?ownTurns:enemyTurns;
   var amt=parseInt(sm[1],10);
   (turns[p.turn]||[]).forEach(function(x){
    if(x.name===p.name)x.effSpeed=Math.min(x.effSpeed||x.speed||0,Math.max(1,(x.speed||0)-amt));});
   if(p.grantLine)(turns[p.grantTurn]||[]).forEach(function(x){
    if(x.name===p.name&&actsBeforeLine(p.grantLine,x))
     x.effSpeed=Math.min(x.effSpeed||x.speed||0,Math.max(1,(x.speed||0)-amt));});
  });
  /* 状態効果行の表示速度を行動行の実効速度へ揃える（基礎速度の
     状態行がヘッダ速度・ブロック順を押し上げていた是正） */
  [[ownTurns],[enemyTurns]].forEach(function(cfg){
   cfg[0].forEach(function(lines){
    lines.forEach(function(x){
     if(!x.stateEffect)return;
     var act=lines.filter(function(y){
      return y.name===x.name&&!y.stateEffect&&!y.extraLine;})[0];
     if(act)x.effSpeed=act.effSpeed||act.speed||0;});});
  });
 }
 /* ANNOTATE_EFFECTS_END */
 /* 通常攻撃対象の事前決定（2026-12-26 J指摘是正）。
    1パス目の付与行から挑発の有効期間（付与ターンの遅い武将＋
    次ターンから持続分、浄化で解除）を再構成し、挑発中は対象を
    挑発者へ固定する。それ以外は大将重み0.35の決定的抽選。
    突撃戦法の対象・デバフ付与先はこの対象へ一致させる。 */
 function computeNormalTargets(data,ownTurns,enemyTurns){
  var provokes=[],purifies=[];
  [[ownTurns,'自軍'],[enemyTurns,'相手軍']].forEach(function(cfg){
   cfg[0].forEach(function(lines,t){
    lines.forEach(function(x){
     if(x.inactive||x.blockedBy)return;
     (x.effects||[]).forEach(function(e){
      if(e.negatedByInsight)return;
      if(e.kind==='debuff'&&/^挑発付与/.test(e.text||'')){
       var dm=String(e.text).match(/(\d+)ターン/);
       provokes.push({grantor:x.name,grantSide:cfg[1],targetSide:e.side,
        target:e.name,gt:t,dur:dm?parseInt(dm[1],10):1,grantSpeed:x.speed||0});
      }
      if(e.kind==='buff'&&/浄化（([^）]*)）/.test(e.text||'')){
       var items=String(e.text).match(/浄化（([^）]*)）/)[1].split('・');
       if(items.indexOf('挑発')>=0)
        purifies.push({side:e.side,target:e.name,turn:t,speed:x.speed||0});
      }
     });
    });
   });
  });
  var map={};
  [[data.own,data.enemy,ownTurns,'自軍'],[data.enemy,data.own,enemyTurns,'相手軍']]
  .forEach(function(cfg){
   var foes=cfg[1]||[],turns=cfg[2],sideLabel=cfg[3];
   if(!foes.length)return;
   turns.forEach(function(lines,t){
    lines.forEach(function(x){
     if(x.what!=='通常攻撃')return;
     var active=provokes.filter(function(pr){
      if(pr.targetSide!==sideLabel||pr.target!==x.name)return false;
      /* 付与ターン内に止めた分は持続1回分として数える（制御と同文法） */
      var on=(t>pr.gt&&t<=pr.gt+pr.dur-(pr.grantSpeed>(x.speed||0)?1:0))
       ||(t===pr.gt&&pr.grantSpeed>(x.speed||0));
      if(!on)return false;
      return !purifies.some(function(pu){
       return pu.side===sideLabel&&pu.target===x.name
        &&pu.turn>=pr.gt&&(pu.turn<t||(pu.turn===t&&pu.speed>=(x.speed||0)));});
     })[0];
     if(active){map[sideLabel+'|'+x.name+'|'+t]=active.grantor;return;}
     var scored=foes.map(function(m,i){
      var w=i===0?0.35:1;
      return {name:m.name,
       score:Math.pow(hash01(sideLabel+'|'+x.name+'|通常攻撃|'+t+'|'+i)+0.001,1/w)};
     }).sort(function(a,b){return b.score-a.score;});
     map[sideLabel+'|'+x.name+'|'+t]=scored[0].name;
    });
   });
  });
  return map;
 }
 var lastSig='';

 /* 代表1戦ログ（サーバー生成）をサンプル同様・実ゲーム形式へ組み替える:
    武将カード帯（画像・名前・Lv・兵力バー・兵力/撃破数/救援）→
    行動開始・速度→準備期間/通常攻撃ラベル→ターン終了・行動順。
    速度は代表ログ側に実効速度データが無いため基礎速度で代用せず「—」。 */
 function decorateAnchorLog(log){
  log.querySelectorAll('.bl-log-pane').forEach(function(pane){
   var pid=pane.getAttribute('data-log-pane')||'';
   if(pid==='start')return;
   var blocks=Array.prototype.slice.call(pane.querySelectorAll('.bl-log-block'));
   blocks.forEach(function(block){
    var head=block.querySelector('.bl-log-head');
    if(!head||head.querySelector('.bl-card-main'))return;
    var nameEl=head.querySelector('.bl-log-name');
    var name=nameEl?nameEl.textContent.replace(/^\[|\]$/g,''):'';
    var side=block.classList.contains('bl-enemy')?'enemy':'own';
    var m=(head.textContent||'').match(/兵力\s*([\d,]+)[\s\S]*撃破数\s*([\d,]+)[\s\S]*救援\s*([\d,]+)/);
    var troops=m?m[1]:'—',dealt=m?m[2]:'—',heal=m?m[3]:'—';
    var remain=m?parseInt(m[1].replace(/,/g,''),10):0;
    var hpPct=Math.max(0,Math.min(100,remain/100));
    var leader=head.querySelector('.bl-res-leader');
    var src=imgOf(name);
    head.innerHTML=(src?'<img src="'+esc(src)+'" data-b64="'+esc(src)+'.b64" alt="'+esc(name)+'" loading="lazy" decoding="async">':'')
     +'<div class="bl-card-main"><div class="bl-card-top">'
     +(leader?'<span class="bl-res-leader">大将</span>':'')
     +'<span class="bl-log-name">['+esc(name)+']</span><span class="bl-lv">Lv50</span></div>'
     +'<div class="bl-hpbar"><i style="width:'+hpPct+'%"></i></div></div>'
     +'<div class="bl-card-stats">'
     +'<div class="bl-stat"><span>兵力</span><b>'+esc(troops)+'</b></div>'
     +'<div class="bl-stat"><span>撃破数</span><b class="bl-num-fire">'+esc(dealt)+'</b></div>'
     +'<div class="bl-stat"><span>救援</span><b class="bl-num-heal">'+esc(heal)+'</b></div></div>';
    var act=document.createElement('div');
    act.className='bl-action-line';
    act.innerHTML='<span class="bl-'+side+'">['+esc(name)+']</span>'
     +'<span>行動開始</span><span class="bl-speed">速度 —</span>';
    head.after(act);
   });
   if(blocks.length&&!pane.querySelector('.bl-turn-end')){
    var turnNo=pid.replace(/^t/,'');
    var end=document.createElement('div');
    end.className='bl-turn-end';end.textContent='ターン'+turnNo+'終了';
    pane.appendChild(end);
    var order=document.createElement('div');
    order.className='bl-order';
    order.innerHTML=blocks.map(function(block,i){
     var nameEl=block.querySelector('.bl-log-name');
     var name=nameEl?nameEl.textContent.replace(/^\[|\]$/g,''):'';
     var side=block.classList.contains('bl-enemy')?'enemy':'own';
     var src=imgOf(name);
     return (i?'<span class="bl-order-arrow">›</span>':'')
      +'<span class="bl-order-item bl-order-'+side+'">'
      +(src?'<img src="'+esc(src)+'" data-b64="'+esc(src)+'.b64" alt="'+esc(name)+'" loading="lazy" decoding="async">':'')
      +'<b>'+(i+1)+'</b></span>';}).join('');
    pane.appendChild(order);
   }
  });
 }
 function render(){
  organize();
  var out=window.__simLastResult,data=window.__simBattleData;
  var banner=document.getElementById('bl-banner'),log=document.getElementById('bl-log');
  /* 再計算中・接続失敗時は旧代表ログを現在の編成の結果として出さない */
  if(window.__simEvalStatus==='loading'||window.__simEvalStatus==='error'
   ||!out||!out.ev||!data||!data.own||!data.own.length){
   /* 編成済みなのに結果が無い場合は「武将を選ぶ」と誤表示しない（2026-12-19実障害）。
      計算中／接続失敗を状態別に出し、利用者が次にやることを分かるようにする。 */
   var ownSelected=0;
   try{var st0=window.__simGetState&&window.__simGetState();
    ownSelected=st0&&st0.slots?st0.slots.filter(function(s){return s&&s.name;}).length:0;}catch(e){}
   var status=window.__simEvalStatus||'';
   var emptyMsg=!ownSelected?'武将を選ぶと対戦結果を表示します。'
    :status==='error'?'評価計算に接続できませんでした。少し時間をおいて再読み込みしてください（編成は保持されています）。'
    :'対戦結果を計算中です…';
   var emptySig='empty:'+ownSelected+':'+status;
   if(lastSig!==emptySig){lastSig=emptySig;
    banner.innerHTML='<div class="bl-banner bl-empty">'+emptyMsg+'</div>';
    log.innerHTML='';}
   return;
  }
  function sigOf(list){return (list||[]).map(function(p){
   return [p.name,p.totsu,p.heishu||'',(p.tacs||[]).map(function(tc){return tc.name;}).join('/')].join('|');});}
  var distSig=out.distribution?Object.assign({},out.distribution):null;
  var anchorLog=distSig&&distSig.anchorLog&&distSig.anchorLog.logHtml
   ?distSig.anchorLog:null;
  if(distSig)delete distSig.anchorLog;
  var anchorSig=anchorLog?[anchorLog.verdict,anchorLog.logHtml.length,
   anchorLog.logHtml.slice(0,200),anchorLog.logHtml.slice(-200)]:null;
  var sig=JSON.stringify([out.total,distSig,anchorSig,sigOf(data.own),
   data.enemy?sigOf(data.enemy):null,
   Math.round(out.ev.fire||0),out.enemyEv?Math.round(out.enemyEv.fire||0):0]);
  if(sig===lastSig)return;lastSig=sig;
  var ev=out.ev,totEv=Math.round((ev.fire||0)+(ev.healEff||ev.heal||0)+(ev.def||0));
  var d=out.distribution;
  var ownTurns=turnLines(data.own,'自軍'),enemyTurns=turnLines(data.enemy,'相手軍');
  /* 制御下の不発判定を配分より先に行う。不発・混乱逸れ・潰走武将の行へ
     ダメージ・回復が付く順序逆転の是正（2026-12-19フルスキャン①）。
     1パス目で挑発を含む通常攻撃対象を決め、2パス目で突撃戦法の
     対象・デバフ付与先を通常攻撃対象へ一致させる。 */
  assaultTargetMap=null;
  annotateEffects(data,ownTurns,enemyTurns);
  var normalTargetMap=computeNormalTargets(data,ownTurns,enemyTurns);
  ownTurns=turnLines(data.own,'自軍');enemyTurns=turnLines(data.enemy,'相手軍');
  assaultTargetMap=normalTargetMap;
  annotateEffects(data,ownTurns,enemyTurns);
  var troops=applyTroops(data,ownTurns,enemyTurns,out,normalTargetMap);
  var ownRemain=(d&&typeof d.remainOwn==='number')?d.remainOwn
   :troops.own.reduce(function(a,m){return a+m.remain;},0);
  var enemyRemain=(d&&typeof d.remainEnemy==='number')?d.remainEnemy
   :troops.enemy.reduce(function(a,m){return a+m.remain;},0);
  var teamStart=START_TROOPS*3;
  if(d){
   /* 誤差±小表示（2026-12-23表示改善）: Wilson区間（95%）の半幅。
      判定詳細側（simulator-core.js）の区間表示と同一計算。係数・試行回数は変更しない */
   var blErr=function(pct){
     var n=Number(d.trials)||0;if(!n||d.estimated||d.mirrorDraw)return '';
     var pr=Math.max(0,Math.min(1,(+pct||0)/100)),z=1.96;
     var den=1+z*z/n,half=z*Math.sqrt(pr*(1-pr)/n+z*z/(4*n*n))/den;
     return '<span class="bl-wdl-err">±'+(half*100).toFixed(1)+'%</span>';
   };
   banner.innerHTML='<div class="bl-banner">'
    +'<div class="bl-scope-head">全試行平均'+(d.trials?'（'+fmt(d.trials)+'回試行）':'')+'</div>'
    +'<div class="bl-wdl-cards">'
    +'<div class="bl-wdl-card bl-card-win"><span class="bl-wdl-label">シミュレーション勝率</span><b>'+Number(d.win).toFixed(1)+'%</b>'+blErr(d.win)+'</div>'
    +'<div class="bl-wdl-card bl-card-draw"><span class="bl-wdl-label">引分率</span><b>'+Number(d.draw).toFixed(1)+'%</b>'+blErr(d.draw)+'</div>'
    +'<div class="bl-wdl-card bl-card-lose"><span class="bl-wdl-label">敗率</span><b>'+Number(d.lose).toFixed(1)+'%</b>'+blErr(d.lose)+'</div></div>'
    +'<div class="bl-wdl-bar"><i class="bl-win" style="width:'+Number(d.win).toFixed(1)+'%"></i>'
    +'<i class="bl-draw" style="width:'+Number(d.draw).toFixed(1)+'%"></i>'
    +'<i class="bl-lose" style="width:'+Number(d.lose).toFixed(1)+'%"></i></div>'
    /* 引分要因（2026-12-21）: 引分率が高く、両軍の平均回復合計が大きい対面だけ
       結論1行を出す。回復が多い対面ほど引分が増える実戦傾向に基づく閾値で、
       集計の内訳は画面に出さない。判定詳細側（simulator-core.js）と条件・文言を同期。 */
    +(d.mirrorDraw?'<div class="bl-draw-reason">同一編成のため引き分け表示（完全一致ミラー）。1項目でも違う編成では通常の勝率表示に戻ります</div>'
      :((Number(d.draw)>=30&&(Number(d.avgHealOwn)||0)+(Number(d.avgHealEnemy)||0)>=15000)
      ?'<div class="bl-draw-reason">引分要因: 回復量が多い</div>':''))
    +'<div class="bl-remain-row bl-remain-own"><span class="bl-army-chip bl-chip-own">自軍</span><span class="bl-remain-num">残兵（平均） <b>'+fmt(ownRemain)+'</b>／'+fmt(teamStart)+'</span><div class="bl-bar bl-taken"><i style="width:'+(100*ownRemain/teamStart).toFixed(1)+'%"></i></div><span class="bl-remain-pct">'+(100*ownRemain/teamStart).toFixed(0)+'%</span></div>'
    +(data.enemy?'<div class="bl-remain-row bl-remain-enemy"><span class="bl-army-chip bl-chip-enemy">相手軍</span><span class="bl-remain-num">残兵（平均） <b>'+fmt(enemyRemain)+'</b>／'+fmt(teamStart)+'</span><div class="bl-bar bl-enemy-bar"><i style="width:'+(100*enemyRemain/teamStart).toFixed(1)+'%"></i></div><span class="bl-remain-pct">'+(100*enemyRemain/teamStart).toFixed(0)+'%</span></div>':'')
    +'<div class="bl-note">Lv50・開始兵力1人10,000想定'+(d.trials?'・'+fmt(d.trials)+'回試行':'')+'。同兵力想定の相対比較です。実戦の勝率ではありません。詳細は判定詳細へ。</div>'
    +(d.meta?'<div class="bl-note">計算モデル '+esc(d.meta.engine)+' '+esc(d.meta.calcVersion)+'・'+fmt(d.meta.trials)+'回試行・乱数は'+esc(d.meta.seedBasis)+'で、戦法だけを替えた比較では同じ乱数列を使います。</div>':'')
    +(COVERAGE_PANEL_ENABLED&&d.coverage?'<details class="bl-coverage"><summary>計算の内訳（全'+d.coverage.total+'件）'
      +'<span class="bl-cov-counts"><span class="bl-cov-badge bl-cov-modeled">反映済み '+d.coverage.modeled+'件</span>'
      +'<span class="bl-cov-badge bl-cov-partial">条件付き反映 '+((d.coverage.partial||0)+(d.coverage.mismatch||0))+'件</span>'
      +'<span class="bl-cov-badge bl-cov-unmodeled">未計算 '+d.coverage.unmodeled+'件</span></span></summary>'
      +[['partial','条件付き反映','主な効果は計算に入っています。入っていない分や推定で計算している分は、各行に書いています。'],
        ['unmodeled','未計算','計算に入っていない効果です。'],
        ['modeled','反映済み','説明文の効果が計算に入っています。']].map(function(g){
          var rows=(d.coverage.rows||[]).filter(function(r){return g[0]==='partial'?(r.status==='partial'||r.status==='mismatch'):r.status===g[0];});
          if(!rows.length)return '';
          return '<div class="bl-cov-group"><span class="bl-cov-badge bl-cov-'+g[0]+'">'+g[1]+' '+rows.length+'件</span>'
            +'<div class="bl-note">'+g[2]+'</div><ul>'
            +rows.map(function(r){return '<li>'+(r.side==='own'?'自軍':'相手軍')+' '+esc(r.holder)+'「'+esc(r.name)+'」'+(r.kind==='trait'?'（特性）':'')+(r.note?'：'+esc(r.note):'')+'</li>';}).join('')
            +'</ul></div>';}).join('')
      +'<div class="bl-note">装備特技・主義は個数換算、兵力差・士気・地形・施設の個別差は含みません。</div></details>':'')
    +(d.healEfficiency?'<div class="bl-heal-eff"><span class="bl-heal-eff-title">回復効率（全試行平均）</span>'
      +[['自軍',d.healEfficiency.own],['相手軍',d.healEfficiency.enemy]].map(function(x){var h=x[1]||{};return '<span class="bl-heal-eff-row"><b>'+x[0]+'</b> 理論回復 '+fmt(h.theoretical||0)+'／実効回復 '+fmt(h.effective||0)+'／効率 '+(h.efficiency==null?'—':Number(h.efficiency).toFixed(2))+'</span>';}).join('')
      +'<span class="bl-heal-eff-note">理論回復は負傷兵数で頭打ちになる前の回復量、実効回復は実際に兵力が戻った量です。</span></div>':'')
    +(d.tacticStats&&d.tacticStats.length?'<details class="bl-coverage"><summary>戦法別集計（'+esc(d.tacticStatsBasis||'全試行平均')+'・装備中の全戦法'+d.tacticStats.length+'件）</summary><div class="bl-ts-scroll"><table class="bl-ts"><thead><tr><th>軍</th><th>武将</th><th>戦法</th><th>発動</th><th>兵損</th><th>回復</th></tr></thead><tbody>'
      +d.tacticStats.map(function(x){var v=function(n){return n==null?'—':fmt(n);};return '<tr><td>'+(x.side==='own'?'自軍':'相手軍')+'</td><td>'+esc(x.holder)+'</td><td>'+esc(x.tactic)+'</td><td>'+v(x.fires)+'</td><td>'+v(x.damage)+'</td><td>'+v(x.heal)+'</td></tr>';}).join('')
      +'</tbody></table></div><div class="bl-note">「—」は未計算の戦法です。</div></details>':'')
    +'<div class="bl-report-cta"><strong>・実戦戦報の提供・照合</strong><span>実戦戦報と違う点があれば、編成と結果を添えて戦報窓口からお知らせください。照合して計算へ反映します。</span><a href="battle-report.html">戦報窓口へ</a></div></div>';
  }else{
   banner.innerHTML='<div class="bl-banner"><div class="bl-total">総合評価 '+Number(out.total).toFixed(2)+'</div>'
    +'<div class="bl-totev">総期待値 '+fmt(totEv)+'pt</div>'
    +'<div class="bl-note">総合評価・総期待値は編成比較用の計算スコアです。相手編成を選ぶとシミュレーション勝率と対戦結果を表示します。</div></div>';
  }
  if(anchorLog){
   /* 代表1戦ログ限定公開（段階3）: サーバー生成のアンカー方式ログ。
      勝率・残兵（平均）は上部バナーのv590分布のまま。ターンタブは
      ペインIDから合成し、旧ログと同じ表示切替を使う。 */
   var paneIds=[];
   anchorLog.logHtml.replace(/data-log-pane="([^"]+)"/g,function(m,id){
    if(paneIds.indexOf(id)<0)paneIds.push(id);return m;});
   if(!paneIds.some(function(id){return id===logTab;}))logTab='start';
   var tabHtml='<div class="bl-log-tabs" role="tablist">'+paneIds.map(function(id){
    var label=id==='start'?'合戦開始':'ターン'+id.slice(1);
    return '<button type="button" role="tab" data-log-tab="'+id+'" class="bl-tab-'+id+(id===logTab?' on':'')+'" aria-selected="'+(id===logTab)+'">'+label+'</button>';
   }).join('')+'</div>';
   log.innerHTML=anchorLog.logHtml.replace('<div class="bl-log-panes">',
     '<div class="bl-legend"><span class="bl-own">■自軍（武将・戦法・効果・兵損）</span><span class="bl-enemy">■相手軍（武将・戦法・効果・兵損）</span><span class="bl-heal-num">回復量は緑</span></div>'
     +tabHtml+'<div class="bl-log-panes">')
    +'<div class="bl-note">Lv50・開始兵力1人10,000（部隊30,000）想定の代表1戦のログです。勝率・残兵は全試行の平均です。</div>';
   decorateAnchorLog(log);
  }else{
   log.innerHTML=resultHtml(data,troops,ownTurns,enemyTurns)+'<h3 class="bl-h">ターンログ（代表1戦）</h3><div class="bl-note">代表1戦のシミュレーションです。実戦ログの再現ではありません。</div>'
    +'<div class="bl-legend"><span class="bl-own">■自軍（武将・戦法・効果・兵損）</span><span class="bl-enemy">■相手軍（武将・戦法・効果・兵損）</span><span class="bl-heal-num">回復量は緑</span></div>'+logHtml(data,ownTurns,enemyTurns,troops)
    +'<div class="bl-note">Lv50・開始兵力1人10,000（部隊30,000）想定の代表1戦のログです。勝率・残兵は全試行の平均です。</div>';
  }
  bindLogTabs(log);
 }
 organize();render();
 setInterval(render,700);
})();
