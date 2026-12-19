(function(){
 var res=document.getElementById('sim-result');if(!res)return;
 var API=(location.hostname==='totsuru-nara-shinsen-gacha.vercel.app')?'':'https://totsuru-nara-shinsen-gacha.vercel.app';
 var box=document.createElement('div');box.id='sim-next';
 var LABEL='次の一手を見る（凸優先度・代替・戦法付け替え・対面）';
 box.innerHTML='<button type="button" id="sim-next-btn" class="sim-next-btn" aria-expanded="false">'+LABEL+'</button><div id="sim-next-out" style="display:none"></div>';
 function place(){if(box.closest&&box.closest('#sim-battlelog'))return;var pw=document.getElementById('sim-ev-detail')||document.getElementById('sim-perwarlord');if(pw&&pw.parentNode){pw.parentNode.insertBefore(box,pw.nextSibling);}else{res.parentNode.insertBefore(box,res.nextSibling);}}
 place();setTimeout(place,600);setTimeout(place,1800);
 function esc(x){return String(x==null?'':x).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
 function state(){try{var d=JSON.parse(localStorage.getItem('shinsen-sim-autosave-v1')||'null');return d&&(d.state||d);}catch(e){return null;}}
 function actorHeaders(){var h={'Content-Type':'application/json'};try{var t=(window.__shinsenAnalytics&&window.__shinsenAnalytics.token&&window.__shinsenAnalytics.token())||localStorage.getItem('shinsen_actor_token_v2')||'';if(/^[A-Za-z0-9_-]{32,128}$/.test(t))h['X-Shinsen-Actor-Token']=t;var at=window.__shinsenAnalytics&&window.__shinsenAnalytics.apiToken&&window.__shinsenAnalytics.apiToken();if(at)h['X-Shinsen-Api-Token']=at;}catch(e){}return h;}
 function evaluate(st){return fetch(API+'/api/evaluate',{method:'POST',headers:actorHeaders(),body:JSON.stringify({state:st,enemy:-1})}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json();});}
 function clone(o){return JSON.parse(JSON.stringify(o));}
 var TEMPLATES=[['黒田弓',9.27],['立花足軽',9.22],['武田弓C19',9.21],['伊達鉄砲C19',9.16],['伊達鉄砲C20',8.94]];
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
  var seq=Promise.resolve();var results=[];
  jobs.forEach(function(j){seq=seq.then(function(){return evaluate(j.st).then(function(r){results.push({kind:j.kind,label:j.label,total:r.total});}).catch(function(){});});});
  seq.then(function(){
   return fetch('data/busho.json').then(function(r){return r.json();}).catch(function(){return null;});
  }).then(function(bj){
   var list=(bj&&(bj.busho||bj.items||bj))||[];
   var byName={};list.forEach(function(b){if(b&&b.name)byName[b.name]=b;});
   var altJobs=[];
   st.slots.forEach(function(s,i){
    var me=byName[s.name];if(!me)return;
    var cands=list.filter(function(b){return b.name!==s.name&&b.faction===me.faction&&!st.slots.some(function(x){return x.name===b.name;});})
      .sort(function(a,b){return (b.score||0)-(a.score||0);}).slice(0,2);
    cands.forEach(function(cand){var c=clone(st);c.slots[i]=Object.assign(clone(s),{name:cand.name,totsu:0});altJobs.push({kind:'alt',label:s.name+'の代わりに'+cand.name+'（無凸）',st:c});});
   });
   var s2=Promise.resolve();
   altJobs.slice(0,6).forEach(function(j){s2=s2.then(function(){return evaluate(j.st).then(function(r){results.push({kind:j.kind,label:j.label,total:r.total});}).catch(function(){});});});
   return s2;
  }).then(function(){
   var tacJobs=[];
   st.slots.forEach(function(s,i){
    TAC_CAND.slice(i*3,i*3+3).forEach(function(t){
     if((s.tac||[]).indexOf(t)>=0)return;
     var c=clone(st);c.slots[i].tac=[t,(s.tac||[])[1]||''];
     tacJobs.push({kind:'tac',label:s.name+'の戦法1を'+t+'に',st:c});
    });
   });
   var s3=Promise.resolve();var tacRes=[];
   tacJobs.slice(0,9).forEach(function(j){s3=s3.then(function(){return evaluate(j.st).then(function(r){tacRes.push({kind:'tac',label:j.label,total:r.total});}).catch(function(){});});});
   return s3.then(function(){return tacRes;});
  }).then(function(tacRes){
   function section(title,rows){
    if(!rows.length)return '';
    rows.sort(function(a,b){return b.total-a.total;});
    return '<div class="sim-next-sec"><h4>'+title+'</h4>'+rows.slice(0,4).map(function(r){
     var d=r.total-base.total;var sign=d>=0?'+':'';
     return '<div class="sim-next-row"><span>'+esc(r.label)+'</span><b class="'+(d>=0?'up':'down')+'">総合'+r.total.toFixed(2)+'（'+sign+d.toFixed(2)+'）</b></div>';
    }).join('')+'</div>';
   }
   var matchup=TEMPLATES.map(function(t){
    var d=base.total-t[1];var v=d>=0.25?'当てやすい':d<=-0.25?'避ける':'互角';
    return '<div class="sim-next-row"><span>'+esc(t[0])+'（総合'+t[1].toFixed(2)+'）</span><b>'+v+'</b></div>';
   }).join('');
   out.innerHTML=section('凸優先度（次に1凸するなら）',results.filter(function(r){return r.kind==='totsu';}))
    +section('代替編成（手持ちが足りない場合）',results.filter(function(r){return r.kind==='alt';}))
    +section('戦法付け替え比較',tacRes)
    +'<div class="sim-next-sec"><h4>対面相性（主要テンプレとの総合比較）</h4>'+matchup+'</div>'
    +'<p class="sim-next-note">数値はシミュの期待値比較です。速度順・兵種相性・制御の刺さりで実戦は前後します。</p>';
   cacheSig=sig;cacheHtml=out.innerHTML;busy=false;setOpen(true);
  }).catch(function(){busy=false;setOpen(true);out.innerHTML='<p class="sim-next-note">計算に接続できませんでした。時間をおいて再試行してください。</p>';});
 });
})();
