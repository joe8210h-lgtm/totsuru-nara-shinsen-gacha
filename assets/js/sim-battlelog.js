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
  return hash01(side+'|'+name+'|'+what+'|'+turn)<Math.max(5,Math.min(100,r))/100;
 }
 /* ログ表示順: 兵種・陣形と指揮・受動の常時効果は戦闘開始前に同時適用
    されるため、通常攻撃より前に置く。行順を発動順と誤解して
    「後に出たバフは加算されない」と読まれないようにする（2026-12-19）。
    能動は通常攻撃前、突撃は通常攻撃後。条件・周期発動の指揮等は
    静的効果と分け、能動と同じ行動前フェーズに置く。 */
 function linePhase(x){
  if(!x||x.what==='通常攻撃')return 30;
  var type=tacType(x.cls);
  if(/兵種|陣形/.test(type))return 0;
  if(/指揮|受動|内政/.test(type)){
   var specs=x.effectSpec||x.supportSpec||[];
   if(!specs.length||specs.some(function(sp){return sp.staticSupport;}))return 10;
   return 20;
  }
  if(/突撃/.test(type))return 40;
  return 20;
 }
 /* ACTIVATION_END */

 /* RANDOM_EFFECT_START */
 /* ランダム付与（うち1種）の代表1戦表示抽選（2026-12-19 段階A）。
    計算は不変。対象ごとに独立に、編成・ターン・対象名のハッシュで
    再現性のある1種へ絞る。未付与優先・既付与再付与なしの戦法では
    excludeStates（対象に持続中の状態）を候補から除く。
    地黄八幡（封撃・無策が両方か1種か未確定）は集合ラベル自体が
    生成されないため現行表示のまま残る。 */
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
 /* 兵力数値表示: 開始兵力はLv50・1人10,000（部隊30,000）想定。
    期待値%から兵力への換算係数はモデルに無いため推定換算とし画面に明記する。
    分布がある場合は兵損中央値（抽象値×6を兵力換算）へ最終残兵が合うよう
    攻守の係数を解き、勝率と残兵の向きを一致させる。無い場合は1%=5兵。 */
 var START_TROOPS=10000,PCT_TROOP=5;
 function troopState(list){
  return (list||[]).map(function(p){return {name:p.name,remain:START_TROOPS,kills:0,rescue:0,taken:0,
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
   for(var t=0;t<8;t++){
    initLines(t);
    ownTurns[t].forEach(function(x){var m=own.filter(function(y){return y.name===x.name;})[0];
     if(m)x._snap={remain:m.remain,kills:m.kills,rescue:m.rescue};});
    enemyTurns[t].forEach(function(x){var m=enemy.filter(function(y){return y.name===x.name;})[0];
     if(m)x._snap={remain:m.remain,kills:m.kills,rescue:m.rescue};});
    /* 副将潰走後はその武将の全行動を止める（計算側の生存人数比と同仕様）。
       判定はターン開始時点の残兵。状態効果行は表示のみのため対象外。 */
    [[ownTurns[t],own],[enemyTurns[t],enemy]].forEach(function(cfg){
     cfg[0].forEach(function(x){
      var m=cfg[1].filter(function(y){return y.name===x.name;})[0];
      if(m&&m.remain<=0&&!x.stateEffect){x.dead=true;x.inactive=true;}
     });
    });
    var rt=rep.turns[t];
    if(ended||!rt){
     ownTurns[t].concat(enemyTurns[t]).forEach(function(x){x.afterEnd=true;});
     endTurn(t,true);continue;
    }
    var sides=[
     {label:'自軍',lines:ownTurns[t],mine:own,foe:enemy,foeLabel:'相手軍',
      taken:rt.takenEnemy,healed:rt.healedOwn,
      divertedTotal:(rt.divertedOwn||[]).reduce(function(a,v){return a+v;},0),
      foeDivertedTotal:(rt.divertedEnemy||[]).reduce(function(a,v){return a+v;},0)},
     {label:'相手軍',lines:enemyTurns[t],mine:enemy,foe:own,foeLabel:'自軍',
      taken:rt.takenOwn,healed:rt.healedEnemy,
      divertedTotal:(rt.divertedEnemy||[]).reduce(function(a,v){return a+v;},0),
      foeDivertedTotal:(rt.divertedOwn||[]).reduce(function(a,v){return a+v;},0)}];
    /* 発動サンプリング: 能動・突撃は発動率で発動ターンだけ大きく出す。
       期待値を毎ターン薄く配ると1回あたり兵損が実戦（戦法1回数百〜千級）と合わない。 */
    function actShare(x,kind){
     var base=kind==='fire'?x.fire:x.heal;
     if(base<=0||x.dead)return 0;
     /* 混乱で味方へ逸れた通常攻撃は相手軍への兵損に含めない。
        逸れ分はサーバー側で自軍被ダメ総量へ入っており、ここで相手軍へ
        配分すると二重計上と誤帰属になる。 */
     if(x.diverted)return 0;
     if(x.what==='通常攻撃'||isStaticTac(x.cls))return x.inactive?0:base;
     var rate=Math.max(5,Math.min(100,x.rate||35));
     return x.inactive?0:base*100/rate;
    }
    function pickTargets(members,count,seedStr){
     var idx=members.map(function(m,i){return i;})
      .filter(function(i){return members[i].remain>0;});
     if(!idx.length)idx=[0];
     var scored=idx.map(function(i){
      var w=(i===0?0.35:1)*members[i].weight;
      return {i:i,score:Math.pow(hash01(seedStr+'|'+i)+0.001,1/Math.max(w,1))};
     }).sort(function(a,b){return b.score-a.score;});
     return scored.slice(0,Math.max(1,Math.min(count,idx.length)))
      .map(function(x){return x.i;});
    }
    sides.forEach(function(sd){
     /* 相手軍の被ダメ総量には相手自身の混乱逸れ（味方攻撃）が含まれる。
        逸れ行がログにある場合だけ分離し、自軍の与ダメへ誤帰属させない。
        逸れ分は下で逸れた通常攻撃行へ味方損失として付ける。 */
     var divLines=sd.lines.filter(function(x){return x.diverted&&!x.dead;});
     sd._divLines=divLines;
     var foeDivLines=(sd.label==='自軍'?enemyTurns[t]:ownTurns[t])
      .filter(function(x){return x.diverted&&!x.dead;});
     var takenTotal=sd.taken.reduce(function(a,v){return a+v;},0)
      -(foeDivLines.length?Math.min(sd.foeDivertedTotal,
        sd.taken.reduce(function(a,v){return a+v;},0)):0);
     if(divLines.length&&sd.divertedTotal>0){
      var divAlloc=allocInt(sd.divertedTotal,divLines.map(function(x){return Math.max(1,x.fire||1);}));
      divLines.forEach(function(x,di){
       x._divTotal=divAlloc[di];
       var allyIdx=sd.mine.map(function(m,i){return i;})
        .filter(function(i){return sd.mine[i].name!==x.name&&sd.mine[i].remain>0;});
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
     if(takenTotal>0&&fireShares.every(function(v){return v<=0;})){
      /* 全戦法不発でも代表過程の兵損には発生源が要る（継続ダメージ・
         斉射等）。制御不発・潰走の行を発動扱いに戻さず、発生源不明分は
         専用行へ寄せて不発表示のままダメージだけ付く状態を避ける。 */
      var cand=fireLines.filter(function(x){return !x.blockedBy&&!x.dead&&!x.diverted;});
      if(cand.length){
       var fi=fireLines.indexOf(cand[0]);
       cand.forEach(function(x){if(x.fire>fireLines[fi].fire)fi=fireLines.indexOf(x);});
       fireLines[fi].inactive=false;
       fireShares=fireLines.map(function(x,i){return i===fi?x.fire:0;});
      }else if(sd.mine.length){
       var syn2={side:sd.label,name:sd.mine[0].name,what:'継続ダメージ等',cls:'',fire:1,heal:0,
        rate:100,tgFire:3,tgHeal:1,speed:0,effects:[],dmgTroops:0,healTroops:0,seq:seq++};
       sd.lines.push(syn2);fireLines.push(syn2);
       fireShares=fireLines.map(function(x){return x===syn2?1:0;});
      }
     }
     var lineDmg=allocInt(takenTotal,fireShares);
     fireLines.forEach(function(x,li){
      x._dmgTotal=lineDmg[li];
      x._dmgTargets=pickTargets(sd.foe,x.tgFire||1,sd.label+'|'+x.name+'|'+x.what+'|'+t);
     });
     var healedTotal=sd.healed.reduce(function(a,v){return a+v;},0);
     var healLines=sd.lines.filter(function(x){return x.heal>0;});
     if(healedTotal>0&&!healLines.length&&sd.mine.length){
      /* 回復行が無い側へ回復総量が来る場合（守禦Lv5等の軍学能力）。
         発生源行を作らないと回復が消えて残兵総量が代表過程とずれる。 */
      var synH={side:sd.label,name:sd.mine[0].name,what:'回復（軍学等）',cls:'',fire:0,heal:1,
       rate:100,tgFire:1,tgHeal:2,speed:0,effects:[],dmgTroops:0,healTroops:0,seq:seq++};
      sd.lines.push(synH);healLines=[synH];
     }
     var healShares=healLines.map(function(x){return actShare(x,'heal');});
     if(healedTotal>0&&healShares.every(function(v){return v<=0;})){
      var candH=healLines.filter(function(x){return !x.blockedBy&&!x.dead;});
      if(candH.length){
       var hi=healLines.indexOf(candH[0]);
       candH.forEach(function(x){if(x.heal>healLines[hi].heal)hi=healLines.indexOf(x);});
       healLines[hi].inactive=false;
       healShares=healLines.map(function(x,i){return i===hi?x.heal:0;});
      }else if(sd.mine.length){
       var synH2={side:sd.label,name:sd.mine[0].name,what:'回復（軍学等）',cls:'',fire:0,heal:1,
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
     sd._healedTotal=healedTotal;
    });
    var ordered=ownTurns[t].concat(enemyTurns[t]).slice()
     .sort(function(a,b){return (b.speed||0)-(a.speed||0)||a.seq-b.seq;});
    /* ダメージ相: 行の兵損を対象人数（通常攻撃は単体）へ配分。
       大将潰走の時点で戦闘終了。以降の行動行は表示しない。 */
    var routedMid=false;
    ordered.forEach(function(x){
     if(routedMid){x.afterEnd=true;return;}
     var sd0=x.side==='自軍'?sides[0]:sides[1];
     if(x.diverted&&x._divTotal>0){
      /* 混乱で味方へ逸れた通常攻撃の兵損。計算側（_battle.js）で
         自軍被ダメ総量へ入っている分を、ここで味方損失として表示する。 */
      var dLeft=x._divTotal,dGuard=0;
      while(dLeft>0&&dGuard++<6){
       var dAlive=(x._divTargets||[]).filter(function(mi){return sd0.mine[mi]&&sd0.mine[mi].remain>0;});
       if(!dAlive.length){
        dAlive=sd0.mine.map(function(m,i){return i;})
         .filter(function(i){return sd0.mine[i].remain>0&&sd0.mine[i].name!==x.name;});
        if(!dAlive.length)break;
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
       dLeft-=dProg;
       if(!dProg)break;
       x._divTargets=dAlive;
      }
      if((own[0]&&own[0].remain<=0)||(enemy[0]&&enemy[0].remain<=0))routedMid=true;
      return;
     }
     if(!x._dmgTotal)return;
     var sd=sd0;
     var actor=sd.mine.filter(function(m){return m.name===x.name;})[0];
     var targets=(x._dmgTargets||[0]).slice();
     var left=x._dmgTotal,guard=0;
     while(left>0&&guard++<6){
      var alive=targets.filter(function(mi){return sd.foe[mi]&&sd.foe[mi].remain>0;});
      if(!alive.length){
       alive=sd.foe.map(function(m,i){return i;}).filter(function(i){return sd.foe[i].remain>0;});
       if(!alive.length)break;
      }
      var alloc=allocInt(left,alive.map(function(mi){return sd.foe[mi].weight;}));
      var progressed=0;
      alive.forEach(function(mi,ai){
       var m=sd.foe[mi],delta=Math.min(alloc[ai],m.remain);
       if(delta<=0)return;
       m.remain-=delta;m.taken+=delta;x.dmgTroops+=delta;progressed+=delta;
       var prev=x.effects.filter(function(e){return e.kind==='loss'&&e.name===m.name&&e.side===sd.foeLabel;})[0];
       if(prev){prev.delta+=delta;prev.remain=m.remain;}
       else x.effects.push({kind:'loss',side:sd.foeLabel,name:m.name,delta:delta,remain:m.remain});
      });
      left-=progressed;
      if(!progressed)break;
      targets=alive;
     }
     if(actor)actor.kills+=x.dmgTroops;
     if((own[0]&&own[0].remain<=0)||(enemy[0]&&enemy[0].remain<=0))routedMid=true;
    });
    /* 回復相: 欠員の大きい対象から人数分へ配分。満員なら回復0表示。
       潰走後は回復も行わず、兵力0の武将は回復対象にしない（復活させない）。 */
    ordered.forEach(function(x){
     var sd=x.side==='自軍'?sides[0]:sides[1];
     if(routedMid){if(sd._healLines.indexOf(x)>=0)x.afterEnd=true;return;}
     if(sd._healLines.indexOf(x)<0)return;
     var actor=sd.mine.filter(function(m){return m.name===x.name;})[0];
     if(x._healTotal>0){
      var left=x._healTotal,guard=0;
      while(left>0&&guard++<6){
       var missing=sd.mine.map(function(m){return m.remain>0?Math.max(0,START_TROOPS-m.remain):0;});
       var cand=missing.map(function(v,i){return {i:i,v:v};})
        .filter(function(o){return o.v>0;})
        .sort(function(a,b){return b.v-a.v;})
        .slice(0,Math.max(1,x.tgHeal||1));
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
     }
     if(actor)actor.rescue+=x.healTroops;
     if(x.healTroops<=0&&!x.inactive
      &&sd.mine.every(function(m){return m.remain>=START_TROOPS;}))
      x.effects.push({kind:'healFull',side:sd.label,name:x.name,delta:0,remain:actor?actor.remain:START_TROOPS});
    });
    /* 武将別残兵は対象配分の推定。部隊総量は代表過程と一致する
       （ターン与ダメ・回復総量がサーバー値のため）。 */
    endTurn(t,routedMid);
    if(routedMid||(own[0]&&own[0].remain<=0)||(enemy[0]&&enemy[0].remain<=0)){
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
       m.remain=Math.max(0,cfg[1][i]||0);
       m.rescue=healedCum;
       m.taken=Math.max(0,START_TROOPS-m.remain+healedCum);
      });
     });
   }
   var repEndedTurn=(typeof rep.result==='number'&&rep.result!==0)
    ?rep.turns.length-1:endedTurn;
   return {own:own,enemy:enemy,turnRemain:turnRemain,rep:true,
    endedTurn:repEndedTurn,repResult:rep.result,repTurns:rep.turns.length};
  }
  /* 敵なし等、代表過程が無い場合の従来換算。対象の軍を明示し、満員回復を表示する。 */
  var scales=troopScales(out),ended2=false,endedTurn2=-1;
  for(var t2=0;t2<8;t2++){
   initLines(t2);
   if(ended2){
    ownTurns[t2].concat(enemyTurns[t2]).forEach(function(x){x.afterEnd=true;});
    endTurn(t2,true);continue;
   }
   var fracOwn=Math.pow(Math.max(0,own.reduce(function(a,m){return a+m.remain;},0)/30000),1.2);
   var fracEnemy=Math.pow(Math.max(0,enemy.reduce(function(a,m){return a+m.remain;},0)/30000),1.2);
   ownTurns[t2].forEach(function(x){var m=own.filter(function(y){return y.name===x.name;})[0];
    if(m)x._snap={remain:m.remain,kills:m.kills,rescue:m.rescue};});
   enemyTurns[t2].forEach(function(x){var m=enemy.filter(function(y){return y.name===x.name;})[0];
    if(m)x._snap={remain:m.remain,kills:m.kills,rescue:m.rescue};});
   var lines=ownTurns[t2].concat(enemyTurns[t2]).slice()
    .sort(function(a,b){return (b.speed||0)-(a.speed||0)||a.seq-b.seq;});
   var routedMid2=false;
   lines.forEach(function(x){
    if(routedMid2){x.afterEnd=true;return;}
    var mine=x.side==='自軍'?own:enemy,foe=x.side==='自軍'?enemy:own;
    var foeLabel=x.side==='自軍'?'相手軍':'自軍';
    var actor=mine.filter(function(m){return m.name===x.name;})[0];
    if(actor&&actor.remain<=0&&!x.stateEffect){x.dead=true;x.inactive=true;}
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
     var alloc=allocInt(Math.round(dmg),foe.map(function(m){return m.weight;}));
     foe.forEach(function(m,i){
      var loss=Math.min(m.remain,alloc[i]);
      if(loss>=1){m.remain-=loss;m.taken+=loss;x.dmgTroops+=loss;
       x.effects.push({kind:'loss',side:foeLabel,name:m.name,delta:loss,remain:m.remain});}
     });
     if(actor)actor.kills+=x.dmgTroops;
    }
    if((own[0]&&own[0].remain<=0)||(enemy[0]&&enemy[0].remain<=0)){routedMid2=true;return;}
    if(x.heal>5&&mine.length){
     var heal=x.heal*(x.side==='自軍'?scales.own*fracOwn:scales.enemy*fracEnemy)*0.5;
     var missing=mine.map(function(m){return m.remain>0?Math.max(0,START_TROOPS-m.remain):0;});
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
  (list||[]).forEach(function(p){
   var tacFire=(p.tacs||[]).reduce(function(a,t){return a+(t.fire||0);},0);
   var tacHeal=(p.tacs||[]).reduce(function(a,t){return a+(t.heal||0);},0);
   var fireScale=p.agg&&p.agg.fire? p.v.fire/p.agg.fire:0;
   var healScale=p.agg&&p.agg.heal? p.v.heal/p.agg.heal:0;
   var base=(p.baseFire||0)*fireScale;
   for(var t=0;t<8;t++){
    if(base>10)turns[t].push({side:side,name:p.name,what:'通常攻撃',cls:'',fire:base/8,heal:0,rate:100,tgFire:1,tgHeal:1,speed:(p.stats||{})['速度']||0});
   }
   (p.tacs||[]).forEach(function(tc){
    var prep=Math.min(7,tc.prep||0),w=[],sum=0;
    for(var t2=0;t2<8;t2++){var v=t2<prep?0:1+(tc.dot>0?(t2-prep)*0.35:0);w.push(v);sum+=v;}
    if(!sum)return;
    for(var t3=0;t3<8;t3++){
     if(t3<prep){turns[t3].push({side:side,name:p.name,what:tc.name,cls:tc.cls||'',fire:0,heal:0,rate:tc.rate||0,tgFire:tc.tgFire||1,tgHeal:tc.tgHeal||1,speed:(p.stats||{})['速度']||0,prepPhase:true});continue;}
     if(!w[t3])continue;
     var f=(tc.fire||0)*fireScale*w[t3]/sum,h=(tc.heal||0)*healScale*w[t3]/sum;
     var specs=tc.effectSpec||tc.supportSpec||[];
     var specNow=specs.some(function(sp){
      if(t3<(sp.minTurn||0))return false;
      if(typeof sp.maxTurn==='number'&&t3>sp.maxTurn)return false;
      if(sp.staticSupport&&t3>(sp.minTurn||0))return false;
      return true;});
     /* 能動・突撃は寄与推定が小さくても毎ターン行を出し、発動／不発を記載する。
        行が無いと合戦結果の発動回数からも消えて不具合に見える。 */
     if(f>5||h>5||(tc.ctrl||0)>5||specNow||isActiveTac(tc.cls))
      turns[t3].push({side:side,name:p.name,what:tc.name,cls:tc.cls||'',fire:f,heal:h,ctrl:tc.ctrl||0,def:tc.def||0,support:tc.support||0,effectSpec:specs,supportSpec:specs,rate:tc.rate||0,tgFire:tc.tgFire||1,tgHeal:tc.tgHeal||1,speed:(p.stats||{})['速度']||0,
       inactive:!activationOn(side,p.name,tc.name,tc.cls,tc.rate,t3)});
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
  return '<span class="bl-chip bl-kind-'+kindOf(x)+'">'+(type?'<i>'+esc(type)+'</i>':'')+esc(x.what)+'</span>';
 }
 function warlordBlock(name,side,lines,turnIndex){
  var src=imgOf(name);
  var img=src?'<img src="'+esc(src)+'" data-b64="'+esc(src)+'.b64" alt="'+esc(name)+'" width="30" height="30" loading="lazy" decoding="async">':'';
  var snap=(lines[0]&&lines[0]._snap)||null;
  var speed=Math.max.apply(null,lines.map(function(x){return x.speed||0;}).concat([0]));
  var rows=lines.map(function(x){
   var act,actCls;
   if(x.dead){act='潰走（行動不可）';actCls='bl-act-off';}
   else if(x.prepPhase){act='発動準備';actCls='bl-act-prep';}
   else if(x.diverted){act='通常攻撃（混乱で味方へ）';actCls='bl-act-off';}
   else if(x.what==='通常攻撃'&&!x.inactive){act='通常攻撃';actCls='bl-act-normal';}
   else if(x.inactive){act=x.blockedBy?x.blockedBy+'で不発':'不発';actCls='bl-act-off';}
   else if(isStaticTac(x.cls)){
    /* 回復を含む常時戦法は、回復が戦闘開始前発動と読めないようラベルを分ける。
       付与（統率上昇・回生付与等）は開始前、回復数値はターン内被ダメージ後。 */
    var hasHeal=(x.heal||0)>0||(x.effects||[]).some(function(e){return e.kind==='heal'||e.kind==='healFull';});
    act=hasHeal?'常時効果（回復はターン内）':(turnIndex===0?'戦闘開始前に適用済み':'常時効果（適用中）');
    actCls='bl-act-on bl-kind-buff';}
   else{act='発動'+(x.rate&&x.rate<100?'　基礎'+x.rate+'%':'');actCls='bl-act-on bl-kind-'+kindOf(x);}
   var eff=(x.effects||[]).map(function(e){
    var who='<span class="bl-eff-who bl-'+(e.side==='自軍'?'own':'enemy')+'">['+esc(e.side)+'・'+esc(e.name)+']</span>';
    if(e.kind==='buff'||e.kind==='debuff')
     return '<div class="bl-log-eff">'+who+'<span class="bl-eff-delta bl-eff-'+e.kind+'">'
      +esc(e.text||(e.kind==='buff'?'強化付与':'弱体付与'))+'</span></div>';
    if(e.kind==='healFull')
     return '<div class="bl-log-eff">'+who+'<span class="bl-eff-sub">満員のため回復0</span></div>';
    return '<div class="bl-log-eff">'+who
     +(e.kind==='heal'?'<span class="bl-eff-timing">ターン内回復（被ダメージ後）</span>':'')
     +'<span class="bl-eff-delta bl-eff-'+e.kind+'">'+(e.kind==='loss'?'−':'+')+fmt(e.delta)+(e.kind==='loss'?' 損失':' 回復')+'</span>'
     +'</div>';
   }).join('');
   if(x.stateEffect)return '<div class="bl-log-row"><span class="bl-state-eff">'+esc(x.stateEffect)+'</span></div>';
   return '<div class="bl-log-row">'+(x.what==='通常攻撃'?'':chipOf(x))
    +'<span class="bl-log-act '+actCls+'">'+act+'</span></div>'+eff;
  }).join('');
  return '<div class="bl-log-block bl-'+side+'"><div class="bl-log-head">'+img
   +'<span class="bl-log-name">['+esc(name)+']</span>'
   +'<span class="bl-side bl-'+side+'">'+(side==='own'?'自軍':'相手軍')+'</span>'
   +(snap?'<span class="bl-log-stats">撃破 <b class="bl-num-fire">'+fmt(snap.kills)+'</b>　救援 <b class="bl-num-heal">'+fmt(snap.rescue)+'</b>'+(speed?'　速度 <b>'+fmt(speed)+'</b>':'')+'</span>':'')
   +'</div>'+rows+'</div>';
 }
 function turnPane(lines,enemyLines,hasEnemy,remain,turnIndex){
  var all=lines.concat(enemyLines).filter(function(x){return !x.afterEnd;});
  var tf=all.filter(function(x){return x.side==='自軍'&&!x.diverted;}).reduce(function(a,x){return a+(x.dmgTroops||0);},0);
  var ef=all.filter(function(x){return x.side==='相手軍'&&!x.diverted;}).reduce(function(a,x){return a+(x.dmgTroops||0);},0);
  var groups={},order=[];
  all.forEach(function(x){
   var k=x.side+'|'+x.name;
   if(!groups[k]){groups[k]={name:x.name,side:x.side==='自軍'?'own':'enemy',lines:[],total:0};order.push(groups[k]);}
   groups[k].lines.push(x);groups[k].total+=x.fire+x.heal;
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
     .map(function(t){return '<span class="bl-doc-tacname">「'+esc(t.name)+'」</span>';});
    return ts.length?'<span class="bl-doc-unit"><span class="bl-doc-warlord '+sideCls+'">'+esc(p.name)+'</span>'+ts.join('')+'</span>':'';
   }).filter(Boolean).join('<span class="bl-doc-sep">／</span>');
  }
  var ownPerm=permanent(data.own,'bl-own'),enemyPerm=permanent(data.enemy,'bl-enemy');
  return '<div class="bl-doc">'
   +line('前提','<b>Lv50</b>・開始兵力1人<b>10,000</b>（部隊<b>30,000</b>）。凸数・兵種相性・設定した兵学と属性振り（両軍）を反映')
   +line('兵種の影響','<span class="bl-own">自軍</span> <b>'+esc(ownHeishu)+'</b>'+(data.enemy?'　<span class="bl-enemy">相手軍</span> <b>'+esc(enemyHeishu)+'</b>':''))
   +line('含まない補正','士気・地形・装備・ステ振り（兵科Lv5標準・施設と軍学は標準との差分のみ）','bl-doc-muted')
   +line('戦法の影響（常時）','<span class="bl-kind-buff-txt">戦闘開始前に同時適用済み</span>。表示順は発動順ではなく、バフは加算されます。数値は各ターンへ配分')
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
      +turnPane(lines,enemyTurns[t],!!data.enemy,troops&&troops.turnRemain[t],t)+'</div>';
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
     +(listing||'<span class="bl-res-tacs">&nbsp;</span>')+'</td>'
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
  '威圧':'威圧の効果：行動できない','疲弊':'疲弊の効果：毎ターン兵力が減少する',
  '挑発':'挑発の効果：通常攻撃の対象が挑発者へ集中する','牽制':'牽制の効果が継続中',
  '撹乱':'撹乱の効果が継続中','萎縮':'萎縮の効果が継続中'};
 function annotateEffects(data,ownTurns,enemyTurns){
  var pendingState=[]; /* 付与→次ターン以降の効果行（実ゲームログ文法） */
  var purifyEvents=[]; /* 浄化・洞察は両軍の付与が出揃ってから処理する */
  [[data.own,data.enemy,ownTurns,'自軍','相手軍'],
   [data.enemy,data.own,enemyTurns,'相手軍','自軍']].forEach(function(cfg){
   var members=cfg[0]||[],foes=cfg[1]||[],turns=cfg[2],ownLabel=cfg[3],foeLabel=cfg[4];
   var names=members.map(function(m){return m.name;});
   var assignedStates={}; /* 未付与優先用: side|対象名 -> {状態:失効ターン} */
   turns.forEach(function(lines,t){
    lines.forEach(function(x){
     var specs=x.effectSpec||x.supportSpec||[];
     if(x.prepPhase||x.inactive||x.afterEnd||!specs.length)return;
     var actorIdx=names.indexOf(x.name);
     var rows=[];
     specs.forEach(function(sp,si){
      if(t<(sp.minTurn||0))return;
      if(typeof sp.maxTurn==='number'&&t>sp.maxTurn)return;
      if(sp.staticSupport&&t>(sp.minTurn||0))return;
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
       if(sp.pick==='subs')return poolNames.slice(1);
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
       var targets=pcfg.selfOnly?[x.name]:targetsIn(pcfg.pool,pcfg.isOwn);
       targets.forEach(function(n){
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
        if(!rows.some(function(b){
         return b.kind===kind&&b.side===pcfg.label&&b.name===n
          &&b.text.replace(/^通常攻撃不可/,'封撃').replace(/^能動発動阻止/,'無策')===canonText;})){
         var row={kind:kind,side:pcfg.label,name:n,text:text};
         rows.push(row);
         /* デバフ付与後の効果は次ターンから発動する行として対象武将へ出す。
            常時効果は付与行自体が継続表示のため対象外。 */
         /* バフ付与後の効果継続も次ターン以降へ出す（デバフと同文法）。
            浄化・洞察はここでは解除せず、両軍の付与が出揃った後に
            対象弱体からランダムに選んで解除し、項目名を記載する。 */
         if(kind==='buff'&&/浄化|洞察/.test(text)){
          var cntM=text.match(/弱体(\d+)個浄化/);
          purifyEvents.push({turn:t,side:pcfg.label,name:n,row:row,
           insight:/洞察/.test(text)&&!/浄化/.test(text),
           count:cntM?parseInt(cntM[1],10):1,
           dur:(text.match(/(\d+)ターン/)||[])[1]?parseInt(text.match(/(\d+)ターン/)[1],10):1,
           seed:seed+'|purify|'+pcfg.label+'|'+n});
         }
         if(kind==='buff'&&!sp.staticSupport&&!/浄化/.test(text)){
          var durB=text.match(/(\d+)ターン/);
          var durBuff=durB?parseInt(durB[1],10):1;
          var buffText=text.replace(/付与.*$/,'')+'継続中';
          for(var db=1;db<=durBuff;db++){
           if(t+db<8)pendingState.push({turn:t+db,side:pcfg.label,name:n,text:buffText,state:'',kind:'buff',grantTurn:t,item:buffText.replace(/継続中$/,'')});
          }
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
           if(t+dd<8)pendingState.push({turn:t+dd,side:pcfg.label,name:n,text:effText,state:stateName||'',kind:'debuff',grantTurn:t,
            item:stateName||text.replace(/付与.*$/,'').replace(/（.*?）/g,'')});
          }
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
     消さず、持続中に新たに付与される弱体を無効化して項目名を記載する。
     計算側（_battle.js）は制御状態割合を逓減で削る平均効果で、
     「複数弱体から一部をランダムに消す」期待値と一致させている。 */
  purifyEvents.sort(function(a,b){return a.turn-b.turn;});
  purifyEvents.forEach(function(ev){
   var cand={};
   pendingState.forEach(function(p){
    if(p.kind!=='debuff'||p.side!==ev.side||p.name!==ev.name||!p.item)return;
    if(ev.insight){
     if(p.grantTurn>ev.turn&&p.grantTurn<=ev.turn+ev.dur)cand[p.item]=true;
    }else if(p.turn>ev.turn&&p.grantTurn<=ev.turn)cand[p.item]=true;
   });
   var items=Object.keys(cand).sort(function(a,b){
    return hash01(ev.seed+'|'+b)-hash01(ev.seed+'|'+a);});
   var chosen=ev.insight?items:items.slice(0,ev.count);
   if(chosen.length){
    pendingState=pendingState.filter(function(p){
     return !(p.kind==='debuff'&&p.side===ev.side&&p.name===ev.name
      &&chosen.indexOf(p.item)>=0
      &&(ev.insight?(p.grantTurn>ev.turn&&p.grantTurn<=ev.turn+ev.dur)
                   :(p.turn>ev.turn&&p.grantTurn<=ev.turn)));});
    ev.row.text+='（'+(ev.insight?'無効化：':'')+chosen.join('・')+'）';
   }else if(!ev.insight){
    ev.row.text+='（対象なし）';
   }
  });
  /* 次ターン効果行を対象武将のターンへ注入。同一武将・同一ターンの
     継続効果は1行へ集約し、羅列で読みづらくならないようにする。
     別名（通常攻撃不可=封撃等）は上の正規化で既に一本化済み。 */
  var stateGroups={},stateOrder=[];
  pendingState.forEach(function(p){
   var key=p.turn+'|'+p.side+'|'+p.name;
   if(!stateGroups[key]){stateGroups[key]={turn:p.turn,side:p.side,name:p.name,texts:[]};
    stateOrder.push(stateGroups[key]);}
   if(stateGroups[key].texts.indexOf(p.text)<0)stateGroups[key].texts.push(p.text);
  });
  stateOrder.forEach(function(g){
   var turns=g.side==='自軍'?ownTurns:enemyTurns;
   var members=g.side==='自軍'?data.own:data.enemy;
   var mem=(members||[]).filter(function(m){return m.name===g.name;})[0];
   turns[g.turn].push({side:g.side,name:g.name,what:'状態効果',cls:'',fire:0,heal:0,
    rate:100,tgFire:1,tgHeal:1,speed:mem&&mem.stats?mem.stats['速度']||0:0,
    stateEffect:g.texts.join('／'),effects:[]});
  });
  /* 制御下の発動停止をログへ一致させる（2026-12-19 J指摘）。
     付与の次ターンから、無策=能動戦法が不発、封撃=通常攻撃と
     突撃戦法が不発、麻痺・威圧=全行動不発、混乱=通常攻撃が味方へ逸れる。
     計算側（_battle.js）の種別別停止と同仕様。 */
  var blocked={};
  pendingState.forEach(function(p){
   if(!p.state)return;
   var key=p.turn+'|'+p.side+'|'+p.name;
   (blocked[key]=blocked[key]||{})[p.state]=true;
  });
  [[ownTurns,'自軍'],[enemyTurns,'相手軍']].forEach(function(cfg){
   cfg[0].forEach(function(lines,t){
    lines.forEach(function(x){
     var st=blocked[t+'|'+cfg[1]+'|'+x.name];
     if(!st||x.stateEffect||x.prepPhase)return;
     var type=tacType(x.cls);
     if(st['麻痺']||st['威圧']){x.inactive=true;x.blockedBy=st['麻痺']?'麻痺':'威圧';}
     else if(st['無策']&&/能動/.test(type)){x.inactive=true;x.blockedBy='無策';}
     else if(st['封撃']&&(x.what==='通常攻撃'||/突撃/.test(type))){
      x.inactive=true;x.blockedBy='封撃';}
     else if(st['混乱']&&x.what==='通常攻撃'){x.diverted=true;}
    });
   });
  });
 }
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
  var sig=JSON.stringify([out.total,out.distribution||null,data.own.map(function(p){return p.name+p.totsu;}),
   data.enemy?data.enemy.map(function(p){return p.name+p.totsu;}):null,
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
   banner.innerHTML='<div class="bl-banner">'
    +'<div class="bl-wdl-cards">'
    +'<div class="bl-wdl-card bl-card-win"><span class="bl-wdl-label">シミュレーション勝率</span><b>'+Number(d.win).toFixed(1)+'%</b></div>'
    +'<div class="bl-wdl-card bl-card-draw"><span class="bl-wdl-label">引分率</span><b>'+Number(d.draw).toFixed(1)+'%</b></div>'
    +'<div class="bl-wdl-card bl-card-lose"><span class="bl-wdl-label">敗率</span><b>'+Number(d.lose).toFixed(1)+'%</b></div></div>'
    +'<div class="bl-wdl-bar"><i class="bl-win" style="width:'+Number(d.win).toFixed(1)+'%"></i>'
    +'<i class="bl-draw" style="width:'+Number(d.draw).toFixed(1)+'%"></i>'
    +'<i class="bl-lose" style="width:'+Number(d.lose).toFixed(1)+'%"></i></div>'
    +'<div class="bl-remain-row bl-remain-own"><span class="bl-army-chip bl-chip-own">自軍</span><span class="bl-remain-num">残兵（平均） <b>'+fmt(ownRemain)+'</b>／'+fmt(teamStart)+'</span><div class="bl-bar bl-taken"><i style="width:'+(100*ownRemain/teamStart).toFixed(1)+'%"></i></div><span class="bl-remain-pct">'+(100*ownRemain/teamStart).toFixed(0)+'%</span></div>'
    +(data.enemy?'<div class="bl-remain-row bl-remain-enemy"><span class="bl-army-chip bl-chip-enemy">相手軍</span><span class="bl-remain-num">残兵（平均） <b>'+fmt(enemyRemain)+'</b>／'+fmt(teamStart)+'</span><div class="bl-bar bl-enemy-bar"><i style="width:'+(100*enemyRemain/teamStart).toFixed(1)+'%"></i></div><span class="bl-remain-pct">'+(100*enemyRemain/teamStart).toFixed(0)+'%</span></div>':'')
    +'<div class="bl-note">Lv50・開始兵力1人10,000（部隊30,000）想定'+(d.trials?'・'+fmt(d.trials)+'回試行':'')+'。兵力差・士気・地形・装備は含みません。設定した兵学・属性振りは両軍とも反映します。兵科Lv5を標準とし、施設・軍学は標準との差分のみ反映します。同兵力想定の試行結果です。実戦の勝率ではありません。詳細は判定詳細へ。</div></div>';
  }else{
   banner.innerHTML='<div class="bl-banner"><div class="bl-total">総合評価 '+Number(out.total).toFixed(2)+'</div>'
    +'<div class="bl-totev">総期待値 '+fmt(totEv)+'pt</div>'
    +'<div class="bl-note">総合評価・総期待値は編成比較用の計算スコアです。相手編成を選ぶとシミュレーション勝率と対戦結果を表示します。</div></div>';
  }
  log.innerHTML=resultHtml(data,troops,ownTurns,enemyTurns)+'<h3 class="bl-h">ターンログ</h3><div class="bl-note">代表1戦のシミュレーションです。実戦ログの再現ではありません。</div>'
   +'<div class="bl-legend"><span class="bl-own">■自軍</span><span class="bl-enemy">■相手軍</span><span class="bl-eff-loss">−損失</span><span class="bl-eff-heal">+回復</span><span class="bl-kind-ctrl-txt">制御</span><span class="bl-kind-buff-txt">強化</span><span class="bl-kind-debuff-txt">弱体・制御</span></div>'+logHtml(data,ownTurns,enemyTurns,troops)
   +'<div class="bl-note">Lv50・開始兵力1人10,000（部隊30,000）想定の逐次シミュレーション代表1戦（平均残兵に最も近い1戦）のログです。勝率・残兵は全試行の平均で、実戦の発動・対象は確率で変わります。割合の内訳は判定詳細へ。</div>';
  bindLogTabs(log);
 }
 organize();render();
 setInterval(render,700);
})();
