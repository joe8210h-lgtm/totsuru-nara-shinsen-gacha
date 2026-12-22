(function(){
 var res=document.getElementById('sim-result');if(!res)return;
 var API=(location.hostname==='totsuru-nara-shinsen-gacha.vercel.app')?'':'https://totsuru-nara-shinsen-gacha.vercel.app';
 var box=document.createElement('div');box.id='sim-next';
 var LABEL='次の一手を見る（凸優先度・代替・戦法付け替え・対面）';
 box.innerHTML='<button type="button" id="sim-next-btn" class="sim-next-btn" aria-expanded="false">'+LABEL+'</button><p class="sim-battle-report-link"><a href="battle-report.html">実戦の戦報を送る ›</a></p><div id="sim-next-out" style="display:none"></div>';
 function place(){if(box.closest&&box.closest('#sim-battlelog'))return;var pw=document.getElementById('sim-ev-detail')||document.getElementById('sim-perwarlord');if(pw&&pw.parentNode){pw.parentNode.insertBefore(box,pw.nextSibling);}else{res.parentNode.insertBefore(box,res.nextSibling);}}
 place();setTimeout(place,600);setTimeout(place,1800);
 function esc(x){return String(x==null?'':x).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
 /* 自動保存stateは凸数未入力が空文字('')で保存され、そのまま送るとAPI検証400で
    全項目が無言で消えていた（2026-12-21実障害）。現在入力を優先し、型を正規化する。 */
 function normalize(st){
  if(!st||!Array.isArray(st.slots))return null;
  var c=JSON.parse(JSON.stringify(st));
  c.slots=c.slots.map(function(s){
   s=s||{};var t=parseInt(s.totsu,10);
   return {name:typeof s.name==='string'?s.name:'',totsu:isNaN(t)?0:Math.max(0,Math.min(5,t)),lv:50,
    tac:[(s.tac&&s.tac[0])||'',(s.tac&&s.tac[1])||''],
    hei:typeof s.hei==='string'?s.hei:'',
    hi:[(s.hi&&s.hi[0])||'',(s.hi&&s.hi[1])||'',(s.hi&&s.hi[2])||''],
    alloc:(s.alloc&&typeof s.alloc==='object'&&!Array.isArray(s.alloc))?s.alloc:{}};
  });
  return c;
 }
 function state(){
  try{if(window.__simGetState)return normalize(window.__simGetState());}catch(e){}
  try{var d=JSON.parse(localStorage.getItem('shinsen-sim-autosave-v1')||'null');return normalize(d&&(d.state||d));}catch(e){return null;}
 }
 function actorHeaders(apiTokenOverride){var h={'Content-Type':'application/json'};try{var t=(window.__shinsenAnalytics&&window.__shinsenAnalytics.token&&window.__shinsenAnalytics.token())||localStorage.getItem('shinsen_actor_token_v2')||'';if(/^[A-Za-z0-9_-]{32,128}$/.test(t))h['X-Shinsen-Actor-Token']=t;
  /* undefined=キャッシュ済みトークン、文字列（空文字含む）=その値だけ。
     再取得失敗時に古いキャッシュへフォールバックして再送しない（2026-12-21）。 */
  var at=apiTokenOverride;if(at===undefined)at=window.__shinsenAnalytics&&window.__shinsenAnalytics.apiToken&&window.__shinsenAnalytics.apiToken();if(at)h['X-Shinsen-Api-Token']=at;}catch(e){}return h;}
 function waitToken(){
  return new Promise(function(resolve){
   var started=Date.now();
   (function poll(){
    try{var a=window.__shinsenAnalytics;
     if(a&&a.apiToken&&a.apiToken())return resolve(true);
     if(a&&a.apiTokenReady){Promise.race([a.apiTokenReady(),new Promise(function(r){setTimeout(function(){r('');},4000-(Date.now()-started));})]).then(function(t){resolve(!!t);},function(){resolve(false);});return;}
    }catch(e){}
    if(Date.now()-started>=4000)return resolve(false);
    setTimeout(poll,100);
   })();
  });
 }
 function httpError(status){var e=new Error(String(status));e.status=status;return e;}
 function evaluateOnce(st,apiTokenOverride){
  return fetch(API+'/api/evaluate',{method:'POST',headers:actorHeaders(apiTokenOverride),body:JSON.stringify({state:st,enemy:-1})})
   .then(function(r){if(!r.ok)throw httpError(r.status);return r.json();});
 }
 function evaluate(st){
  /* 送信前バリデーション: 凸数・Lvが数値化済みでなければ送らず400扱いで中断する */
  var valid=st&&Array.isArray(st.slots)&&st.slots.every(function(s){
   return s&&typeof s.totsu==='number'&&isFinite(s.totsu)&&typeof s.lv==='number'&&isFinite(s.lv);});
  if(!valid)return Promise.reject(httpError(400));
  return waitToken().then(function(){return evaluateOnce(st);})
   .catch(function(err){
    /* 再試行はトークン系403だけ。400/429で撃ち直すとストライク・制限を増やす。
       トークン再取得に失敗したら古いトークンで再送しない。 */
    if(!err||err.status!==403)throw err;
    return fetch(API+'/api/token',{method:'GET',credentials:'omit',cache:'no-store'})
     .then(function(r){return r.ok?r.json():null;})
     .then(function(d){var t=(d&&d.token)||'';if(!t)throw err;return evaluateOnce(st,t);});
   });
 }
 function clone(o){return JSON.parse(JSON.stringify(o));}
 var TEMPLATES=[['黒田弓',9.28],['豊臣弓',9.27],['福島正則弓',9.22],['武田弓C19',9.20],['立花足軽',9.21]];
 var TAC_CAND=['罵詈雑言','沈魚落雁','草木皆兵','恵風和雨','知者楽水','回天転運','七十二の計','紅蓮の炎','乗勝追撃','気炎万丈'];
 var open=false,busy=false,cacheSig='',cacheHtml='';
 function setOpen(v){open=v;var out=document.getElementById('sim-next-out');var btn=document.getElementById('sim-next-btn');
  out.style.display=v?'':'none';btn.textContent=v?'次の一手を閉じる':LABEL;btn.setAttribute('aria-expanded',v?'true':'false');
  if(v)setTimeout(function(){out.scrollIntoView({behavior:'smooth',block:'nearest'});},50);}
 document.getElementById('sim-next-btn').addEventListener('click',function(){
  if(busy)return;
  if(open){setOpen(false);return;}
  var out=document.getElementById('sim-next-out');var st=state();
  var base=window.__simLastResult;
  setOpen(true);
  if(!st||!st.slots||st.slots.filter(function(s){return s&&s.name;}).length<3||!base){out.innerHTML='<p class="sim-next-note">3名そろえて計算してから押してください。</p>';return;}
  var sig=JSON.stringify(st)+'|'+base.total;
  if(cacheSig===sig&&cacheHtml){out.innerHTML=cacheHtml;return;}
  busy=true;document.getElementById('sim-next-btn').textContent='計算中…';
  out.innerHTML='<p class="sim-next-note">計算中…</p>';
  var jobs=[];
  st.slots.forEach(function(s,i){if((s.totsu||0)<5){var c=clone(st);c.slots[i].totsu=(s.totsu||0)+1;jobs.push({kind:'totsu',label:s.name+'を凸'+((s.totsu||0)+1)+'にする',st:c});}});
  var results=[];var fails={totsu:0,alt:0,tac:0};var altDataOk=true;
  /* 400/429が出たら残りジョブを全部撃たず中断する（2026-12-21: 最大18件の
     400連発でownerが30分遮断された再発防止）。未実行分も失敗件数に入れて理由を出す。 */
  var abortStatus=0;
  function runJobs(list,collector){
   var s=Promise.resolve();
   list.forEach(function(j){s=s.then(function(){
    if(abortStatus){fails[j.kind]++;return;}
    return evaluate(j.st).then(function(r){collector.push({kind:j.kind,label:j.label,total:r.total});})
     .catch(function(err){fails[j.kind]++;if(err&&(err.status===400||err.status===429))abortStatus=err.status;});
   });});
   return s;
  }
  function failReason(){
   if(abortStatus===429)return 'アクセス制限中のため計算を中断しました。数分後に再試行してください。';
   if(abortStatus===400)return '入力内容を確認してください。計算を中断しました。';
   return '計算に接続できませんでした。時間をおいて再試行してください。';
  }
  var seq=runJobs(jobs,results);
  seq.then(function(){
   return fetch('data/busho.json').then(function(r){return r.json();}).catch(function(){altDataOk=false;return null;});
  }).then(function(bj){
   var list=(bj&&(bj.busho||bj.items||bj))||[];
   var byName={};list.forEach(function(b){if(b&&b.name)byName[b.name]=b;});
   var altJobs=[];
   st.slots.forEach(function(s,i){
    var me=byName[s.name];if(!me)return;
    var cands=list.filter(function(b){return b.name!==s.name&&b.faction===me.faction&&!st.slots.some(function(x){return x.name===b.name;});})
      .sort(function(a,b){return (b.score||0)-(a.score||0);}).slice(0,2);
    cands.forEach(function(cand){var c=clone(st);c.slots[i]=Object.assign(clone(s),{name:cand.name,totsu:0});altJobs.push({kind:'alt',label:s.name+'の代わりに'+cand.name+(cand.pre_release?'（実装前・無凸）':'（無凸）'),st:c});});
   });
   return runJobs(altJobs.slice(0,6),results);
  }).then(function(){
   var tacJobs=[];
   st.slots.forEach(function(s,i){
    TAC_CAND.slice(i*3,i*3+3).forEach(function(t){
     if((s.tac||[]).indexOf(t)>=0)return;
     var c=clone(st);c.slots[i].tac=[t,(s.tac||[])[1]||''];
     tacJobs.push({kind:'tac',label:s.name+'の戦法1を'+t+'に',st:c});
    });
   });
   var tacRes=[];
   return runJobs(tacJobs.slice(0,9),tacRes).then(function(){return tacRes;});
  }).then(function(tacRes){
   /* 全項目を必ず表示する。計算できなかった項目は消さず理由を出す。 */
   function section(title,rows,emptyNote,failCount){
    var head='<div class="sim-next-sec"><h4>'+title+'</h4>';
    if(!rows.length)return head+'<p class="sim-next-note">'+esc(emptyNote)+'</p></div>';
    rows.sort(function(a,b){return b.total-a.total;});
    return head+rows.slice(0,4).map(function(r){
     var d=r.total-base.total;var sign=d>=0?'+':'';
     return '<div class="sim-next-row"><span>'+esc(r.label)+'</span><b class="'+(d>=0?'up':'down')+'">総合'+r.total.toFixed(2)+'（'+sign+d.toFixed(2)+'）</b></div>';
    }).join('')+(failCount?'<p class="sim-next-note">一部（'+failCount+'件）は表示できませんでした。'+esc(failReason())+'</p>':'')+'</div>';
   }
   var matchup=TEMPLATES.map(function(t){
    var d=base.total-t[1];var v=d>=0.25?'当てやすい':d<=-0.25?'避ける':'互角';
    return '<div class="sim-next-row"><span>'+esc(t[0])+'（総合'+t[1].toFixed(2)+'）</span><b>'+v+'</b></div>';
   }).join('');
   var allFive=st.slots.every(function(s){return (s.totsu||0)>=5;});
   out.innerHTML=section('凸優先度（次に1凸するなら）',results.filter(function(r){return r.kind==='totsu';}),
     allFive?'全員5凸のため対象がありません。':failReason(),fails.totsu)
    +section('代替編成（手持ちが足りない場合）',results.filter(function(r){return r.kind==='alt';}),
     altDataOk?failReason():'武将データを読み込めず計算できませんでした。再読み込みしてください。',fails.alt)
    +section('戦法付け替え比較',tacRes,failReason(),fails.tac)
    +'<div class="sim-next-sec"><h4>対面相性（主要テンプレとの総合比較）</h4>'+matchup+'</div>'
    +'<p class="sim-next-note">数値はシミュの期待値比較です。速度順・兵種相性・制御の刺さりで実戦は前後します。</p>';
   if(!fails.totsu&&!fails.alt&&!fails.tac){cacheSig=sig;cacheHtml=out.innerHTML;}
   busy=false;setOpen(true);
  }).catch(function(){busy=false;setOpen(true);out.innerHTML='<p class="sim-next-note">計算に接続できませんでした。時間をおいて再試行してください。</p>';});
 });
})();
