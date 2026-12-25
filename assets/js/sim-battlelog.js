/* 戦報形式表示: 対戦結果（勝敗バナー・推定ターンログ）／判定詳細（既存パネル）の2タブ。
   既存パネルは移動のみで中身は変えない。数値は __simLastResult と __simBattleData（武将別配分推定）を使う。 */
(function(){
 var res=document.getElementById('sim-result');if(!res)return;
 function esc(x){return String(x==null?'':x).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
 function fmt(n){return Math.round(n||0).toLocaleString('en-US');}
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
   var r=(typeof rate==='number'&&rate>0)?rate:35;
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
   var specs=x.effectSpec||x.supportSpec||[];
   if(!specs.length||specs.some(function(sp){return sp.staticSupport;}))return 10;
   return 20;
  }
  /* 突撃も戦法として通常攻撃より前に判定・表示する（戦法→通常攻撃） */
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
  '旋乾転坤':'恐慌','大智不智':'消沈','時は今':'時は今',
  '破天の轟':'火傷','一切皆空':'一揆','上州の黄斑':'消沈',
  '梅雪縦横':'水攻め','武者の覚え':'潰走','攻めの三左':'潰走',
  '満ちゆく月':'潰走','回山倒海':'潰走','五龍城忠弓':'潰走'};
 function dotSourceLabel(attackerMembers,targetName,foeLines){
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
  if(states.length)return states.join('・')+'による継続ダメージ';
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
  if(sources.length)return sources.join('・')+'による継続ダメージ';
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
 function applyTroops(data,ownTurns,enemyTurns,out){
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
     var m=String(sp.label||'').match(/(?:兵刃与ダメージ|通常攻撃ダメージ|与ダメージ)(\d+(?:\.\d+)?)%上昇/);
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
   var teppekiCharges={}; /* 鉄壁: side|name -> [{tactic,prob,left,until}] 実ログ形式の消費表示用 */
   for(var t=0;t<8;t++){
    initLines(t);
    ownTurns[t].forEach(function(x){var m=memberOf(own,x);
     if(m)x._snap={remain:m.remain,kills:m.kills,rescue:m.rescue};});
    enemyTurns[t].forEach(function(x){var m=memberOf(enemy,x);
     if(m)x._snap={remain:m.remain,kills:m.kills,rescue:m.rescue};});
    /* 副将潰走後はその武将の全行動を止める（計算側の生存人数比と同仕様）。
       判定はターン開始時点の残兵。状態効果行は表示のみのため対象外。 */
    [[ownTurns[t],own],[enemyTurns[t],enemy]].forEach(function(cfg){
     cfg[0].forEach(function(x){
      var m=memberOf(cfg[1],x);
      if(m&&m.remain<=0){x.dead=true;x.inactive=true;}
     });
    });
    var rt=rep.turns[t];
    /* 剣圧阻止（2026-12-23フルスキャン是正）: 阻止された通常攻撃・
       突撃行は配分前に不発として actShare を0にし、兵損は他行へ
       再配分する（表示兵損合計=計算総量を保つ）。 */
    var preventedNames={};
    (rt&&rt.events||[]).forEach(function(e){
     var pm=String(e).match(/^\[([^\]]+)\]「剣圧」効果により通常攻撃を阻止/);
     if(pm)preventedNames[pm[1]]=true;});
    if(Object.keys(preventedNames).length){
     ownTurns[t].concat(enemyTurns[t]).forEach(function(x){
      if(preventedNames[x.name]&&(x.what==='通常攻撃'||/突撃/.test(tacType(x.cls)))){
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
    function pickTargets(members,count,seedStr,pick,foeStats,provokeIdx,focus){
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
      var w=(i===0?0.35:1)*members[i].weight;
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
    var GRANT_DUR={'耐苦鍛錬':3,'機に乗ず':1,'金城湯池':1,'懐刀の謀臣':1,
     '陣前無我':1,'生死一顧':1,'罵詈雑言':1,'斗星北天':2,'殿軍奮戦':2};
    var grants=[];
    [[ownTurns,'自軍'],[enemyTurns,'相手軍']].forEach(function(cfg){
     for(var gt=0;gt<=t;gt++)(cfg[0][gt]||[]).forEach(function(x){
      if(x.inactive||x.dead||x.blockedBy)return;
      (x.effects||[]).forEach(function(e){
       if(!e||(e.kind!=='buff'&&e.kind!=='debuff'))return;
       var txt=e.text||'',tac=e.tactic||x.what;
       var dm=txt.match(/(\d+)ターン/);
       var dur=dm?parseInt(dm[1],10):(GRANT_DUR[tac]||1);
       if(t>=gt+dur)return;
       var base={holderSide:x.side,holderIdx:(typeof x.slotIdx==='number'?x.slotIdx:0),
        holderName:x.name,targetSide:e.side,targetName:e.name,tactic:tac};
       if(/挑発付与/.test(txt)){base.kind='provoke';grants.push(base);}
       else if(/牽制付与/.test(txt)){base.kind='restrain';grants.push(base);}
       else if(txt==='援護'||/肩代わり/.test(txt)){
        base.kind='support';
        var sm=txt.match(/(\d+)%肩代わり/);
        base.share=sm?parseInt(sm[1],10)/100:0.85;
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
    function focusFor(sd,x){
     var kind=x.what==='通常攻撃'?'provoke':'restrain';
     var g=grants.filter(function(gr){
      return gr.kind===kind&&gr.targetSide===sd.label
       &&gr.targetName===x.name&&gr.holderSide!==sd.label;})[0];
     if(!g)return null;
     var w=g.tactic==='斗星北天'?6:(kind==='provoke'?4:3);
     return {idx:g.holderIdx,weight:w};
    }
    function supportMapFor(sd){
     /* 被弾側（sd.foe）の中での移転: protectedIdx→{supporterIdx,share} */
     var foeLabel=sd.label==='自軍'?'相手軍':'自軍';
     var map={};
     grants.forEach(function(gr){
      if(gr.kind!=='support'||gr.protectedSide!==foeLabel
       ||gr.supporterSide!==foeLabel)return;
      var pi=sd.foe.map(function(m){return m.name;}).indexOf(gr.protectedName);
      var si=sd.foe.map(function(m){return m.name;}).indexOf(gr.supporterName);
      if(pi>=0&&si>=0&&pi!==si)
       map[pi]={supporterIdx:si,share:Math.min(0.85,gr.share||0.2)};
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
     if(divLines.length&&sd.divertedTotal>0){
      var divAlloc=allocInt(sd.divertedTotal,divLines.map(function(x){return Math.max(1,x.fire||1);}));
      divLines.forEach(function(x,di){
       x._divTotal=divAlloc[di];
       var allyIdx=sd.mine.map(function(m,i){return i;})
        .filter(function(i){return (typeof x.slotIdx==='number'?i!==x.slotIdx:sd.mine[i].name!==x.name)&&sd.mine[i].remain>0;});
       if(!allyIdx.length)allyIdx=[sd.mine.map(function(m){return m.name;}).indexOf(x.name)];
       x._divTargets=[allyIdx[Math.floor(hash01(sd.label+'|div|'+x.name+'|'+t)*allyIdx.length)]];
      });
     }
     var fireLines=sd.lines.filter(function(x){return x.fire>0;});
     if(takenTotal>0&&!fireLines.length&&sd.mine.length){
      var syn={side:sd.label,name:sd.mine[0].name,what:'通常攻撃',cls:'',fire:1,heal:0,
       rate:100,tgFire:1,tgHeal:1,speed:0,effects:[],dmgTroops:0,healTroops:0,seq:seq++};
      sd.lines.push(syn);fireLines=[syn];
     }
     var fireShares=fireLines.map(function(x){return actShare(x,'fire');});
     /* 相模の獅子の計略178%は「対象が既に鉄壁状態の場合」の条件分岐。
        付与対象の誰にも有効な鉄壁が残っていない発動では兵損を付けず、
        他行へ再配分する（鉄壁を剥がされた直後の貼り直しで山本勘助へ
        無表示ダメージが出た2026-12-25 J指摘の是正）。分岐成立時は
        損失行へ「相模の獅子」による計略ダメージと明記する。
        teppekiChargesは前ターンまでの付与・消費を反映済み。 */
     fireLines.forEach(function(x,li){
      if(x.what!=='相模の獅子'||!(fireShares[li]>0))return;
      var grantTargets=(x.effects||[]).filter(function(e){
       return e.kind==='buff'&&/鉄壁\d+(?:\.\d+)?%・\d+回分付与/.test(e.text||'');});
      var branch=grantTargets.some(function(e){
       return (teppekiCharges[sd.label+'|'+e.name]||[])
        .some(function(c){return c.left>0&&t<=c.until;});});
      if(branch)x._sagamiBranch=true;
      else fireShares[li]=0;
     });
     if(takenTotal>0&&fireShares.every(function(v){return v<=0;})){
      var nIdx=fireLines.map(function(x,i){return i;})
       .filter(function(i){return fireLines[i].what==='通常攻撃'
        &&!fireLines[i].inactive&&!fireLines[i].dead;})[0];
      if(typeof nIdx==='number')fireShares[nIdx]=1;
     }
     if(takenTotal>0&&fireShares.every(function(v){return v<=0;})){
      /* 全戦法不発でも代表過程の兵損は残る。発生源不明の独立行は
         作らず、配分せずに総量整合の残差として大将通常攻撃行の
         内訳へ寄せる（2026-12-25 J指摘: 発生源不明ダメージ0件）。 */
      sd._residualAll=true;
     }
     var lineDmg=allocInt(takenTotal,fireShares);
     /* 通常攻撃行のモデル上限（2026-12-25 J指摘是正）: 配分分母には
        常時・準備・不発戦法の寄与が入らないため通常攻撃へ配分が
        集中する。固定上限1,000ではバフ無しでも頭打ちになるため、
        武将別の計算式モデル値（normalCapFor）を上限とし、超過分は
        戦法行へ寄せると戦法1回分が膨らむので、発生源武将の
        「常時効果等による兵損」行へ寄せ、通常攻撃と同じ対象への
        単体表示として総量を変えない（実在しない連動攻撃名は使わない、
        2026-12-25 J指摘是正）。
        計算分布（calc）は不変。 */
     /* 超過分は独立行にせず、通常攻撃行の内訳（常時効果等による兵損）
        として同じ対象へ付ける。独立行だと不発戦法の下に全体攻撃の
        ような残差行が並び、発生源が読めない（2026-12-25 J指摘）。
        総量・残兵・分布は不変。 */
     fireLines.forEach(function(x,li){
      if(x.what!=='通常攻撃')return;
      var actor0=memberOf(sd.mine,x);
      var cap=normalCapFor(sd.label,x,actor0?actor0.remain:START_TROOPS);
      if(lineDmg[li]>cap){
       x._normalExcess=(x._normalExcess||0)+(lineDmg[li]-cap);
       lineDmg[li]=cap;}});
     fireLines.forEach(function(x,li){
      x._dmgTotal=lineDmg[li];
      var foeMembers=(sd.label==='自軍'?data.enemy:data.own)||[];
      var provokeIdx=-1;
      if(x.what==='通常攻撃')foeMembers.forEach(function(m,mi){
       if(mi>0&&(m.tacs||[]).some(function(tc){return tc.name==='罵詈雑言';}))provokeIdx=mi;});
      x._dmgTargets=pickTargets(sd.foe,x.tgFire||1,sd.label+'|'+x.name+'|'+x.what+'|'+t,
       x.tgPick,foeMembers.map(function(m){return m.stats||{};}),provokeIdx,
       focusFor(sd,x));
      x._supportMap=supportMapFor(sd);
     });
     var healedGross=sd.healed.reduce(function(a,v){return a+v;},0);
     var gunHealTotal=Math.min(healedGross,
      sd.gunHealed.reduce(function(a,v){return a+(v||0);},0));
     sd._gunHealTotal=gunHealTotal;
     var healedTotal=Math.max(0,healedGross-gunHealTotal);
     var healLines=sd.lines.filter(function(x){return x.heal>0;});
     if(healedTotal>0&&!healLines.length&&sd.mine.length){
      /* 回復行が無い側へ回復総量が来る場合（守禦Lv5等の軍学能力）。
         発生源行を作らないと回復が消えて残兵総量が代表過程とずれる。 */
      var synH={side:sd.label,name:sd.mine[0].name,what:'常時効果・軍学の回復',cls:'',fire:0,heal:1,
       rate:100,tgFire:1,tgHeal:2,speed:0,effects:[],dmgTroops:0,healTroops:0,seq:seq++};
      sd.lines.push(synH);healLines=[synH];
     }
     var healShares=healLines.map(function(x){return actShare(x,'heal');});
     if(healedTotal>0&&healShares.every(function(v){return v<=0;})){
      if(sd.mine.length){
       var synH2={side:sd.label,name:sd.mine[0].name,what:'常時効果・軍学の回復',cls:'',fire:0,heal:1,
        rate:100,tgFire:1,tgHeal:2,speed:0,effects:[],dmgTroops:0,healTroops:0,seq:seq++};
       sd.lines.push(synH2);healLines.push(synH2);
       healShares=healLines.map(function(x){return x===synH2?1:0;});
      }
     }
     var lineHeal=allocInt(healedTotal,healShares);
     healLines.forEach(function(x,li){
      x._healTotal=lineHeal[li];
     });
     sd._healLines=healLines;
     sd._healedTotal=healedGross;
    });
    /* 専用行の生成と兵力反映。継続ダメージは準備期間（行動前）、
       反撃は攻撃者の行動時、斉射・守禦は行動後（回復前）に置く。 */
    function extraLine(sideLabel,name,what,cls,speed,extra){
     var line={side:sideLabel,name:name,what:what,cls:cls||'',fire:0,heal:0,
      rate:100,tgFire:1,tgHeal:1,speed:speed,effects:[],dmgTroops:0,
      healTroops:0,seq:seq++,extraLine:extra};
     return line;
    }
    sides.forEach(function(sd){
     var foeTurns=sd.label==='自軍'?enemyTurns[t]:ownTurns[t];
     function applyTaken(arr,what,cls,speed,extra,inFoeBlock){
      (arr||[]).forEach(function(v,i){
       var m=sd.foe[i];if(!m||!(v>0))return;
       var delta=Math.min(v,m.remain);if(delta<1)return;
       m.remain-=delta;m.taken+=delta;
       var line=extraLine(inFoeBlock?sd.foeLabel:sd.label,
        inFoeBlock?m.name:(sd.mine[0]||m).name,
        typeof what==='function'?what(m,i):what,cls,speed,extra);
       line.dmgSide=sd.label;line.dmgTroops=delta;line._extraApplied=true;
       line.slotIdx=inFoeBlock?i:0;
       if(extra==='dot')line.prepEffect=true;
       line.effects.push({kind:'loss',side:sd.foeLabel,name:m.name,
        delta:delta,remain:m.remain});
       (inFoeBlock?foeTurns:sd.lines).push(line);
       var credit=extra==='counter'
        ?sd.mine.filter(function(y){return y.name==='足利義輝';})[0]
        :sd.mine[0];
       if(credit)credit.kills+=delta;
      });
     }
     applyTaken(sd.dotTaken,function(m){
      return dotSourceLabel(sd.label==='自軍'?data.own:data.enemy,m.name,foeTurns);
     },'',999,'dot',true);
     applyTaken(sd.counterTaken,'剣圧（反撃）','指揮',500,'counter',true);
     sd._applyGun=function(){
      applyTaken(sd.gunTaken,'斉射（軍学）','兵種',1,'gun',false);
      var total=0,requested=0;
      var line=extraLine(sd.label,(sd.mine[0]||{}).name||'','守禦（軍学）','兵種',0,'guard');
      line.dmgSide=sd.label; /* 守禦行の色は付与側で決める */
      (sd.gunHealed||[]).forEach(function(v,i){
       var m=sd.mine[i];if(!m||!(v>0))return;
       requested+=v;
       if(m.remain<=0)return;
       var delta=Math.min(v,START_TROOPS-m.remain);if(delta<1)return;
       m.remain+=delta;total+=delta;
       line.effects.push({kind:'heal',side:sd.label,name:m.name,
        delta:delta,remain:m.remain});
      });
      /* 回復キャップ余りは合成行（守禦行）へ寄せて総量を保持する */
      var capLeft=Math.max(0,requested-total);
      if(capLeft>0&&sd.mine[0])line.effects.push({kind:'healFull',side:sd.label,
       name:sd.mine[0].name,delta:capLeft,remain:sd.mine[0].remain});
      if(total+capLeft>0){line.healTroops=total+capLeft;line._extraApplied=true;
       sd.lines.push(line);if(sd.mine[0])sd.mine[0].rescue+=total;}
     };
    });
    var ordered=ownTurns[t].concat(enemyTurns[t]).slice()
     .sort(function(a,b){return (b.speed||0)-(a.speed||0)
      ||linePhase(a)-linePhase(b)||a.seq-b.seq;});
    /* ダメージ相: 行の兵損を対象人数（通常攻撃は単体）へ配分。
       大将潰走の時点で戦闘終了。以降の行動行は表示しない。 */
    var routedMid=false;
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
    ordered.forEach(function(x){
     if(routedMid&&!x._extraApplied){x.afterEnd=true;return;}
     var sd0=x.side==='自軍'?sides[0]:sides[1];
     if(x._extraApplied){
      if((own[0]&&own[0].remain<=0)||(enemy[0]&&enemy[0].remain<=0))routedMid=true;
      return;}
     if(x.diverted&&x._divTotal>0){
      /* 混乱で味方へ逸れた通常攻撃の兵損。計算側（_battle.js）で
         自軍被ダメ総量へ入っている分を、ここで味方損失として表示する。 */
      var dLeft=x._divTotal,dGuard=0;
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
        var m=sd0.mine[mi],delta=Math.min(dAlloc[ai],m.remain);
        if(delta<=0)return;
        m.remain-=delta;m.taken+=delta;x.dmgTroops+=delta;dProg+=delta;
        var prev=x.effects.filter(function(e){return e.kind==='loss'&&e.name===m.name&&e.side===sd0.label;})[0];
        if(prev){prev.delta+=delta;prev.remain=m.remain;}
        else x.effects.push({kind:'loss',side:sd0.label,name:m.name,delta:delta,remain:m.remain});
       });
       dLeft=0; /* 単体行のオーバーキルは消滅（再配分しない） */
       x._divTargets=dAlive;
      }
      if((own[0]&&own[0].remain<=0)||(enemy[0]&&enemy[0].remain<=0))routedMid=true;
      return;
     }
     if(!x._dmgTotal)return;
     var sd=sd0;
     var actor=memberOf(sd.mine,x);
     if(actor&&actor.remain<=0){x.dead=true;x.inactive=true;return;}
     var targets=(x._dmgTargets||[0]).slice();
     var left=x._dmgTotal,guard=0;
     /* 単体行（通常攻撃含む）は対象1名のみ。対象が既に潰走していたら
        単体再抽選し、オーバーキル分は他者へ再配分せず消滅させる。
        従来は対象死亡時に生存者全員へ配分され通常攻撃が複数対象化した
        （2026-12-25 J指摘是正）。 */
     var singleTarget=(x.tgFire||1)<=1;
     /* 1回の発動で同一武将へ複数回被弾判定を付けない（草木皆兵は
        敵2名なのに鉄壁無効化分の再配分で3名・北条3回被弾になった
        2026-12-25 J指摘）。矢石飛交などランダム回数の戦法だけ例外。
        無効化・オーバーキル分は総量整合の残差で回収する。 */
     var multiHitOk=(x.what==='矢石飛交');
     x._hitNames=x._hitNames||{};
     while(left>0&&guard++<6){
      var alive=targets.filter(function(mi){return sd.foe[mi]&&sd.foe[mi].remain>0
       &&(multiHitOk||!x._hitNames[sd.foe[mi].name]);});
      var wantCount=Math.max(1,x.tgFire||1);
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
      alive.forEach(function(mi){wmap[mi]=sd.foe[mi].weight;});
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
      var progressed=0;
      alive.forEach(function(mi,ai){
       var m=sd.foe[mi],delta=Math.min(alloc[ai],m.remain);
       if(delta<=0)return;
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
         teppeki:{tactic:ch.tactic,before:before,left:ch.left}});
        x._teppekiExclude=m.name; /* 無効化分は同行の他対象へ再配分し総量保持 */
        return;
       }
       m.remain-=delta;m.taken+=delta;x.dmgTroops+=delta;progressed+=delta;
       var prev=x.effects.filter(function(e){return e.kind==='loss'&&e.name===m.name&&e.side===sd.foeLabel&&!e.teppeki;})[0];
       if(prev){prev.delta+=delta;prev.remain=m.remain;}
       else x.effects.push({kind:'loss',side:sd.foeLabel,name:m.name,delta:delta,remain:m.remain,
        branchLabel:x._sagamiBranch?'「相模の獅子」による計略ダメージ':null,
        teppekiFail:(x._teppekiFail&&x._teppekiFail.name===m.name)?x._teppekiFail:null});
      });
      if(singleTarget){left=0;break;} /* オーバーキル消滅 */
      left-=progressed;
      if(!progressed)break;
      targets=alive;
     }
     /* 通常攻撃上限の超過分は通常攻撃行の内訳として同じ対象へ付ける。
        鉄壁判定も通常分と同様に行い、無効化・オーバーキル分は
        総量整合（残差の寄せ先）で回収する。 */
     if(x._normalExcess>0){
      var exTarget=(x.effects.filter(function(e){
        return e.kind==='loss'&&e.side===sd.foeLabel&&!e.teppeki;})[0]||{}).name;
      var exIdx=exTarget?sd.foe.map(function(m){return m.name;}).indexOf(exTarget)
       :(x._dmgTargets||[]).filter(function(mi){
         return sd.foe[mi]&&sd.foe[mi].remain>0;})[0];
      var exM=(typeof exIdx==='number'&&exIdx>=0)?sd.foe[exIdx]:null;
      if(exM&&exM.remain>0){
       /* 通常分が鉄壁で無効化された同一被弾では、超過分も同じ判定で
          無効化し鉄壁を二重消費しない */
       var mainTeppeki=x.effects.some(function(e){
        return e.kind==='loss'&&e.teppeki&&e.name===exM.name;});
       if(mainTeppeki){
        x.effects.push({kind:'loss',side:sd.foeLabel,name:exM.name,delta:0,
         remain:exM.remain,residual:true});
       }else{
       var exKey=sd.foeLabel+'|'+exM.name;
       var exList=(teppekiCharges[exKey]||[])
        .filter(function(c){return c.left>0&&t<=c.until;});
       if(exList.length&&hash01('teppeki|'+exKey+'|'+t+'|'+x.name+'|通常攻撃超過|'+exM.taken)>=exList[0].prob){
        x.effects.push({kind:'loss',side:sd.foeLabel,name:exM.name,delta:0,
         remain:exM.remain,residual:true,
         teppekiFail:{name:exM.name,tactic:exList[0].tactic,before:exList[0].left}});
        exList.forEach(function(c){c.left=0;});
        var exDelta0=Math.min(x._normalExcess,exM.remain);
        exM.remain-=exDelta0;exM.taken+=exDelta0;x.dmgTroops+=exDelta0;
        var exEff0=x.effects[x.effects.length-1];
        exEff0.delta=exDelta0;exEff0.remain=exM.remain;
       }else if(exList.length){
        var exCh=exList[0],exBefore=exCh.left;exCh.left--;
        x.effects.push({kind:'loss',side:sd.foeLabel,name:exM.name,delta:0,
         remain:exM.remain,residual:true,
         teppeki:{tactic:exCh.tactic,before:exBefore,left:exCh.left}});
       }else{
        var exDelta=Math.min(x._normalExcess,exM.remain);
        exM.remain-=exDelta;exM.taken+=exDelta;x.dmgTroops+=exDelta;
        x.effects.push({kind:'loss',side:sd.foeLabel,name:exM.name,
         delta:exDelta,remain:exM.remain,residual:true});
       }
       }
      }
     }
     if(actor)actor.kills+=x.dmgTroops;
     if((own[0]&&own[0].remain<=0)||(enemy[0]&&enemy[0].remain<=0))routedMid=true;
    });
    /* 斉射・守禦は両軍の行動後。斉射で大将が潰走したら回復しない。 */
    if(!routedMid)sides.forEach(function(sd){if(sd._applyGun)sd._applyGun();});
    if((own[0]&&own[0].remain<=0)||(enemy[0]&&enemy[0].remain<=0))routedMid=true;
    /* 回復相: 欠員の大きい対象から人数分へ配分。兵力最大なら回復0表示。
       潰走後は回復も行わず、兵力0の武将は回復対象にしない（復活させない）。 */
    ordered.forEach(function(x){
     var sd=x.side==='自軍'?sides[0]:sides[1];
     if(routedMid){if(sd._healLines.indexOf(x)>=0)x.afterEnd=true;return;}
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
        .sort(function(a,b){return b.v-a.v;})
        .slice(0,Math.max(1,x.tgHeal||1));
       if(healCandIdx)cand=cand.filter(function(o){return healCandIdx.indexOf(o.i)>=0;});
       else healCandIdx=cand.map(function(o){return o.i;});
       if(!cand.length)break;
       var alloc=allocInt(left,cand.map(function(o){return o.v;}));
       var progressed=0;
       cand.forEach(function(o,ai){
        var m=sd.mine[o.i],delta=Math.min(alloc[ai],o.v);
        if(delta<=0)return;
        m.remain+=delta;x.healTroops+=delta;progressed+=delta;
        var prev=x.effects.filter(function(e){return e.kind==='heal'&&e.name===m.name&&e.side===sd.label;})[0];
        if(prev){prev.delta+=delta;prev.remain=m.remain;}
        else x.effects.push({kind:'heal',side:sd.label,name:m.name,delta:delta,remain:m.remain});
       });
       left-=progressed;
       if(!progressed)break;
      }
      if(left>0){
       /* 回復キャップ余り・対象数超過分は合成行（回復超過分）へ寄せ、
          表示回復総量が計算総量と一致するよう保持する
          （2026-12-23フルスキャン是正） */
       x.effects.push({kind:'healFull',side:sd.label,name:x.name,
        delta:left,remain:actor?actor.remain:START_TROOPS});
       x.healTroops+=left;
      }
     }
     if(actor)actor.rescue+=x.healTroops;
     if(x.healTroops<=0&&!x.inactive
      &&sd.mine.every(function(m){return m.remain>=START_TROOPS;}))
      x.effects.push({kind:'healFull',side:sd.label,name:x.name,delta:0,remain:actor?actor.remain:START_TROOPS});
    });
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
     var dmgDiff=sd.taken.reduce(function(a,v){return a+v;},0)
      -appliedSum('loss',sd.foeLabel);
     if(dmgDiff<0){ /* 丸め超過分は最大の兵損行から差し引いて総量一致 */
      var trim=-dmgDiff;
      allLines.filter(function(x){return !x.afterEnd&&(x.effects||[]).some(function(e){
        return e.kind==='loss'&&e.side===sd.foeLabel&&e.delta>trim;});})
       .sort(function(a,b){return (b.dmgTroops||0)-(a.dmgTroops||0);})
       .slice(0,1).forEach(function(x){
        var e=x.effects.filter(function(y){return y.kind==='loss'&&y.side===sd.foeLabel;})
         .sort(function(a,b){return b.delta-a.delta;})[0];
        if(e){e.delta-=trim;e.remain+=trim;x.dmgTroops-=trim;
         var mm=sd.foe.filter(function(m){return m.name===e.name;})[0];
         if(mm){mm.remain+=trim;mm.taken-=trim;}
         var ac=(x.side===sd.label&&!x.diverted)?(x._extraApplied?sd.mine[0]:memberOf(sd.mine,x)):null;if(ac)ac.kills-=trim;}});
     }
     if(dmgDiff>0){
      /* 残差を生存者へ等分すると、不発戦法の下に全体攻撃のような
         発生源不明ダメージが並ぶ（武田信玄82×3、2026-12-25 J指摘）。
         大将の通常攻撃行（無ければ最大兵損行）の内訳として、その行の
         対象単体へ寄せる。総量・残兵・分布は不変。 */
      function hostTargetRemain(x){
       var nm=(x.effects.filter(function(e){
        return e.kind==='loss'&&e.side===sd.foeLabel&&!e.teppeki;})[0]||{}).name;
       var mm=nm?sd.foe.filter(function(m){return m.name===nm;})[0]:null;
       return mm?mm.remain:-1;}
      function hostAlive(x){return (!x._snap||x._snap.remain>0)&&!x.blockedBy;}
      var hostCands=sd.lines.filter(function(x){
        return !x.inactive&&!x.dead&&!x.afterEnd&&!x.diverted&&hostAlive(x)
         &&!x.extraLine&&!x.stateEffect&&!x.prepPhase
         &&(x.dmgTroops||0)>0;})
       .sort(function(a,b){
        var an=(a.what==='通常攻撃'&&a.slotIdx===0)?1:0;
        var bn=(b.what==='通常攻撃'&&b.slotIdx===0)?1:0;
        return bn-an||(b.dmgTroops||0)-(a.dmgTroops||0);});
      var host=hostCands.filter(function(x){
        return hostTargetRemain(x)>=dmgDiff;})[0]||hostCands[0]
       ||sd.lines.filter(function(x){
         return x.slotIdx===0&&!x.dead&&!x.afterEnd&&!x.stateEffect&&hostAlive(x)
          &&!x.diverted&&!(x.extraLine&&x.dmgSide&&x.dmgSide!==sd.label);})[0]
       ||sd.lines.filter(function(x){
         return !x.dead&&!x.afterEnd&&!x.stateEffect&&!x.diverted&&hostAlive(x)
          &&!(x.extraLine&&x.dmgSide&&x.dmgSide!==sd.label);})[0]
       ||sd.lines.filter(function(x){
         /* 大将潰走ターンで全行afterEndでも、残差の発生源行自体は
            表示へ戻して内訳として付ける（独立残差行を作らない） */
         return !x.dead&&!x.stateEffect&&!x.diverted&&!x.extraLine&&hostAlive(x)
          &&(x.dmgTroops||0)>0;})
        .sort(function(a,b){return (b.dmgTroops||0)-(a.dmgTroops||0);})[0];
      if(host&&host.afterEnd)host.afterEnd=false;
      var foeAlive=sd.foe.map(function(m,i){return i;})
       .filter(function(i){return sd.foe[i].remain>0;});
      if(!foeAlive.length)foeAlive=[0];
      var hostTargetName=host?(host.effects.filter(function(e){
        return e.kind==='loss'&&e.side===sd.foeLabel&&!e.teppeki;})[0]||{}).name:null;
      var targetIdx=hostTargetName
       ?sd.foe.map(function(m){return m.name;}).indexOf(hostTargetName):-1;
      if(targetIdx<0||!sd.foe[targetIdx]||sd.foe[targetIdx].remain<=0)
       targetIdx=foeAlive.slice().sort(function(a,b){
        return sd.foe[b].remain-sd.foe[a].remain;})[0];
      var dLeft=dmgDiff;
      var orderIdx=[targetIdx].concat(foeAlive.filter(function(i){
       return i!==targetIdx;}).sort(function(a,b){
        return sd.foe[b].remain-sd.foe[a].remain;}));
      var dApplied=0;
      orderIdx.forEach(function(mi){
       if(dLeft<=0)return;
       var m=sd.foe[mi];if(!m)return;
       var delta=Math.min(dLeft,m.remain);
       if(delta<=0)return;
       m.remain-=delta;m.taken+=delta;dLeft-=delta;dApplied+=delta;
       var eff={kind:'loss',side:sd.foeLabel,name:m.name,
        delta:delta,remain:m.remain,residual:true};
       if(host){host.effects.push(eff);host.dmgTroops+=delta;}
      });
      if(dLeft>0&&sd.foe[targetIdx]){
       var m2=sd.foe[targetIdx];
       var eff2={kind:'loss',side:sd.foeLabel,name:m2.name,
        delta:dLeft,remain:m2.remain,residual:true};
       if(host){host.effects.push(eff2);host.dmgTroops+=dLeft;}
       dApplied+=dLeft;dLeft=0;
      }
      if(!host&&dApplied>0){
       /* 寄せ先行が無い異常系のみ独立行（単体対象）。総当たり検査で
          発生源不明ダメージ行として検出される。 */
       var dLine={side:sd.label,name:sd.mine[0]?sd.mine[0].name:'',
        what:(sd.mine[0]?sd.mine[0].name:'')+'の常時効果等による兵損',
        cls:'',fire:0,heal:0,rate:100,
        tgFire:1,tgHeal:1,speed:0,effects:[],dmgTroops:dApplied,healTroops:0,
        seq:seq++,slotIdx:0,_extraApplied:true};
       var tm=sd.foe[targetIdx];
       if(tm)dLine.effects.push({kind:'loss',side:sd.foeLabel,name:tm.name,
        delta:dApplied,remain:tm.remain,residual:true});
       sd.lines.push(dLine);
       if(sd.mine[0])sd.mine[0].kills+=dApplied;
      }else if(host&&dApplied>0){
       var hostActor=memberOf(sd.mine,host);
       if(hostActor)hostActor.kills+=dApplied;
      }
     }
     {
      var healDiff=sd.healed.reduce(function(a,v){return a+v;},0)
       -appliedSum('heal',sd.label)-appliedSum('healFull',sd.label);
      if(healDiff>0&&sd.mine[0]){
       var hLine={side:sd.label,name:sd.mine[0].name,
        what:'常時効果・軍学の回復',cls:'',fire:0,heal:0,rate:100,
        tgFire:1,tgHeal:3,speed:0,effects:[],dmgTroops:0,healTroops:0,
        seq:seq++,slotIdx:0,_extraApplied:true};
       var missing=sd.mine.map(function(m){
        return m.remain>0?Math.max(0,START_TROOPS-m.remain):0;});
       var hAlloc=allocInt(healDiff,missing.map(function(v){return v||0;}));
       sd.mine.forEach(function(m,i){
        var delta=Math.min(hAlloc[i],missing[i]);
        if(delta<=0)return;
        m.remain+=delta;hLine.healTroops+=delta;
        hLine.effects.push({kind:'heal',side:sd.label,name:m.name,
         delta:delta,remain:m.remain});});
       var hLeft=healDiff-hLine.healTroops;
       if(hLeft>0){
        hLine.effects.push({kind:'healFull',side:sd.label,name:sd.mine[0].name,
         delta:hLeft,remain:sd.mine[0].remain});
        hLine.healTroops+=hLeft;}
       if(hLine.healTroops>0){sd.lines.push(hLine);sd.mine[0].rescue+=hLine.healTroops;}
      }
     }
    });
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
   /* 武将別残兵・被ダメ・回復は代表過程のサーバー値を正とし、配分推定で
      上書きしない。勝敗も代表過程の結果をそのまま使う（ログ側再判定で
      代表戦と食い違う不具合の是正、2026-12-19フルスキャン①）。 */
   var lastRep=rep.turns[rep.turns.length-1];
   if(lastRep){
    [[own,lastRep.remainOwn,'healedOwn'],[enemy,lastRep.remainEnemy,'healedEnemy']]
     .forEach(function(cfg){
      cfg[0].forEach(function(m,i){
       var healedCum=rep.turns.reduce(function(a,rt2){return a+(rt2[cfg[2]][i]||0);},0);
       m.remain=Math.min(START_TROOPS,Math.max(0,cfg[1][i]||0));
       m.rescue=healedCum;
       m.taken=Math.max(0,START_TROOPS-m.remain+healedCum);
      });
      var repTotal=cfg[1].reduce(function(a,v){return a+Math.max(0,v||0);},0);
      var sumRemain=cfg[0].reduce(function(a,m){return a+m.remain;},0);
      var adj=repTotal-sumRemain;
      if(adj!==0&&cfg[0].length){
       var mi=cfg[0].reduce(function(bi,m,i){
        return (adj>0?(START_TROOPS-m.remain)>(START_TROOPS-cfg[0][bi].remain)
         :m.remain>cfg[0][bi].remain)?i:bi;},0);
       var before=cfg[0][mi].remain;
       cfg[0][mi].remain=Math.min(START_TROOPS,Math.max(0,before+adj));
       cfg[0][mi].taken=Math.max(0,cfg[0][mi].taken-(cfg[0][mi].remain-before));
      }
     });
   }
   /* 与ダメ表総量をログ兵損（逸れ除く）と一致させる（帰属丸め是正） */
   [[own,'相手軍'],[enemy,'自軍']].forEach(function(cfg){
    var loss=0,div=0;
    ownTurns.concat(enemyTurns).forEach(function(lines){
     lines.forEach(function(x){
      if(x.afterEnd)return;
      (x.effects||[]).forEach(function(e){
       if(e.kind==='loss'&&e.side===cfg[1]){loss+=e.delta||0;
        if(x.diverted)div+=e.delta||0;}});});});
    var dealt=cfg[0].reduce(function(a,m){return a+m.kills;},0);
    var diff=(loss-div)-dealt;
    /* 差分は大将だけへ寄せず、与ダメの大きい武将から順に調整する
       （大将与ダメが小さい編成で0クランプされ表とログがずれた是正） */
    if(diff>0&&cfg[0][0])cfg[0][0].kills+=diff;
    else if(diff<0){
     var rest=-diff;
     cfg[0].slice().sort(function(a,b){return b.kills-a.kills;})
      .forEach(function(m){
       var cut=Math.min(rest,m.kills);m.kills-=cut;rest-=cut;});
    }
   });
   var repEndedTurn=(typeof rep.result==='number'&&rep.result!==0)
    ?rep.turns.length-1:endedTurn;
   return {own:own,enemy:enemy,turnRemain:turnRemain,rep:true,repEvents:rep.turns.map(function(rt){return rt.events||[];}),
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
  (list||[]).forEach(function(p,pi){
   var pIdx=(typeof p.slotIdx==='number'?p.slotIdx:pi);
   var tacFire=(p.tacs||[]).reduce(function(a,t){return a+(t.fire||0);},0);
   var tacHeal=(p.tacs||[]).reduce(function(a,t){return a+(t.heal||0);},0);
   var fireScale=p.agg&&p.agg.fire? p.v.fire/p.agg.fire:0;
   var healScale=p.agg&&p.agg.heal? p.v.heal/p.agg.heal:0;
   var base=(p.baseFire||0)*fireScale;
   /* 受動・発動率100%の常時連撃（東国無双の麗）は毎ターン通常攻撃2回。
      戦法寄与として配分された追加1回分を2回目の通常攻撃へ移し、
      合計火力を変えずに行数だけ実仕様へ合わせる（2026-12-22 J指示）。 */
   var permRen=(p.tacs||[]).filter(function(tc){
    return tc.rate>=100&&/受動/.test(tc.cls||'')
     &&(tc.effectSpec||tc.supportSpec||[]).some(function(sp){
      return /連撃2回付与（戦闘中）/.test(sp.label||'');});})[0];
   var normalFire=base+(permRen?(permRen.fire||0)*fireScale:0);
   var normalCount=permRen?2:1;
   for(var t=0;t<8;t++){
    for(var na=0;na<normalCount;na++){
     if(normalFire>10)turns[t].push({side:side,name:p.name,slotIdx:pIdx,what:'通常攻撃',cls:'',fire:normalFire/8/normalCount,heal:0,rate:100,tgFire:1,tgHeal:1,speed:(p.stats||{})['速度']||0,rengeki:!!permRen});
    }
   }
   (p.tacs||[]).forEach(function(tc){
    var prep=Math.min(7,tc.prep||0),w=[],sum=0;
    var seq=activationSequence(side,p.name,tc.name,tc.cls,tc.rate,prep,
     tc.cooldown||0,tc.rateDecay||0,tc.rateDecayMax||0);
    /* 指揮・発動率30%（樽俎折衝）等、常時分類でも発動率が100未満なら
       ターンごとに発動判定する。条件発動の指揮は表示ラベルで明示する。 */
    if(isStaticTac(tc.cls)&&tc.rate&&tc.rate<100){
     seq=seq.map(function(v,t4){
      return hash01(side+'|'+p.name+'|'+tc.name+'|'+t4)<tc.rate/100?'on':'off';});
    }
    var expAct=expectedActivations(tc.rate,prep,tc.cooldown||0,
     tc.rateDecay||0,tc.rateDecayMax||0);
    var actBoost=expAct>0?Math.max(1,8*Math.min(100,tc.rate||35)/100/expAct):1;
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
     if(seq[t3]==='prep'){turns[t3].push({side:side,name:p.name,slotIdx:pIdx,what:tc.name,cls:tc.cls||'',fire:0,heal:0,rate:tc.rate||0,tgFire:tc.tgFire||1,tgHeal:tc.tgHeal||1,speed:(p.stats||{})['速度']||0,prepPhase:true});continue;}
     if(!w[t3]&&seq[t3]!=='cooldown')continue;
     /* 剣圧（公方之太刀）は付与のみで即時ダメージが無いため、
        義輝ブロックへ兵損配分を付けない。反撃は敵の通常攻撃時の
        イベント行で表示する（2026-12-23 J指摘）。 */
     /* 指揮・受動・兵種・陣形の常時効果は開始前適用のため、その行へ
        兵損を付けると戦法ダメージに見える。継続ダメージ（dot）を持つ
        もの以外は兵損配分を付けず、総量は能動・通常攻撃側へ寄せる。 */
     var f=(tc===permRen||tc.counterOnly
      ||(isStaticTac(tc.cls)&&!(tc.dot>0))?0:(tc.fire||0)*fireScale*w[t3]/sum),h=(tc.heal||0)*healScale*w[t3]/sum;
     var specs=tc.effectSpec||tc.supportSpec||[];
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
      :(f>5||h>5||(tc.ctrl||0)>5||(tc.support||0)>5||(tc.def||0)>5||specNow||isActiveTac(tc.cls)))
      turns[t3].push({side:side,name:p.name,slotIdx:pIdx,what:tc.name,cls:tc.cls||'',fire:f,heal:h,ctrl:tc.ctrl||0,def:tc.def||0,support:tc.support||0,effectSpec:specs,supportSpec:specs,rate:tc.rate||0,tgFire:tc.tgFire||1,tgHeal:tc.tgHeal||1,tgPick:tc.tgPick||'',tgHealSelf:tc.tgHealSelf||0,tgHealExcludeSelf:tc.tgHealExcludeSelf||0,conditional:!!tc.conditional,counterOnly:!!tc.counterOnly,speed:(p.stats||{})['速度']||0,actBoost:actBoost,
       cooldownPhase:seq[t3]==='cooldown',
       inactive:seq[t3]!=='on'});
    }
   });
   void tacFire;void tacHeal;
  });
  return turns;
 }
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
 function chipOf(x){
  var type=(x.cls||'').split('｜')[0].replace(/（.*?）/g,'');
  /* 戦法名・分類は発動側の色（自軍青・相手軍赤）。実ゲーム画像準拠。 */
  var sideCls=(x.dmgSide||x.side)==='自軍'?'bl-chip-own':'bl-chip-enemy';
  return '<span class="bl-chip '+sideCls+'">'+(type?'<i>'+esc(type)+'</i>':'')+esc(x.what)+'</span>';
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
  var turnDealt=lines.reduce(function(a,x){return a+(x.afterEnd?0:(x.dmgTroops||0));},0);
  var turnHeal=lines.reduce(function(a,x){return a+(x.afterEnd?0:(x.healTroops||0));},0);
  var speed=Math.max.apply(null,lines.filter(function(x){return !x.extraLine;}).map(function(x){return x.speed||0;}).concat([0]));
  var seenDead=false;
  var hasActLine=lines.some(function(x){return !x.dead&&!x.stateEffect&&!x.afterEnd;});
  var rows=lines.map(function(x){
   if(x.dead&&x.stateEffect)return '';
   if(x.dead){if(seenDead||hasActLine)return '';seenDead=true;}
   var act,actCls;
   if(x.dead){act='潰走（行動不可）';actCls='bl-act-off';}
   else if(x.prepPhase){act='発動準備';actCls='bl-act-prep';}
   else if(x.diverted){act='通常攻撃（混乱で味方へ）';actCls='bl-act-off';}
   else if(x.what==='通常攻撃'&&!x.inactive){act='通常攻撃';actCls='bl-act-normal';}
   else if(x.inactive){
    /* 実ゲーム文型: 無策=能動戦法発動不可、封撃=通常攻撃不可、
       麻痺・威圧=行動不能、確率不発はその旨を明記する */
    act=x.blockedBy==='剣圧封撃'?(x.what==='通常攻撃'?'通常攻撃は剣圧封撃で不発':x.what+'は剣圧封撃で不発')
     :x.blockedBy==='無策'?'能動戦法発動不可'
     :x.blockedBy==='封撃'?'通常攻撃不可'
     :(x.blockedBy==='麻痺'||x.blockedBy==='威圧')?'行動不能（'+x.blockedBy+'）'
     :x.blockedBy?x.blockedBy+'で不発'
     :(x.cooldownPhase?'再発動不可で不発':'確率により不発');
    actCls='bl-act-off';}
   else if(x.extraLine){
    act=x.extraLine==='counter'?'反撃（剣圧を消費）'
     :x.extraLine==='dot'?'準備期間の'+x.what
     :x.extraLine==='gun'?'斉射（行動後）':'守禦（行動後・回復）';
    actCls='bl-act-on '+((x.dmgSide||(side==='own'?'自軍':'相手軍'))==='自軍'?'bl-own':'bl-enemy');}
   else if(x.counterOnly){
    /* 公方之太刀は開始時に剣圧を付与するだけで即時ダメージは無い。
       2ターン目以降は付与済みであることと消費条件を明示する。 */
    act=turnIndex===0?'剣圧を付与（相手全体に3スタック）'
     :'剣圧付与済み（残スタックは相手の通常攻撃で消費）';
    actCls='bl-act-on '+(side==='own'?'bl-own':'bl-enemy');}
   else if(isStaticTac(x.cls)){
    /* 回復を含む常時戦法は、回復が戦闘開始前発動と読めないようラベルを分ける。
       付与（統率上昇・回生付与等）は開始前、回復数値はターン内被ダメージ後。 */
    var hasHeal=(x.heal||0)>0||(x.effects||[]).some(function(e){return e.kind==='heal'||e.kind==='healFull';});
    act=(x.conditional?'条件を満たす間、効果が適用中'
     :hasHeal?'常時効果が適用中（回復は被ダメージ後）'
     :(turnIndex===0?'常時効果を適用済み（戦闘開始前）':'常時効果が適用中'));
    actCls='bl-act-on '+(side==='own'?'bl-own':'bl-enemy');}
   else if(/(常時効果等による兵損|継続ダメージ・常時効果|常時効果・軍学の回復)$/.test(x.what)){act=x.what;actCls='bl-act-on '+(side==='own'?'bl-own':'bl-enemy');}
   else{act='発動'+(x.rate&&x.rate<100?'　発動確率「'+Number(x.rate).toFixed(2)+'%」':'');actCls='bl-act-on '+(side==='own'?'bl-own':'bl-enemy');}
   var eff=(x.dead?[]:(x.effects||[])).map(function(e){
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
    var remainHtml=typeof e.remain==='number'
     ?'（'+fmt(e.remain)+'）':'';
    var healRemainHtml=typeof e.remain==='number'
     ?'（<span class="bl-heal-num">'+fmt(e.remain)+'</span>）':'';
    if(e.kind==='buff'||e.kind==='debuff'){
     /* 連動・常時効果は発生源戦法名と対象武将を必ず明記する
        （2026-12-25 J指示: 戦法名による連動効果と記載しないと、
        どの武将がどの戦法の連動効果を受けたかわからない） */
     if(/^連動攻撃/.test(e.text||'')&&e.tactic)
      return '<div class="bl-log-eff">'+who+'<span class="bl-eff-delta '+grantCls+'">'
       +'「'+esc(e.tactic)+'」による連動効果（'+esc(e.text)+'）を発動</span></div>';
     if(/^連撃(\d+(?:\.\d+)?%)?付与$/.test(e.text||''))
      return '<div class="bl-log-eff">'+who+'<span class="bl-eff-delta '+grantCls+'">'
       +'「<span class="bl-eff-name">連撃</span>」効果付与済み</span></div>';
     var tgm=String(e.text||'').match(/^鉄壁(\d+(?:\.\d+)?)%・(\d+)回分付与$/);
     if(tgm)return '<div class="bl-log-eff">'+who+'<span class="bl-eff-delta '+grantCls+'">'
      +'「<span class="bl-eff-name">鉄壁（'+tgm[2]+'）</span>」効果付与済み</span></div>';
     if(/発動率\d+(?:\.\d+)?%上昇$/.test(e.text||'')&&e.tactic)
      return '<div class="bl-log-eff">'+who+'<span class="bl-eff-delta '+grantCls+'">「'
       +esc(e.tactic)+'」による「能動戦法発動確率増加」効果を発動</span></div>';
     if(e.rateUp)return '<div class="bl-log-eff">'+who+'<span class="bl-eff-delta '+grantCls+'">「'
      +esc(e.rateUp.tac)+'」発動確率「'+e.rateUp.up.toFixed(2)+'%」'
      +(e.rateUp.base!=null?'（'+(e.rateUp.base+e.rateUp.up).toFixed(2)+'%）':'')
      +'上昇</span></div>';
     return '<div class="bl-log-eff">'+who+'<span class="bl-eff-delta '+grantCls+'">'
      +(e.tactic?'「'+esc(e.tactic)+'」による':'')
      +'「'+esc(e.text||(e.kind==='buff'?'強化付与':'弱体付与'))+'」効果を発動</span></div>';}
    if(e.kind==='healFull'){
     if(e.delta>0)return '<div class="bl-log-eff">'+who+'<span class="bl-eff-delta '+targetCls+'">'
      +'<span class="bl-heal-num">'+fmt(e.delta)+'</span>'
      +healRemainHtml+'兵力を回復（超過分）</span></div>';
     return '<div class="bl-log-eff">'+who+'<span class="bl-eff-delta '+targetCls+'">'
      +'<span class="bl-heal-num">0</span>'
      +healRemainHtml+'兵力を回復</span><span class="bl-eff-sub">兵力最大のため回復0</span></div>';}
    if(e.kind==='loss'&&e.teppeki)
     return '<div class="bl-log-eff">'
      +(e.residual?'<span class="bl-eff-sub">常時効果等による兵損</span>':'')+who+'<span class="bl-eff-delta '+targetCls+'">「'
      +esc(e.teppeki.tactic)+'」による「<span class="bl-eff-name">鉄壁（'+e.teppeki.before
      +'）</span>」効果を発動</span></div>'
      +'<div class="bl-log-eff">'
      +(e.residual?'<span class="bl-eff-sub">常時効果等による兵損</span>':'')
      +who+'<span class="bl-eff-delta '+targetCls+'">は兵力を0'
      +remainHtml+'損失</span></div>'
      +(e.teppeki.left<=0?'<div class="bl-log-eff">'+who
       +'<span class="bl-eff-delta '+targetCls+'">「<span class="bl-eff-name">鉄壁</span>」効果が消失</span></div>':'');
    if(e.kind==='loss')
     return (e.teppekiFail?'<div class="bl-log-eff">'+who
       +'<span class="bl-eff-delta '+targetCls+'">「'+esc(e.teppekiFail.tactic)
       +'」による「<span class="bl-eff-name">鉄壁（'+e.teppekiFail.before
       +'）</span>」効果が確率により不発</span></div>'
       +'<div class="bl-log-eff">'+who+'<span class="bl-eff-delta '+targetCls
       +'">「<span class="bl-eff-name">鉄壁</span>」効果が消失</span></div>':'')
      +'<div class="bl-log-eff">'
      +(e.residual?'<span class="bl-eff-sub">常時効果等による兵損</span>':'')
      +(e.branchLabel?'<span class="bl-eff-sub">'+esc(e.branchLabel)+'</span>':'')
      +who+'<span class="bl-eff-delta '+targetCls+'">は兵力を'
      +fmt(e.delta)+remainHtml+'損失</span></div>';
    return '<div class="bl-log-eff">'+who
     +'<span class="bl-eff-delta '+targetCls+'">'
     +(x.tgHealSelf&&x.what?'「'+esc(x.what)+'」による連動効果（兵力回復）':'')
     +'<span class="bl-heal-num">'+fmt(e.delta)+'</span>'
     +healRemainHtml+'兵力を回復</span>'
     +'<span class="bl-eff-timing">ターン内回復（被ダメージ後）</span>'
     +'</div>';
   }).join('');
   if(x.stateEffect){
    var parts=x.stateParts&&x.stateParts.length?x.stateParts
     :[{text:x.stateEffect,grantSide:x.side}];
    var partsHtml=parts.map(function(pt){
     var gCls=pt.grantSide==='自軍'?'bl-own':'bl-enemy';
     var txt=esc(pt.text).replace(/\[([^\]]+)\]/g,function(m,nm){
      return '<span class="'+(side==='own'?'bl-own':'bl-enemy')+'">['+nm+']</span>';});
     return '<span class="bl-state-eff '+gCls+'">'+txt+'</span>';
    }).join('<span class="bl-state-sep">／</span>');
    return '<div class="bl-log-row"><span class="bl-prep-label">準備期間</span>'+partsHtml+'</div>';}
   if(x.eventText)return '<div class="bl-log-row bl-event-row">'+x.eventText+'</div>';
   return '<div class="bl-log-row">'+(x.prepEffect?'<span class="bl-prep-label">準備期間</span>':'')
    +((x.what==='通常攻撃'||/(常時効果等による兵損|継続ダメージ・常時効果|常時効果・軍学の回復)$/.test(x.what))?'':chipOf(x))
    +'<span class="bl-log-act '+actCls+'">'+act+'</span></div>'+eff;
  }).join('');
  return '<div class="bl-log-block bl-'+side+'"><div class="bl-log-head">'+img
   +(isLeaderBlock?'<span class="bl-res-leader">大将</span>':'')
   +'<span class="bl-log-name">['+esc(name)+']</span>'
   +'<span class="bl-side bl-'+side+'">'+(side==='own'?'自軍':'相手軍')+'</span>'
   +(snap?'<span class="bl-log-stats">ターン開始時点　兵力 <b>'+fmt(snap.remain)+'</b>　累計撃破 <b class="bl-num-fire">'+fmt(snap.kills)+'</b>　累計回復 <b class="bl-num-heal">'+fmt(snap.rescue)+'</b>'+(speed?'　速度 <b>'+fmt(speed)+'</b>':'')+'　このターン 与ダメ <b class="bl-num-fire">'+fmt(turnDealt)+'</b>　回復 <b class="bl-num-heal">'+fmt(turnHeal)+'</b></span>':'')
   +'</div>'+rows+'</div>';
 }
 function turnPane(lines,enemyLines,hasEnemy,remain,turnIndex,events){
  /* 剣圧付与の三重表示を集約（2026-12-23フルスキャン是正）:
     対象ごとの発動行＋スタック付与行＋相手全体行を1行へまとめる。
     サーバーイベント自体は変えない。 */
  if(events&&events.some(function(e){return /剣圧3スタック付与/.test(e);})){
   var grantAggDone=false;
   events=events.filter(function(e){
    if(/剣圧3スタック付与|剣圧を付与（相手全体に3スタック）/.test(e))return false;
    if(/「公方之太刀」による「剣圧」効果を発動/.test(e)){
     if(grantAggDone)return false;grantAggDone=true;}
    return true;}).map(function(e){
    return /「公方之太刀」による「剣圧」効果を発動/.test(e)
     ?'[足利義輝]「公方之太刀」による「剣圧」効果を発動（相手全体に3スタック付与）':e;});
  }
  var all=lines.concat(enemyLines).filter(function(x){return !x.afterEnd;});
  var tf=all.filter(function(x){return (x.dmgSide||x.side)==='自軍'&&!x.diverted;}).reduce(function(a,x){return a+(x.dmgTroops||0)-(x._tfExclude||0);},0);
  var ef=all.filter(function(x){return (x.dmgSide||x.side)==='相手軍'&&!x.diverted;}).reduce(function(a,x){return a+(x.dmgTroops||0)-(x._tfExclude||0);},0);
  /* 剣圧の阻止成功時は通常攻撃行を出さず、後続の突撃・乱舞も不発。
     反撃ダメージのみ発生する（2026-12-23 J指摘）。 */
  var preventedNames={};
  (events||[]).forEach(function(e){
   var pm=e.match(/^\[([^\]]+)\]「剣圧」効果により通常攻撃を阻止/);
   if(pm)preventedNames[pm[1]]=true;});
  if(Object.keys(preventedNames).length){
   var nameSides={};
   all.forEach(function(x){nameSides[x.name]=nameSides[x.name]||{};
    nameSides[x.name][x.side]=true;});
   Object.keys(preventedNames).forEach(function(nm){
    if(nameSides[nm]&&Object.keys(nameSides[nm]).length>1)delete preventedNames[nm];});
   all=all.filter(function(x){
    if(preventedNames[x.name]&&x.what==='通常攻撃')return false;
    if(preventedNames[x.name]&&/突撃/.test(tacType(x.cls))){
     x.inactive=true;x.blockedBy='剣圧封撃';x.effects=[];}
    return true;});
  }
  var groups={},order=[];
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
   var target=m[1],targetSide=sideMap[target]==='both'?null:sideMap[target];
   var isGrant=/剣圧3スタック付与|「公方之太刀」による「剣圧」/.test(e);
   var isYoshiSelf=target==='足利義輝';
   var grantSide=isYoshiSelf?targetSide:(targetSide==='own'?'enemy':'own');
   var blockName=isGrant||isYoshiSelf?'足利義輝':target;
   var blockSide=isGrant||isYoshiSelf?grantSide:targetSide;
   if(!blockSide)return;
   var key=(blockSide==='own'?'自軍':'相手軍')+'|'+blockName;
   if(!groups[key]){
    groups[key]={name:blockName,side:blockSide,lines:[],total:0};
    order.push(groups[key]);}
   var text=e.replace(/（約\d+兵の損失、残(\d+)）/,'（残$1スタック）');
   var html=esc(text)
    .replace(/\[([^\]]+)\]/g,function(mm,nm){
     var sd=sideMap[nm]||targetSide;
     return '<span class="bl-'+sd+'">['+nm+']</span>';})
    .replace(/「(公方之太刀|剣圧|与ダメージ低下)」/g,
     '<span class="bl-'+grantSide+'">「$1」</span>')
    .replace(/(剣圧3スタック付与|通常攻撃ダメージ(?:\d+%上昇|\+\d+%)|与ダメージ\d+\.\d+%低下)/g,
     '<span class="bl-'+grantSide+'">$1</span>');
   var phase=isGrant?11:/通常攻撃ダメージ|武門棟梁|剣豪将軍|与ダメージ10\.00%低下/.test(e)?12
    :/通常攻撃を阻止|封撃が無効|兵刃ダメージ125%|効果が消失/.test(e)?24
    :isYoshiSelf?31:33;
   groups[key].lines.push({side:blockSide==='own'?'自軍':'相手軍',name:blockName,
    what:'剣圧イベント',cls:'',fire:0,heal:0,speed:0,eventText:html,
    _phase:phase,seq:1000+ei,effects:[]});
  });
  order.sort(function(a,b){return Math.max.apply(null,b.lines.map(function(x){return x.speed||0;}))-Math.max.apply(null,a.lines.map(function(x){return x.speed||0;}));});
  order.forEach(function(g){g.lines.sort(function(a,b){
   return linePhase(a)-linePhase(b)||(a.seq||0)-(b.seq||0);});});
  var prepNote=(turnIndex===0&&all.some(function(x){return isStaticTac(x.cls);}))
   ?'<div class="bl-note bl-prep-note">指揮・受動・兵種・陣形の常時効果は、ターン1の行動前に同時適用済みです。表示順は発動順ではなく、与ダメージ上昇などのバフは加算されます。回復数値はターン内の被ダメージ後に発生します。</div>':'';
  return '<div class="bl-turn-sum"><span class="bl-own">自軍</span>与ダメ <b class="bl-num-fire">約'+fmt(tf)+'兵</b>'
   +(hasEnemy?'　<span class="bl-enemy">相手軍</span>与ダメ <b class="bl-num-fire">約'+fmt(ef)+'兵</b>':'')
   +'</div>'+prepNote
   +(order.length?order.map(function(g){return warlordBlock(g.name,g.side,g.lines,turnIndex);}).join('')
     :'<div class="bl-note">このターンの発動はありません。</div>')
   +(remain&&remain.ended?'<div class="bl-note bl-end-note">大将潰走のため、この時点で戦闘終了。</div>':'');
 }
 function startPane(data){
  /* 合戦開始は実ゲーム画像同様、見出しごとに1行の文書ログへ圧縮する。
     色: 見出しは控えめ、武将名は軍色（自軍青・相手軍赤）、戦法名は金、数値は白太字。 */
  var ownHeishu=(data.own[0]&&data.own[0].heishu)||'兵種未選択';
  var enemyHeishu=(data.enemy&&data.enemy[0]&&data.enemy[0].heishu)||'兵種未選択';
  function line(head,html,cls){
   return '<p class="bl-doc-line'+(cls?' '+cls:'')+'"><span class="bl-doc-head">'+esc(head)+'</span><span class="bl-doc-body">'+html+'</span></p>';
  }
  function permanent(list,sideCls){
   return (list||[]).map(function(p){
    var ts=(p.tacs||[]).filter(function(t){return isStaticTac(t.cls);})
     .map(function(t){return '<span class="bl-doc-tacname '+sideCls+'">「'+esc(t.name)+'」</span>';});
    return ts.length?'<span class="bl-doc-unit"><span class="bl-doc-warlord '+sideCls+'">'+esc(p.name)+'</span>'+ts.join('')+'</span>':'';
   }).filter(Boolean).join('<span class="bl-doc-sep">／</span>');
  }
  var ownPerm=permanent(data.own,'bl-own'),enemyPerm=permanent(data.enemy,'bl-enemy');
  /* 区分順は実ゲーム合戦開始タブ（士気・兵種・軍学・施設・装備・戦法）に合わせる。
     シミュで含まない補正は推測値を出さず、その旨を明記する。 */
  return '<div class="bl-doc">'
   +line('前提','<b>Lv50</b>・開始兵力1人<b>10,000</b>（部隊<b>30,000</b>）。凸数・兵種相性・設定した兵学と属性振り（両軍）を反映')
   +line('士気の影響','含みません（士気・地形の個別差なし）','bl-doc-muted')
   +line('兵種の影響','<span class="bl-own">自軍</span> <b>'+esc(ownHeishu)+'</b>'+(data.enemy?'　<span class="bl-enemy">相手軍</span> <b>'+esc(enemyHeishu)+'</b>':'')+'。兵種Lvは設定値を反映（初期値Lv1・属性102%）')
   +line('軍学の影響','軍学修習は設定値を反映（初期値Lv5）。施設と軍学は標準との差分のみ')
   +line('施設の影響','標準との差分のみ反映')
   +line('装備の影響','含みません（装備・ステ振りの個別差なし）','bl-doc-muted')
   +line('戦法の影響','<span class="bl-kind-buff-txt">戦闘開始前に同時適用済み</span>。表示順は発動順ではなく、バフは加算されます。数値は各ターンへ配分')
   +(ownPerm?line('自軍',ownPerm,'bl-doc-tac'):'')
   +(enemyPerm?line('相手軍',enemyPerm,'bl-doc-tac'):'')
   +((!ownPerm&&!enemyPerm)?line('常時戦法','なし'):'')
   +'</div>';
 }
 function logHtml(data,ownTurns,enemyTurns,troops){
  var tabs=[{id:'start',label:'合戦開始'}];
  var lastTurn=(troops&&typeof troops.endedTurn==='number'&&troops.endedTurn>=0)?troops.endedTurn:7;
  for(var t=0;t<=lastTurn;t++)tabs.push({id:'t'+(t+1),label:'ターン'+(t+1)});
  if(!tabs.some(function(x){return x.id===logTab;}))logTab='start';
  var tabHtml='<div class="bl-log-tabs" role="tablist">'+tabs.map(function(x){
   return '<button type="button" role="tab" data-log-tab="'+x.id+'" class="bl-tab-'+x.id+(x.id===logTab?' on':'')+'" aria-selected="'+(x.id===logTab)+'">'+x.label+'</button>';
  }).join('')+'</div>';
  var panes='<div class="bl-log-panes"><div class="bl-log-pane" data-log-pane="start"><div class="bl-pane-title bl-turn-start">合戦開始</div>'+startPane(data)+'</div>'
   +ownTurns.slice(0,lastTurn+1).map(function(lines,t){
     return '<div class="bl-log-pane" data-log-pane="t'+(t+1)+'"><div class="bl-pane-title bl-turn-'+(t+1)+'">ターン'+(t+1)+'</div>'
      +turnPane(lines,enemyTurns[t],!!data.enemy,troops&&troops.turnRemain[t],t,troops&&troops.repEvents&&troops.repEvents[t])+'</div>';
    }).join('')+'</div>';
  return tabHtml+panes;
 }
 /* PC幅では右側の空きスペースを使い、選択ターンを起点に2〜3ターンを列で並べる。
    スマホ（899px以下）は従来どおり1ターン表示。 */
 function applyLogView(log){
  var panes=Array.prototype.slice.call(log.querySelectorAll('[data-log-pane]'));
  var tabs=Array.prototype.slice.call(log.querySelectorAll('[data-log-tab]'));
  if(!panes.length)return;
  var w=window.innerWidth||0;
  var cols=w>=1200?3:(w>=900?2:1);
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
  function activations(turns,name){
   var by={},total=0;
   turns.forEach(function(lines){lines.forEach(function(x){
    if(x.name!==name||x.afterEnd||x.prepPhase||x.inactive)return;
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
    var act=activations(turns,m.name);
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
     +(i===0?'<span class="bl-res-leader">大将</span>':'')+esc(m.name)+'</span>'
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
    +' <span>残兵 '+fmt(remain)+'／30,000</span></h4>'
    +'<div class="bl-res-scroll"><table class="bl-res-table">'
    +'<colgroup><col class="bl-col-name"><col class="bl-col-num"><col class="bl-col-num">'
    +'<col class="bl-col-num"><col class="bl-col-act"><col class="bl-col-num"></colgroup>'
    +'<thead><tr>'
    +'<th class="bl-th-name">武将</th><th class="bl-th-dealt">与ダメージ</th><th class="bl-th-taken">被ダメージ</th>'
    +'<th class="bl-th-heal">回復量</th><th class="bl-th-act">戦法発動</th><th class="bl-th-remain">残兵</th>'
    +'</tr></thead><tbody>'+rows(members,turns,sideCls,srcList)+'</tbody></table></div></div>';
  }
  return '<section class="bl-result" aria-label="合戦結果">'
   +'<div class="bl-result-head"><span class="bl-result-verdict bl-verdict-'+cls+'">'+verdict+'</span>'
   +'<span class="bl-result-decide">決着 '+decide+'</span>'
   +'<span class="bl-result-remain"><span class="bl-own">自軍残兵 '+fmt(ownRem)+'</span>'
   +'　<span class="bl-enemy">相手軍残兵 '+fmt(foeRem)+'</span></span></div>'
   +'<div class="bl-result-grid">'
   +table('自軍',troops.own,ownTurns,'bl-res-own',ownRem,data.own)
   +table('相手軍',troops.enemy,enemyTurns,'bl-res-enemy',foeRem,data.enemy)
   +'</div>'
   +'<div class="bl-note">合戦結果は代表1戦（平均残兵に最も近い1戦）の内訳です。勝率・残兵の平均とは別に、武将ごとの働きを見るための表示です。戦法発動は能動・突撃の発動回数で、×0は代表1戦で不発だった戦法です。指揮・受動・兵種・陣形は常時効果のため回数に含めず、名前だけ記載します。</div>'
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
 function annotateEffects(data,ownTurns,enemyTurns){
  annotateEffects._resistUsed={};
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
       }else targets=pcfg.selfOnly?[x.name]:targetsIn(pcfg.pool,pcfg.isOwn);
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
         var row={kind:kind,side:pcfg.label,name:n,text:text,tactic:x.what,grantSide:ownLabel};
         rows.push(row);
         /* 発動率上昇は対象戦法ごとに上昇分と合算後を表記（実ログ文型）。
            甲斐弓騎兵は配置順一番目の能動のみ・準備戦法は12%。 */
         var rum=text.match(/発動率(\d+(?:\.\d+)?)%上昇$/);
         if(kind==='buff'&&rum){
          var rmem=pcfg.pool.filter(function(m){return m.name===n;})[0];
          var actives=((rmem&&rmem.tacs)||[]).filter(function(tc){
           return /能動/.test(tc.cls||'')&&tc.name!==x.what&&(tc.rate||100)<100;});
          if(x.what==='甲斐弓騎兵')actives=actives.slice(0,1);
          actives.forEach(function(tc){
           var up=(x.what==='甲斐弓騎兵'&&/準備/.test(tc.cls||''))?12:parseFloat(rum[1]);
           rows.push({kind:'buff',side:pcfg.label,name:n,text:'発動確率上昇',
            tactic:x.what,grantSide:ownLabel,
            rateUp:{tac:tc.name,up:up,base:(typeof tc.rate==='number'?tc.rate:null)}});
          });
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
           insight:/洞察/.test(text)&&!/浄化/.test(text),
           permanent:permanentInsight,
           count:cntM?parseInt(cntM[1],10):1,
           endTurn:permanentInsight?7:(typeof sp.maxTurn==='number'?sp.maxTurn
            :t+((text.match(/(\d+)ターン/)||[])[1]?parseInt(text.match(/(\d+)ターン/)[1],10):1)),
           seed:seed+'|purify|'+pcfg.label+'|'+n});
         }
         if(kind==='buff'&&!sp.staticSupport&&!/浄化/.test(text)){
          var durB=text.match(/(\d+)ターン/);
          var durBuff=durB?parseInt(durB[1],10):1;
          /* 連動効果は発生源戦法を明記する（三方挟撃174%等、2026-12-25 J指示） */
          var buffText=/^連動攻撃/.test(text)&&x.what
           ?'「'+x.what+'」による連動効果（'+text.replace(/付与.*$/,'')+'）継続中'
           :text.replace(/付与.*$/,'')+'継続中';
          for(var db=1;db<=durBuff;db++){
           if(t+db<8)pendingState.push({turn:t+db,side:pcfg.label,name:n,text:buffText,state:'',kind:'buff',grantTurn:t,grantLine:x,grantSide:ownLabel,item:buffText.replace(/継続中$/,'')});
          }
          /* 実ゲーム文型「[対象]「効果」効果が消失」を持続終了の翌ターンへ */
          if(t+durBuff+1<8)pendingState.push({turn:t+durBuff+1,side:pcfg.label,name:n,grantSide:ownLabel,
           text:'['+n+']「'+buffText.replace(/継続中$/,'').replace(/（\d+ターン）/g,'')+'」効果が消失',
           state:'',kind:'buff',grantTurn:t,grantLine:x,item:buffText.replace(/継続中$/,'')});
         }
         if(kind==='debuff'&&!sp.staticSupport){
          var durM2=text.match(/(\d+)ターン/);
          var dur=durM2?parseInt(durM2[1],10):1;
          var aliasName=/^通常攻撃不可/.test(text)?'封撃':(/^能動発動阻止/.test(text)?'無策':null);
          var stateName=aliasName||Object.keys(STATE_EFFECT_TEXT).filter(function(st){
           return text.indexOf(st)===0;})[0];
          var effText=stateName?STATE_EFFECT_TEXT[stateName]
           :text.replace(/付与.*$/,'')+'継続中';
          for(var dd=1;dd<=dur;dd++){
           if(t+dd<8)pendingState.push({turn:t+dd,side:pcfg.label,name:n,text:effText,state:stateName||'',kind:'debuff',grantTurn:t,grantLine:x,grantSide:ownLabel,
            item:stateName||text.replace(/付与.*$/,'').replace(/（.*?）/g,'')});
          }
          if(t+dur+1<8)pendingState.push({turn:t+dur+1,side:pcfg.label,name:n,grantSide:ownLabel,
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
  purifyEvents.sort(function(a,b){return a.turn-b.turn;});
  purifyEvents.forEach(function(ev){
   var cand={};
   pendingState.forEach(function(p){
    if(p.kind!=='debuff'||p.side!==ev.side||p.name!==ev.name||!p.item)return;
    if(ev.insight){
     if(p.grantTurn>=(ev.permanent?ev.turn:ev.turn+1)&&p.grantTurn<=ev.endTurn)cand[p.item]=true;
    }else if(p.turn>ev.turn&&p.grantTurn<=ev.turn)cand[p.item]=true;
   });
   var items=Object.keys(cand).sort(function(a,b){
    return hash01(ev.seed+'|'+b)-hash01(ev.seed+'|'+a);});
   var chosen=ev.insight?items:items.slice(0,ev.count);
   if(chosen.length){
    pendingState=pendingState.filter(function(p){
     return !(p.kind==='debuff'&&p.side===ev.side&&p.name===ev.name
      &&chosen.indexOf(p.item)>=0
      &&(ev.insight?(p.grantTurn>=(ev.permanent?ev.turn:ev.turn+1)&&p.grantTurn<=ev.endTurn)
                   :(p.turn>ev.turn&&p.grantTurn<=ev.turn)));});
    ev.row.text+='（'+(ev.insight?'無効化：':'')+chosen.join('・')+'）';
   }else if(!ev.insight){
    ev.row.text+='（対象なし）';
   }
  });
  /* 制御下の発動停止をログへ一致させる（2026-12-19 J指摘）。
     付与の次ターンから、無策=能動戦法が不発、封撃=通常攻撃が不発
     （判定順序は戦法→通常攻撃のため突撃戦法は封撃で止まらない）、
     麻痺・威圧=全行動不発、混乱=通常攻撃が味方へ逸れる。
     制御で不発になった行の付与行・次ターン状態は作らない
     （2026-12-21監査C1）。付与が消えると不発判定も変わりうるため、
     安定するまで再計算する。 */
  for(var iter=0;iter<4;iter++){
   var blocked={};
   pendingState.forEach(function(p){
    if(!p.state)return;
    var key=p.turn+'|'+p.side+'|'+p.name;
    (blocked[key]=blocked[key]||{})[p.state]=true;
   });
   var changed=false;
   [[ownTurns,'自軍'],[enemyTurns,'相手軍']].forEach(function(cfg){
    cfg[0].forEach(function(lines,t){
     lines.forEach(function(x){
      if(x.stateEffect||x.prepPhase)return;
      var st=blocked[t+'|'+cfg[1]+'|'+x.name]||{};
      var type=tacType(x.cls);
      var by='';
      if(st['麻痺']||st['威圧'])by=st['麻痺']?'麻痺':'威圧';
      else if(st['無策']&&/能動/.test(type))by='無策';
      else if(st['封撃']&&x.what==='通常攻撃')by='封撃';
      if(by){
       if(x.blockedBy!==by){x.inactive=true;x.blockedBy=by;changed=true;}
      }else if(x.blockedBy){
       x.blockedBy='';x.inactive=false;changed=true;
      }
      /* 制御下（封撃・麻痺・威圧）の行へ混乱逸れ兵損を付けない */
      var div=!!(st['混乱']&&x.what==='通常攻撃'&&!by);
      if(div!==!!x.diverted){x.diverted=div;changed=true;}
     });
    });
   });
   var before=pendingState.length;
   pendingState=pendingState.filter(function(p){
    return !(p.grantLine&&p.grantLine.blockedBy);});
   if(pendingState.length!==before)changed=true;
   if(!changed)break;
  }
  [[ownTurns],[enemyTurns]].forEach(function(cfg){
   cfg[0].forEach(function(lines){
    lines.forEach(function(x){
     if(x.blockedBy)x.effects=(x.effects||[]).filter(function(e){
      return e.kind!=='buff'&&e.kind!=='debuff';});
    });
   });
  });
  /* 次ターン効果行を対象武将のターンへ注入。同一武将・同一ターンの
     継続効果は1行へ集約し、羅列で読みづらくならないようにする。 */
  var stateGroups={},stateOrder=[];
  pendingState.forEach(function(p){
   var key=p.turn+'|'+p.side+'|'+p.name;
   if(!stateGroups[key]){stateGroups[key]={turn:p.turn,side:p.side,name:p.name,texts:[],parts:[]};
    stateOrder.push(stateGroups[key]);}
   if(stateGroups[key].texts.indexOf(p.text)<0){
    stateGroups[key].texts.push(p.text);
    stateGroups[key].parts.push({text:p.text,grantSide:p.grantSide||p.side});}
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
   var turns=g.side==='自軍'?ownTurns:enemyTurns;
   var members=g.side==='自軍'?data.own:data.enemy;
   var mem=(members||[]).filter(function(m){return m.name===g.name;})[0];
   turns[g.turn].push({side:g.side,name:g.name,what:'状態効果',cls:'',fire:0,heal:0,
    rate:100,tgFire:1,tgHeal:1,speed:mem&&mem.stats?mem.stats['速度']||0:0,
    stateEffect:g.texts.join('／'),stateParts:g.parts,effects:[]});
  });
 }
 /* ANNOTATE_EFFECTS_END */
 var lastSig='';
 function render(){
  organize();
  var out=window.__simLastResult,data=window.__simBattleData;
  var banner=document.getElementById('bl-banner'),log=document.getElementById('bl-log');
  if(!out||!out.ev||!data||!data.own||!data.own.length){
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
  var sig=JSON.stringify([out.total,out.distribution||null,sigOf(data.own),
   data.enemy?sigOf(data.enemy):null,
   Math.round(out.ev.fire||0),out.enemyEv?Math.round(out.enemyEv.fire||0):0]);
  if(sig===lastSig)return;lastSig=sig;
  var ev=out.ev,totEv=Math.round((ev.fire||0)+(ev.healEff||ev.heal||0)+(ev.def||0));
  var d=out.distribution;
  var ownTurns=turnLines(data.own,'自軍'),enemyTurns=turnLines(data.enemy,'相手軍');
  /* 制御下の不発判定を配分より先に行う。不発・混乱逸れ・潰走武将の行へ
     ダメージ・回復が付く順序逆転の是正（2026-12-19フルスキャン①）。 */
  annotateEffects(data,ownTurns,enemyTurns);
  var troops=applyTroops(data,ownTurns,enemyTurns,out);
  var ownRemain=(d&&typeof d.remainOwn==='number')?d.remainOwn
   :troops.own.reduce(function(a,m){return a+m.remain;},0);
  var enemyRemain=(d&&typeof d.remainEnemy==='number')?d.remainEnemy
   :troops.enemy.reduce(function(a,m){return a+m.remain;},0);
  var teamStart=START_TROOPS*3;
  if(d){
   /* 誤差±小表示（2026-12-23表示改善）: Wilson区間（95%）の半幅。
      判定詳細側（simulator-core.js）の区間表示と同一計算。係数・試行回数は変更しない */
   var blErr=function(pct){
     var n=Number(d.trials)||0;if(!n||d.estimated)return '';
     var pr=Math.max(0,Math.min(1,(+pct||0)/100)),z=1.96;
     var den=1+z*z/n,half=z*Math.sqrt(pr*(1-pr)/n+z*z/(4*n*n))/den;
     return '<span class="bl-wdl-err">±'+(half*100).toFixed(1)+'%</span>';
   };
   banner.innerHTML='<div class="bl-banner">'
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
    +((Number(d.draw)>=30&&(Number(d.avgHealOwn)||0)+(Number(d.avgHealEnemy)||0)>=15000)
      ?'<div class="bl-draw-reason">引分要因: 回復量が多い</div>':'')
    +'<div class="bl-remain-row bl-remain-own"><span class="bl-army-chip bl-chip-own">自軍</span><span class="bl-remain-num">残兵（平均） <b>'+fmt(ownRemain)+'</b>／'+fmt(teamStart)+'</span><div class="bl-bar bl-taken"><i style="width:'+(100*ownRemain/teamStart).toFixed(1)+'%"></i></div><span class="bl-remain-pct">'+(100*ownRemain/teamStart).toFixed(0)+'%</span></div>'
    +(data.enemy?'<div class="bl-remain-row bl-remain-enemy"><span class="bl-army-chip bl-chip-enemy">相手軍</span><span class="bl-remain-num">残兵（平均） <b>'+fmt(enemyRemain)+'</b>／'+fmt(teamStart)+'</span><div class="bl-bar bl-enemy-bar"><i style="width:'+(100*enemyRemain/teamStart).toFixed(1)+'%"></i></div><span class="bl-remain-pct">'+(100*enemyRemain/teamStart).toFixed(0)+'%</span></div>':'')
    +'<div class="bl-note">Lv50・開始兵力1人10,000想定'+(d.trials?'・'+fmt(d.trials)+'回試行':'')+'。同兵力想定の相対比較です。実戦の勝率ではありません。詳細は判定詳細へ。</div></div>';
  }else{
   banner.innerHTML='<div class="bl-banner"><div class="bl-total">総合評価 '+Number(out.total).toFixed(2)+'</div>'
    +'<div class="bl-totev">総期待値 '+fmt(totEv)+'pt</div>'
    +'<div class="bl-note">総合評価・総期待値は編成比較用の計算スコアです。相手編成を選ぶとシミュレーション勝率と対戦結果を表示します。</div></div>';
  }
  log.innerHTML=resultHtml(data,troops,ownTurns,enemyTurns)+'<h3 class="bl-h">ターンログ</h3><div class="bl-note">代表1戦のシミュレーションです。実戦ログの再現ではありません。</div>'
   +'<div class="bl-legend"><span class="bl-own">■自軍（武将・戦法・効果・兵損）</span><span class="bl-enemy">■相手軍（武将・戦法・効果・兵損）</span><span class="bl-heal-num">回復量は緑</span></div>'+logHtml(data,ownTurns,enemyTurns,troops)
   +'<div class="bl-note">Lv50・開始兵力1人10,000（部隊30,000）想定の逐次シミュレーション代表1戦（平均残兵に最も近い1戦）のログです。勝率・残兵は全試行の平均で、実戦の発動・対象は確率で変わります。割合の内訳は判定詳細へ。</div>';
  bindLogTabs(log);
 }
 organize();render();
 setInterval(render,700);
})();
