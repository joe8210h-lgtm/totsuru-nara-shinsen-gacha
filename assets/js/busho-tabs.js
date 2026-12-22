/* 武将詳細タブ化: 本文はHTMLに残し、JSでタブへ移動する（検索エンジン・JS無効時は全表示） */
(function(){
 var hero=document.querySelector('.panel.hero');if(!hero)return;
 function findH2(text){var hs=document.querySelectorAll('h2');for(var i=0;i<hs.length;i++){if(hs[i].textContent.indexOf(text)!==-1)return hs[i];}return null;}
 var items=[];
 var traitH=findH2('特性');var traitList=document.querySelector('.side ul.traits');
 if(traitH&&traitList)items.push({id:'tokusei',label:'特性',nodes:[traitH,traitList]});
 var cards=document.querySelectorAll('.senpo-vertical .senpo-card');
 if(cards.length>1){var effs=document.querySelectorAll('.senpo-eff .senpo-eff-card');var dn=[cards[1]];if(effs.length>1)dn.push(effs[1]);items.push({id:'denju',label:'伝授戦法',nodes:dn});}
 var evalSec=document.querySelector('section.eval-text');
 if(evalSec)items.push({id:'hyoka',label:'武将評価',nodes:[evalSec]});
 var syn=document.querySelector('section.synergy-note');
 if(syn)items.push({id:'unyo',label:'運用推奨',nodes:[syn]});
 var sameH=findH2('同じ勢力の武将');
 if(sameH){var ul=sameH.nextElementSibling;items.push({id:'seiryoku',label:'同じ勢力',nodes:ul?[sameH,ul]:[sameH]});}
 if(!items.length)return;
 var wrap=document.createElement('div');wrap.className='busho-tabs';
 var bar=document.createElement('div');bar.className='busho-tab-bar';bar.setAttribute('role','tablist');
 wrap.appendChild(bar);
 var panels={};
 items.forEach(function(it){
  var btn=document.createElement('button');btn.type='button';btn.className='busho-tab';btn.textContent=it.label;
  btn.setAttribute('role','tab');btn.setAttribute('aria-expanded','false');btn.dataset.tab=it.id;
  bar.appendChild(btn);
  var panel=document.createElement('div');panel.className='busho-tab-panel';panel.id='tab-'+it.id;panel.hidden=true;
  it.nodes.forEach(function(n){panel.appendChild(n);});
  wrap.appendChild(panel);panels[it.id]={btn:btn,panel:panel};
  btn.addEventListener('click',function(){
   var open=!panel.hidden;
   Object.keys(panels).forEach(function(k){panels[k].panel.hidden=true;panels[k].btn.classList.remove('on');panels[k].btn.setAttribute('aria-expanded','false');});
   if(!open){panel.hidden=false;btn.classList.add('on');btn.setAttribute('aria-expanded','true');if(bar.getBoundingClientRect().top<0)bar.scrollIntoView({behavior:'smooth',block:'start'});}
  });
 });
 hero.parentNode.insertBefore(wrap,hero.nextSibling);
 var m=(location.hash||'').match(/^#tab-(\w+)$/);
 if(m&&panels[m[1]]){panels[m[1]].btn.click();}
 else if(panels.tokusei){panels.tokusei.panel.hidden=false;panels.tokusei.btn.classList.add('on');panels.tokusei.btn.setAttribute('aria-expanded','true');}
})();
