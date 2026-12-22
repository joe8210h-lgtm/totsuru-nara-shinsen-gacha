(function(){
 var senpoMap=null;
 function esc(x){return String(x==null?'':x).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
 (window.__shinsenSenpoData?window.__shinsenSenpoData():fetch('data/senpo.json').then(function(r){return r.json();})).then(function(d){
  senpoMap={};(d.senpo||[]).forEach(function(it){if(it&&it.name&&!senpoMap[it.name])senpoMap[it.name]=it;});
  enhance();
 }).catch(function(){});
 var tip=document.createElement('div');tip.id='sim-tip';tip.hidden=true;document.body.appendChild(tip);
 function showTip(html,x,y){tip.innerHTML=html;tip.hidden=false;
  var w=Math.min(340,window.innerWidth-24);tip.style.width=w+'px';
  tip.style.left=Math.max(12,Math.min(x,window.innerWidth-w-12))+'px';
  tip.style.top=Math.max(12,Math.min(y+18,window.innerHeight-tip.offsetHeight-12))+'px';}
 function hideTip(){tip.hidden=true;}
 function badges(it){
  var eff=it.effect||'',cls=it.classification||'',out='';
  var rate=eff.match(/発動率\s*(\d+(?:\.\d+)?)%/)||eff.match(/発動確率\s*(\d+(?:\.\d+)?)%/);
  if(rate)out+='<span class="sim-badge rate">発動率'+rate[1]+'%</span>';
  else if(/指揮|受動|兵種/.test(cls))out+='<span class="sim-badge rate">常時</span>';
  var prep=eff.match(/準備\s*(\d+)\s*ターン/);
  if(prep)out+='<span class="sim-badge prep">準備'+prep[1]+'T</span>';
  if(/無策|混乱|封撃|挑発|牽制|疲弊|威圧/.test(eff+cls))out+='<span class="sim-badge ctrl">制御</span>';
  if(/回復/.test(eff+cls)&&!/回復不可/.test(eff))out+='<span class="sim-badge heal">回復</span>';
  if(/計略/.test(cls))out+='<span class="sim-badge keiryaku">計略</span>';
  if(/兵刃/.test(cls))out+='<span class="sim-badge heijin">兵刃</span>';
  if(/被ダメージ.*(低下|減少)|鉄壁|防御/.test(eff+cls))out+='<span class="sim-badge def">防御</span>';
  return out;
 }
 function tipHtml(name){
  var it=senpoMap&&senpoMap[name];if(!it)return '';
  return '<b>'+esc(it.name)+'</b> <small>'+esc(it.reading||'')+'</small><div class="sim-tip-badges">'+badges(it)+'</div>'
   +'<div class="sim-tip-cls">'+esc(it.classification||'')+(it.owner?'｜伝授元：'+esc(it.owner):'')+'</div>'
   +'<p>'+esc(it.effect||'')+'</p>';
 }
 var enhancing=false;
 function enhance(){if(enhancing)return;enhancing=true;try{enhanceInner();}finally{enhancing=false;}}
 function enhanceInner(){
  document.querySelectorAll('#simulator .sim-slot').forEach(function(slot){
   slot.querySelectorAll('.sim-tac-cell').forEach(function(cell,idx){
    var input=cell.querySelector('.sim-tac-input');if(!input)return;
    var info=cell.querySelector('.sim-tac-info');
    if(!info){info=document.createElement('div');info.className='sim-tac-info is-empty';cell.appendChild(info);}
    var name=(input.value||'').trim();
    var it=senpoMap&&senpoMap[name];
    if(it){
     info.classList.remove('is-empty');
     info.innerHTML='<div class="sim-tip-badges">'+badges(it)+'</div><div class="sim-tac-effect">'+esc(it.effect||'')+'</div>';
    }else{
     info.classList.add('is-empty');
     info.innerHTML='<div class="sim-tac-effect">戦法を選ぶと分類・伝授元・効果を表示</div>';
    }
    if(!input.dataset.tipBound){
     input.dataset.tipBound='1';
     input.addEventListener('mouseenter',function(e){var h=tipHtml((input.value||'').trim());if(h)showTip(h,e.clientX,e.clientY);});
     input.addEventListener('mouseleave',hideTip);
     input.addEventListener('click',function(e){var h=tipHtml((input.value||'').trim());if(h)showTip(h,e.clientX,e.clientY);});
    }
    if(!info.dataset.tipBound){
     info.dataset.tipBound='1';
     info.addEventListener('mouseenter',function(e){var h=tipHtml((input.value||'').trim());if(h)showTip(h,e.clientX,e.clientY);});
     info.addEventListener('mouseleave',hideTip);
     info.addEventListener('click',function(e){var h=tipHtml((input.value||'').trim());if(h)showTip(h,e.clientX,e.clientY);});
    }
   });
   var koyu=slot.querySelector('.sim-koyu');
   if(koyu&&!koyu.dataset.tipBound){
    koyu.dataset.tipBound='1';
    koyu.addEventListener('mouseenter',function(e){
     var b=koyu.querySelector('b');var h=b?tipHtml(b.textContent.trim()):'';if(h)showTip(h,e.clientX,e.clientY);});
    koyu.addEventListener('mouseleave',hideTip);
    koyu.addEventListener('click',function(e){
     var b=koyu.querySelector('b');var h=b?tipHtml(b.textContent.trim()):'';if(h)showTip(h,e.clientX,e.clientY);});
   }
   var meta=slot.querySelector('.sim-meta');
   if(meta&&koyu&&/大将技/.test(koyu.textContent)&&meta.textContent&&meta.textContent.indexOf('大将技あり')===-1){
    meta.innerHTML='<span class="sim-badge leader">大将技あり</span> '+esc(meta.textContent);
   }
  });
  var costEl=document.getElementById('sim-total-cost-value');
  if(costEl){
   var cost=parseInt(costEl.textContent,10)||0;
   var remain=document.getElementById('sim-cost-remain');
   if(!remain){remain=document.createElement('span');remain.id='sim-cost-remain';
    var cnt=document.getElementById('sim-total-cost-count');
    if(cnt&&cnt.parentNode)cnt.parentNode.appendChild(remain);}
   remain.textContent='残り'+(20-cost);
   remain.className='sim-cost-remain'+(cost>20?' over':cost===20?' full':'');
  }
 }
 document.addEventListener('click',function(e){if(!tip.hidden&&!tip.contains(e.target)&&!e.target.closest('.sim-tac-input,.sim-tac-info,.sim-koyu'))hideTip();});
 var sim=document.getElementById('simulator');
 if(sim){var pending=false;new MutationObserver(function(){if(!senpoMap||pending)return;pending=true;setTimeout(function(){pending=false;enhance();},300);}).observe(sim,{childList:true,subtree:true});}
 enhance();
})();
